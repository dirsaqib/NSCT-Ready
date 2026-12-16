export const dynamic = "force-dynamic";
export const maxDuration = 30;
import { profileScope, requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { prisma } from "@/lib/db";
import { BANDS, CRITERIA, type PartBResult } from "@/lib/partb";

/** Part B practice results for staff: every student in scope with the best score, the band and attribute attainment. */
export const GET = handle(async () => {
  const u = await requireRole("HOD");
  const scope = u.role === "ADMIN" ? {} : profileScope(u);
  const rows = await prisma.promptAttempt.findMany({
    where: { submittedAt: { not: null }, total: { not: null }, user: { profile: { is: scope } } },
    orderBy: { submittedAt: "desc" }, take: 8000,
    select: { userId: true, total: true, band: true, marker: true, submittedAt: true, result: true,
      user: { select: { profile: { select: { fullName: true, rollNumber: true, program: true, semester: true, section: true, department: { select: { name: true } } } } } } },
  });
  const by = new Map<string, { best: (typeof rows)[number]; attempts: number }>();
  for (const r of rows) {
    const x = by.get(r.userId);
    if (!x) by.set(r.userId, { best: r, attempts: 1 });
    else { x.attempts++; if ((r.total ?? 0) > (x.best.total ?? 0)) x.best = r; }
  }
  const students = [...by.values()].map(({ best, attempts }) => {
    const res = best.result as unknown as PartBResult | null;
    const p = best.user.profile;
    return {
      userId: best.userId, fullName: p?.fullName ?? "Student", rollNumber: p?.rollNumber ?? "", program: p?.program ?? "", semester: p?.semester ?? "", section: p?.section ?? null,
      department: p?.department?.name ?? null, attempts, best: best.total ?? 0, band: best.band ?? "", marker: best.marker ?? "", lastAt: best.submittedAt!.toISOString(),
      levels: Object.fromEntries((res?.criteria ?? []).map((c) => [c.id, c.level])) as Record<string, number>,
    };
  }).sort((a, b) => b.best - a.best);
  const n = students.length;
  const avg = (xs: number[]) => (xs.length ? Math.round((10 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 10 : 0);
  return {
    students,
    summary: {
      students: n, attempts: rows.length, average: avg(students.map((s) => s.best)),
      bands: BANDS.map((b) => ({ name: b.name, count: students.filter((s) => s.band === b.name).length })),
      criteria: CRITERIA.map((c) => {
        const lv = students.map((s) => s.levels[c.id]).filter((v) => v != null);
        return { id: c.id, name: c.name, ga: c.ga, weight: c.weight, avgLevel: avg(lv), attained: lv.length ? Math.round((100 * lv.filter((v) => v >= 2).length) / lv.length) : 0 };
      }),
    },
  };
});
