export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { prisma } from "@/lib/db";
import { requireRole, profileScope } from "@/lib/auth";
import { handle } from "@/lib/http";
import { programmeName } from "@/lib/syllabus";

/** Campus by campus view for a university: students, who has taken a mock, best scores, and lab test sittings per programme. */
export const GET = handle(async (req: Request) => {
  const u = await requireRole("HOD");
  const scope = profileScope(u, new URL(req.url).searchParams.get("universityId"));
  const [profiles, campuses] = await Promise.all([
    prisma.profile.findMany({ where: { ...scope, user: { status: { not: "BLOCKED" } } }, select: { userId: true, campusId: true, program: true, bestMock: true, readiness: true } }),
    prisma.campus.findMany({ where: scope.universityId ? { universityId: scope.universityId } : {}, select: { id: true, name: true } }),
  ]);
  const ids = profiles.map((p) => p.userId);
  const lab = ids.length ? await prisma.attempt.groupBy({ by: ["userId"], where: { userId: { in: ids }, type: "LAB_TEST", submittedAt: { not: null } }, _count: { _all: true } }) : [];
  const labBy = new Map(lab.map((l) => [l.userId, l._count._all]));
  const name = new Map(campuses.map((c) => [c.id, c.name]));
  type Row = { students: number; took: number; sum: number; ready: number; lab: number };
  const blank = (): Row => ({ students: 0, took: 0, sum: 0, ready: 0, lab: 0 });
  const add = (r: Row, p: (typeof profiles)[number]) => {
    r.students++; r.lab += labBy.get(p.userId) ? 1 : 0;
    if (p.bestMock > 0) { r.took++; r.sum += p.bestMock; if (p.bestMock >= 70) r.ready++; }
  };
  const out = new Map<string, { campusId: string | null; campus: string; total: Row; programmes: Map<string, Row> }>();
  for (const p of profiles) {
    const key = p.campusId ?? "none";
    const c = out.get(key) ?? { campusId: p.campusId, campus: p.campusId ? name.get(p.campusId) ?? "Campus" : "Campus not set", total: blank(), programmes: new Map() };
    add(c.total, p);
    const pn = programmeName(p.program) ?? (p.program || "Not given");
    const r = c.programmes.get(pn) ?? blank();
    add(r, p); c.programmes.set(pn, r); out.set(key, c);
  }
  const fin = (r: Row) => ({ students: r.students, tookMock: r.took, avgBest: r.took ? Math.round(r.sum / r.took) : null, above70: r.ready, labSat: r.lab });
  return {
    campuses: [...out.values()].sort((a, b) => a.campus.localeCompare(b.campus)).map((c) => ({
      campusId: c.campusId, campus: c.campus, ...fin(c.total),
      programmes: [...c.programmes.entries()].sort((a, b) => b[1].students - a[1].students).map(([program, r]) => ({ program, ...fin(r) })),
    })),
  };
});
