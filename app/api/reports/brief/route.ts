export const dynamic = "force-dynamic";
export const maxDuration = 60;
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/db";
import { requireRole, profileScope } from "@/lib/auth";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { groupScope } from "@/lib/group";
import { buildBrief, type Brief } from "@/lib/brief";
import { SUBJECTS } from "@/lib/syllabus";

/**
 * Leadership brief for a director, dean or vice chancellor.
 * ?group=<name> for a whole university group (super admin, or a focal person set up for all campuses), otherwise the
 * caller's own scope. ?format=json (default), pdf or xlsx. A student's name appears only in the Excel file.
 */
async function load(req: Request) {
  const u = await requireRole("HOD");
  const sp = new URL(req.url).searchParams;
  let scope: object, name: string;
  if (sp.get("group")) {
    const g = await groupScope(u, sp.get("group"));
    scope = { universityId: { in: g.universities.map((x) => x.id) } };
    name = `${g.groupName}, all campuses and colleges`;
  } else {
    const sc = profileScope(u, sp.get("universityId"));
    scope = sc;
    const uni = sc.universityId ? await prisma.university.findUnique({ where: { id: sc.universityId }, select: { name: true } }) : null;
    const dep = sc.departmentId ? await prisma.department.findUnique({ where: { id: sc.departmentId }, select: { name: true } }) : null;
    const cam = sc.campusId ? await prisma.campus.findUnique({ where: { id: sc.campusId }, select: { name: true } }) : null;
    name = [uni?.name ?? "All universities", cam?.name, dep?.name].filter(Boolean).join(", ");
  }
  const b = await buildBrief(scope, name);
  if (!b.kpi.registered) throw new HttpError(404, "No students in this report.");
  await audit(u.id, `report.brief.${sp.get("format") ?? "json"}`, name, { students: b.kpi.registered });
  return { b, sp };
}

export async function GET(req: Request) {
  try {
    const { b, sp } = await load(req);
    const f = sp.get("format") ?? "json";
    if (f === "xlsx") return xlsx(b);
    if (f === "pdf") return pdf(b);
    return Response.json({ ...b, students: undefined });
  } catch (e) {
    const s = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: e instanceof HttpError ? e.message : "Could not build the report." }, { status: s });
  }
}

const GREEN = "FF0B6E4F";
async function xlsx(b: Brief) {
  const wb = new ExcelJS.Workbook();
  const head = (ws: ExcelJS.Worksheet) => { ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } }; ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN } }; ws.views = [{ state: "frozen", ySplit: 1 }]; };
  const s1 = wb.addWorksheet("Summary");
  s1.columns = [{ header: "Measure", key: "k", width: 44 }, { header: "Value", key: "v", width: 18 }];
  const k = b.kpi;
  ([["Report for", b.scopeName], ["Registered students", k.registered], ["Took at least one test", k.started], ["Tested under the 2027 pattern", k.tested2027], ["Only earlier 2026 pattern tests", k.earlyOnly], ["Not started", k.notStarted], ["Took all three mocks", k.allThreeMocks], ["Attempted Part B", k.partB], ["Average readiness (started students)", k.avgReadiness ?? "n/a"], ["Ready (readiness 60 or more), % of started", k.readyPct ?? "n/a"], ["National average readiness", k.nationalReadiness ?? "n/a"], ["Students needing attention (readiness under 45)", k.needAttention]] as [string, string | number][]).forEach(([a, v]) => s1.addRow({ k: a, v }));
  head(s1);
  const s2 = wb.addWorksheet("Courses");
  s2.columns = [{ header: "Course", key: "n", width: 46 }, { header: "Section", key: "s", width: 10 }, { header: "Students rated", key: "r", width: 14 }, { header: "Average %", key: "a", width: 11 }, { header: "Weak (under 50%) as % of rated", key: "w", width: 18 }, { header: "Strong (70% or more) as % of rated", key: "st", width: 18 }, { header: "National average %", key: "na", width: 16 }];
  b.courses.forEach((c) => s2.addRow({ n: c.name, s: c.section === 1 ? "I" : "II", r: c.rated, a: c.avg ?? "n/a", w: c.weakPct ?? "n/a", st: c.strongPct ?? "n/a", na: c.national ?? "n/a" }));
  head(s2);
  for (const [title, list] of [["Departments", b.departments], ["Campuses", b.campuses]] as const) {
    const w = wb.addWorksheet(title);
    w.columns = [{ header: title.slice(0, -1) === "Campuse" ? "Campus" : "Department", key: "n", width: 34 }, { header: "Registered", key: "s", width: 12 }, { header: "Started", key: "st", width: 10 }, { header: "Average readiness", key: "a", width: 16 }, { header: "Ready %", key: "r", width: 10 }, { header: "Weakest course", key: "w", width: 22 }];
    list.forEach((g) => w.addRow({ n: g.name, s: g.students, st: g.started, a: g.avgReadiness ?? "n/a", r: g.readyPct ?? "n/a", w: g.weakestCourse ?? "n/a" }));
    head(w);
  }
  const s5 = wb.addWorksheet("Students");
  s5.columns = [
    { header: "Name", key: "name", width: 26 }, { header: "Roll number", key: "roll", width: 14 }, { header: "Campus", key: "campus", width: 16 }, { header: "Department", key: "dept", width: 22 }, { header: "Program", key: "prog", width: 24 }, { header: "Semester", key: "sem", width: 9 },
    { header: "Status", key: "status", width: 22 }, { header: "Readiness", key: "rd", width: 10 },
    ...SUBJECTS.map((s) => ({ header: `${s.short} %`, key: s.key, width: 11 })),
    { header: "Domain course 1 %", key: "d0", width: 12 }, { header: "Domain course 2 %", key: "d1", width: 12 }, { header: "Domain course 3 %", key: "d2", width: 12 }, { header: "Domain courses", key: "dn", width: 30 },
    { header: "Part B /100", key: "pb", width: 10 }, { header: "Mock 1 %", key: "m1", width: 9 }, { header: "Mock 2 %", key: "m2", width: 9 }, { header: "Mock 3 %", key: "m3", width: 9 },
    { header: "Weakest courses", key: "wk", width: 30 }, { header: "Why some fields are empty", key: "note", width: 60 },
  ];
  b.students.forEach((r) => s5.addRow({ name: r.name, roll: r.roll, campus: r.campus, dept: r.department, prog: r.program, sem: r.semester, status: r.status, rd: r.status === "Not started" ? "" : r.readiness, ...Object.fromEntries(SUBJECTS.map((s) => [s.key, r.courses[s.key] ?? ""])), d0: r.domain[0] ?? "", d1: r.domain[1] ?? "", d2: r.domain[2] ?? "", dn: r.domainNames.join(", "), pb: r.partB ?? "", m1: r.mocks[0] ?? "", m2: r.mocks[1] ?? "", m3: r.mocks[2] ?? "", wk: r.weakest, note: r.note }));
  head(s5); s5.autoFilter = { from: "A1", to: { row: 1, column: s5.columnCount } };
  const s6 = wb.addWorksheet("Read this first");
  s6.columns = [{ header: "What is counted, and what is not", key: "t", width: 130 }];
  b.notes.forEach((t) => s6.addRow({ t })); head(s6);
  s6.eachRow((r) => { r.alignment = { wrapText: true, vertical: "top" }; });
  return new Response(await wb.xlsx.writeBuffer(), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="nsct-leadership-brief.xlsx"` } });
}

async function pdf(b: Brief) {
  const doc = new PDFDocument({ size: "A4", margin: 44 });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((r) => doc.on("end", () => r(Buffer.concat(chunks))));
  const G = "#0B6E4F", INK = "#13201A", MUTED = "#5E6B64";
  const room = (n: number) => { if (doc.y > 800 - n) doc.addPage(); };
  const h = (t: string) => { room(80); doc.moveDown(0.8).fillColor(G).fontSize(13).text(t).moveDown(0.3).fillColor(INK).fontSize(10); };
  const k = b.kpi;
  doc.fillColor(G).fontSize(20).text("NSCT readiness: leadership brief");
  doc.fillColor(INK).fontSize(12).text(b.scopeName);
  doc.fillColor(MUTED).fontSize(9).text(`Generated ${new Date(b.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" })}. Platform estimates from practice and mocks, not official NSCT results.`).moveDown(0.6);

  // Headline numbers
  const tiles: [string, string][] = [["Registered", String(k.registered)], ["Took a test", `${k.started} (${Math.round((100 * k.started) / k.registered)}%)`], ["Average readiness", k.avgReadiness != null ? `${k.avgReadiness}/100` : "n/a"], ["Ready (60 or more)", k.readyPct != null ? `${k.readyPct}%` : "n/a"], ["Need attention", String(k.needAttention)]];
  const y0 = doc.y; const w = (doc.page.width - 88) / tiles.length;
  tiles.forEach(([a, v], i) => { const x = 44 + i * w; doc.roundedRect(x, y0, w - 6, 46, 4).fill("#F1F5F2"); doc.fillColor(MUTED).fontSize(8).text(a, x + 6, y0 + 6, { width: w - 16 }); doc.fillColor(INK).fontSize(14).text(v, x + 6, y0 + 22, { width: w - 16 }); });
  doc.y = y0 + 56; doc.x = 44;

  h("Where effort is needed");
  if (b.focus.length) {
    doc.text("These courses have the highest share of students below 50%. Extra classes, revision sessions or practice here will move the result most.").moveDown(0.3);
    b.focus.forEach((c, i) => doc.fillColor(INK).fontSize(10).text(`${i + 1}. ${c.name}: ${c.weakPct}% of rated students are weak, average ${c.avg}%${c.national != null ? ` (national ${c.national}%)` : ""}, ${c.rated} students rated.`));
  } else doc.text("Not enough rated students yet to name the courses that need most effort.");
  h("Strongest courses");
  b.strongest.forEach((c) => doc.text(`${c.name}: average ${c.avg}%, ${c.strongPct}% of rated students strong.`));

  h("All courses");
  const col = [44, 290, 350, 410, 470];
  doc.fillColor(MUTED).fontSize(8);
  ["Course", "Rated", "Average", "Weak %", "National"].forEach((t, i) => doc.text(t, col[i], doc.y, { continued: i < 4, width: i ? 60 : 240 }));
  doc.moveDown(0.2).fillColor(INK).fontSize(9);
  b.courses.forEach((c) => { room(20); const y = doc.y; doc.text(`${c.section === 1 ? "" : "II  "}${c.name}`.slice(0, 52), col[0], y, { width: 240 }); [String(c.rated), c.avg != null ? `${c.avg}%` : "n/a", c.weakPct != null ? `${c.weakPct}%` : "n/a", c.national != null ? `${c.national}%` : "n/a"].forEach((t, i) => doc.text(t, col[i + 1], y, { width: 60 })); doc.y = y + 13; });
  doc.x = 44;

  for (const [title, list] of [["By department", b.departments], ["By campus", b.campuses]] as const) {
    if (list.length < 2 && title === "By campus") continue;
    h(title);
    const c2 = [44, 250, 310, 370, 430, 480];
    doc.fillColor(MUTED).fontSize(8);
    ["Name", "Students", "Started", "Avg ready", "Ready %", "Weakest"].forEach((t, i) => doc.text(t, c2[i], doc.y, { continued: i < 5, width: i ? 58 : 200 }));
    doc.moveDown(0.2).fillColor(INK).fontSize(9);
    list.slice(0, 18).forEach((g) => { room(20); const y = doc.y; doc.text(g.name.slice(0, 40), c2[0], y, { width: 200 }); [String(g.students), String(g.started), g.avgReadiness != null ? String(g.avgReadiness) : "n/a", g.readyPct != null ? `${g.readyPct}%` : "n/a", g.weakestCourse ?? "n/a"].forEach((t, i) => doc.text(t, c2[i + 1], y, { width: 58 })); doc.y = y + 13; });
    doc.x = 44;
  }

  h("Participation");
  doc.text(`${k.tested2027} students are tested under the 2027 pattern, ${k.earlyOnly} only under the earlier 2026 pattern, ${k.notStarted} have not started. ${k.allThreeMocks} completed all three mocks and ${k.partB} attempted Part B.`);
  h("What is counted, and what is not");
  b.notes.forEach((t) => { room(40); doc.text(`• ${t}`, { width: doc.page.width - 88 }).moveDown(0.2); });
  doc.end();
  return new Response(await done, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="nsct-leadership-brief.pdf"` } });
}
