export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { profileScope, requireRole, GROUP_ROLES } from "@/lib/auth";
import { handle } from "@/lib/http";
import { prisma } from "@/lib/db";
import { COMPETENCIES, GRADUATE_ATTRIBUTES, LEVELS } from "@/lib/syllabus";

type Sum = { t: number; c: number };
const add = (m: Map<string, Sum>, k: string, t: number, c: number) => { const x = m.get(k) ?? { t: 0, c: 0 }; x.t += t; x.c += c; m.set(k, x); };
const pct = (x?: Sum) => (x && x.t ? Math.round((100 * x.c) / x.t) : null);

/**
 * NSCT 2027 reporting for staff: how students in scope perform by graduate attribute (GA2 to GA5), by cognitive
 * level and by industry competency, across all mock tests taken. Also attribute results per programme, which is
 * the evidence outcome-based accreditation asks for. Same filters as the analysis report.
 */
export const GET = handle(async (req: Request) => {
  const u = await requireRole("HOD");
  const sp = new URL(req.url).searchParams;
  const scope = u.role === "ADMIN" && !sp.get("universityId") ? {} : profileScope(u, sp.get("universityId"), true);
  const dept = sp.get("department") || "", campus = sp.get("campus") || "", uni = sp.get("university") || "";
  const where = { ...scope, ...(dept ? { departmentId: dept } : {}), ...(campus ? { campusId: campus } : {}), ...(uni && (u.role === "ADMIN" || GROUP_ROLES.includes(u.role)) ? { universityId: uni } : {}) };

  const attempts = await prisma.attempt.findMany({
    where: { type: { in: ["MOCK", "NATIONAL_MOCK"] }, submittedAt: { not: null }, user: { profile: { is: where } } },
    select: { id: true, userId: true, user: { select: { profile: { select: { program: true } } } } },
    orderBy: { submittedAt: "desc" }, take: 20000,
  });
  const userOf = new Map(attempts.map((a) => [a.id, a.userId]));
  const programOf = new Map(attempts.map((a) => [a.userId, a.user.profile?.program?.trim() || "Programme not set"]));

  const ga = new Map<string, Sum>(), lv = new Map<string, Sum>(), cp = new Map<string, Sum>();
  const perStudent = new Map<string, Map<string, Sum>>();
  const ids = attempts.map((a) => a.id);
  for (let i = 0; i < ids.length; i += 2000) {
    const part = ids.slice(i, i + 2000);
    const [g, l, c] = await Promise.all([
      prisma.$queryRaw<{ attemptId: string; k: string; t: number; c: number }[]>`
        SELECT ai."attemptId" AS "attemptId", q."ga" AS "k", COUNT(*)::int AS "t", (COUNT(*) FILTER (WHERE ai."correct" IS TRUE))::int AS "c"
        FROM "AttemptItem" ai JOIN "Question" q ON q."id" = ai."questionId"
        WHERE ai."attemptId" = ANY(${part}) AND q."ga" IS NOT NULL
        GROUP BY ai."attemptId", q."ga"`,
      prisma.$queryRaw<{ k: string; t: number; c: number }[]>`
        SELECT q."skillLevel" AS "k", COUNT(*)::int AS "t", (COUNT(*) FILTER (WHERE ai."correct" IS TRUE))::int AS "c"
        FROM "AttemptItem" ai JOIN "Question" q ON q."id" = ai."questionId"
        WHERE ai."attemptId" = ANY(${part}) AND q."ga" IS NOT NULL AND q."skillLevel" IS NOT NULL
        GROUP BY q."skillLevel"`,
      prisma.$queryRaw<{ k: string; t: number; c: number }[]>`
        SELECT q."competency" AS "k", COUNT(*)::int AS "t", (COUNT(*) FILTER (WHERE ai."correct" IS TRUE))::int AS "c"
        FROM "AttemptItem" ai JOIN "Question" q ON q."id" = ai."questionId"
        WHERE ai."attemptId" = ANY(${part}) AND q."competency" IS NOT NULL
        GROUP BY q."competency"`,
    ]);
    for (const r of g) {
      add(ga, r.k, r.t, r.c);
      const uid = userOf.get(r.attemptId);
      if (!uid) continue;
      const m = perStudent.get(uid) ?? new Map<string, Sum>();
      add(m, r.k, r.t, r.c);
      perStudent.set(uid, m);
    }
    for (const r of l) add(lv, r.k, r.t, r.c);
    for (const r of c) add(cp, r.k, r.t, r.c);
  }

  // A student counts as having attained an attribute at 50% or more of the questions on it, across their mocks.
  const attained = (key: string, users: string[]) => {
    const with_ = users.map((uid) => perStudent.get(uid)?.get(key)).filter((x): x is Sum => !!x && x.t > 0);
    return with_.length ? Math.round((100 * with_.filter((x) => x.c / x.t >= 0.5).length) / with_.length) : null;
  };
  const everyone = [...perStudent.keys()];
  const byProgram = new Map<string, string[]>();
  for (const uid of everyone) { const p = programOf.get(uid) ?? "Programme not set"; byProgram.set(p, [...(byProgram.get(p) ?? []), uid]); }

  return {
    tests: attempts.length, students: everyone.length, threshold: 50,
    attributes: GRADUATE_ATTRIBUTES.map((g) => ({ key: g.key, name: g.name, plo: g.plo, share: g.share, questions: ga.get(g.key)?.t ?? 0, pct: pct(ga.get(g.key)), attainedPct: attained(g.key, everyone) })),
    levels: LEVELS.map((x) => ({ key: x.key, name: x.name, share: x.share, questions: lv.get(x.key)?.t ?? 0, pct: pct(lv.get(x.key)) })),
    competencies: COMPETENCIES.map((x) => ({ key: x.key, name: x.name, questions: cp.get(x.key)?.t ?? 0, pct: pct(cp.get(x.key)) })).filter((x) => x.questions > 0),
    programs: [...byProgram.entries()].map(([program, users]) => {
      const sum = (key: string) => { const s: Sum = { t: 0, c: 0 }; users.forEach((uid) => { const x = perStudent.get(uid)?.get(key); if (x) { s.t += x.t; s.c += x.c; } }); return s; };
      return { program, students: users.length, ga: Object.fromEntries(GRADUATE_ATTRIBUTES.map((g) => [g.key, { pct: pct(sum(g.key)), attainedPct: attained(g.key, users) }])) };
    }).sort((a, b) => b.students - a.students),
  };
});
