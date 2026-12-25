export const dynamic = "force-dynamic";
export const maxDuration = 60;
import ExcelJS from "exceljs";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { groupScope } from "@/lib/group";
import { campusKey, canonicalCampus } from "@/lib/campusNames";
import { SUBJECTS } from "@/lib/syllabus";
import { audit } from "@/lib/audit";

/**
 * One report for a whole university group (for example Air University with every campus and affiliated college).
 * ?group=<name> (super admin only), ?universityId=<id> and ?campus=<canonical name> narrow it down,
 * ?format=xlsx downloads it. A student with no campus record is listed as "Campus not set", never dropped.
 */
export const GET = handle(async (req: Request) => {
  const u = await requireRole("FOCAL");
  const sp = new URL(req.url).searchParams;
  const g = await groupScope(u, sp.get("group"));
  const only = sp.get("universityId");
  const wantCampus = sp.get("campus");
  const ids = g.universities.map((x) => x.id).filter((id) => !only || id === only);
  const profiles = await prisma.profile.findMany({
    where: { universityId: { in: ids } },
    include: { university: { select: { name: true } }, campus: { select: { name: true } }, department: { select: { name: true } }, user: { select: { status: true, email: true, phone: true } } },
    orderBy: [{ universityId: "asc" }, { rollNumber: "asc" }],
  });
  const uids = profiles.map((p) => p.userId);
  const [mastery, attempts] = await Promise.all([
    prisma.mastery.findMany({ where: { userId: { in: uids } }, select: { userId: true, subject: true, correct: true, total: true } }),
    prisma.attempt.groupBy({ by: ["userId"], where: { userId: { in: uids }, submittedAt: { not: null } }, _count: true }),
  ]);
  const nTests = new Map(attempts.map((a) => [a.userId, a._count]));
  const acc = (uid: string, s: string) => { const m = mastery.find((x) => x.userId === uid && x.subject === s); return m?.total ? Math.round((100 * m.correct) / m.total) : null; };

  const allRows = profiles.map((p) => {
    const raw = p.campus?.name ?? p.campusName ?? "";
    const campus = raw ? canonicalCampus(raw, g.groupName) : "Campus not set";
    return { p, campus, key: raw ? campusKey(raw, g.groupName) : "none" };
  });
  const campusList = [...new Set(allRows.map((r) => r.campus))].sort();
  const rows = allRows.filter((r) => !wantCampus || r.campus === wantCampus);

  const sum = new Map<string, { university: string; campus: string; students: number; active: number; pending: number; readiness: number }>();
  for (const r of rows) {
    const k = `${r.p.universityId}|${r.key}`;
    const s = sum.get(k) ?? { university: r.p.university.name, campus: r.campus, students: 0, active: 0, pending: 0, readiness: 0 };
    s.students++;
    if ((nTests.get(r.p.userId) ?? 0) > 0) { s.active++; s.readiness += r.p.readiness; }
    if (r.p.user.status === "PENDING") s.pending++;
    sum.set(k, s);
  }
  const summary = [...sum.values()].map((s) => ({ ...s, avgReadiness: s.active ? Math.round(s.readiness / s.active) : null })).sort((a, b) => a.university.localeCompare(b.university) || a.campus.localeCompare(b.campus));
  await audit(u.id, "group.report", g.groupName, { rows: rows.length }).catch(() => {});

  if (sp.get("format") !== "xlsx") {
    return { group: g.groupName, groups: g.groups, universities: g.universities, campuses: campusList, total: rows.length, summary };
  }

  const wb = new ExcelJS.Workbook();
  const styleHead = (ws: ExcelJS.Worksheet) => { ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B6E4F" } }; ws.views = [{ state: "frozen", ySplit: 1 }]; };
  const ws1 = wb.addWorksheet("Summary");
  ws1.columns = [{ header: "University or college", key: "university", width: 46 }, { header: "Campus", key: "campus", width: 24 }, { header: "Students", key: "students", width: 10 }, { header: "Active", key: "active", width: 10 }, { header: "Pending approval", key: "pending", width: 16 }, { header: "Average readiness", key: "avgReadiness", width: 18 }];
  summary.forEach((s) => ws1.addRow(s));
  ws1.addRow({ university: "TOTAL", students: summary.reduce((t, s) => t + s.students, 0), active: summary.reduce((t, s) => t + s.active, 0), pending: summary.reduce((t, s) => t + s.pending, 0) }).font = { bold: true };
  styleHead(ws1);
  const ws = wb.addWorksheet("All students");
  ws.columns = [
    { header: "University or college", key: "uni", width: 40 }, { header: "Campus", key: "campus", width: 22 }, { header: "Department", key: "dept", width: 24 },
    { header: "Name", key: "name", width: 26 }, { header: "Roll number", key: "roll", width: 16 }, { header: "Program", key: "program", width: 26 }, { header: "Semester", key: "sem", width: 9 }, { header: "Section", key: "section", width: 9 },
    { header: "Status", key: "status", width: 10 }, { header: "Readiness", key: "readiness", width: 10 }, { header: "Best mock %", key: "best", width: 11 }, { header: "Tests taken", key: "tests", width: 10 },
    ...SUBJECTS.map((s) => ({ header: `${s.short} %`, key: s.key, width: 11 })),
  ];
  rows.forEach(({ p, campus }) => ws.addRow({ uni: p.university.name, campus, dept: p.department?.name ?? p.departmentName ?? "", name: p.fullName, roll: p.rollNumber, program: p.program, sem: p.semester, section: p.section ?? "", status: p.user.status, readiness: p.readiness, best: p.bestMock, tests: nTests.get(p.userId) ?? 0, ...Object.fromEntries(SUBJECTS.map((s) => [s.key, acc(p.userId, s.key)])) }));
  styleHead(ws);
  ws.autoFilter = { from: "A1", to: { row: 1, column: ws.columns.length } };
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${g.groupName.replace(/[^A-Za-z0-9 ]/g, "")}-all-campuses.xlsx"` } });
});
