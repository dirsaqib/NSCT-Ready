export const dynamic = "force-dynamic";
export const maxDuration = 60;
import ExcelJS from "exceljs";
import { requireUser, profileScope } from "@/lib/auth";
import { sweepExpired } from "@/lib/tests";
import { HttpError } from "@/lib/errors";
import { logError } from "@/lib/http";
import { mockList } from "@/lib/mockReport";
import { SUBJECTS, ALL_SUBJECTS, sectionOf } from "@/lib/syllabus";

/** Right/total over the courses of one section (Section I = 10 core courses, Section II = the programme's domain courses). */
function secSum(sec: Record<string, { c: number; t: number }>, n: 1 | 2) {
  let c = 0, t = 0;
  for (const [k, v] of Object.entries(sec)) if (sectionOf(k) === n) { c += v.c; t += v.t; }
  return t ? `${c}/${t}` : "";
}

/** Mock results: a student's own, or all students in a staff member's scope. Add ?format=xlsx for Excel. */
export async function GET(req: Request) {
  try {
    const u = await requireUser();
    const sp = new URL(req.url).searchParams;
    // Tests whose time ended without a submit are closed first, so their results appear here.
    await sweepExpired(u.role === "STUDENT" ? { userId: u.id } : u.role === "ADMIN" ? {} : { user: { profile: { is: profileScope(u, null, true) } } }, u.role === "STUDENT" ? 5 : 25, 6000).catch(() => null);
    const rows = await mockList(u, { label: sp.get("label") || undefined, q: sp.get("q") || undefined, take: sp.get("format") === "xlsx" ? 20000 : 5000 });
    if (sp.get("format") !== "xlsx") return Response.json({ rows, staff: u.role !== "STUDENT" });

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Mock results");
    const subj = SUBJECTS.map((s) => s.key);
    // Domain (Section II) courses: one column for each course that appears in these results, so weak domains show up.
    const dom = ALL_SUBJECTS.filter((x) => x.section === 2 && rows.some((r) => r.sections[x.key]));
    ws.columns = [
      { header: "Student", key: "name", width: 26 }, { header: "Roll number", key: "roll", width: 14 }, { header: "University", key: "uni", width: 26 }, { header: "Campus", key: "campus", width: 24 }, { header: "Department", key: "dept", width: 22 },
      { header: "Program", key: "prog", width: 10 }, { header: "Semester", key: "sem", width: 9 }, { header: "Section", key: "sec", width: 8 },
      { header: "Test", key: "test", width: 12 }, { header: "Date", key: "date", width: 18 }, { header: "Score % (correct / total)", key: "score", width: 14 }, { header: "Percentile", key: "pct", width: 11 },
      { header: "Correct", key: "c", width: 9 }, { header: "Wrong", key: "w", width: 8 }, { header: "Left blank", key: "s", width: 11 }, { header: "Total questions", key: "t", width: 10 },
      { header: "Section I total (10 core courses)", key: "s1", width: 16 }, { header: "Section II total (domain courses)", key: "s2", width: 16 },
      ...subj.map((k) => ({ header: `${SUBJECTS.find((s) => s.key === k)!.short} (right/total)`, key: k, width: 14 })),
      ...dom.map((x) => ({ header: `${x.short} (domain, right/total)`, key: `d_${x.key}`, width: 16 })),
      { header: "Auto-submitted", key: "auto", width: 14 },
    ];
    for (const r of rows) ws.addRow({
      name: r.fullName, roll: r.rollNumber, uni: r.university, campus: r.campus, dept: r.department ?? "", prog: r.program, sem: r.semester, sec: r.section ?? "", test: r.label,
      date: r.submittedAt ? new Date(r.submittedAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi" }) : "", score: r.score, pct: r.percentile ?? "", c: r.correct, w: r.wrong, s: r.skipped, t: r.total,
      s1: secSum(r.sections, 1), s2: secSum(r.sections, 2),
      ...Object.fromEntries(subj.map((k) => [k, r.sections[k] ? `${r.sections[k].c}/${r.sections[k].t}` : ""])), ...Object.fromEntries(dom.map((x) => [`d_${x.key}`, r.sections[x.key] ? `${r.sections[x.key].c}/${r.sections[x.key].t}` : ""])), auto: r.autoSubmitted ? "Yes" : "",
    });
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D55CC" } };
    ws.views = [{ state: "frozen", ySplit: 1 }];
    const buf = await wb.xlsx.writeBuffer();
    return new Response(new Uint8Array(buf as ArrayBuffer), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="mock-results.xlsx"` } });
  } catch (e) {
    const s = e instanceof HttpError ? e.status : 500;
    if (s === 500) await logError(e, req);
    return Response.json({ error: e instanceof HttpError ? e.message : "Could not load results." }, { status: s });
  }
}
