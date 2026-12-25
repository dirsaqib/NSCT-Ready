// Leadership brief: one document a director, dean or vice chancellor can read in two minutes.
// Participation, which courses need effort, how departments and campuses compare, and a plain list of what is not counted and why.
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { SUBJECTS, ALL_SUBJECTS, paperFor } from "./syllabus";

export const MIN_ANSWERS = 5;
type Scope = Prisma.ProfileWhereInput;

export type CourseStat = { key: string; name: string; section: 1 | 2; rated: number; avg: number | null; weakPct: number | null; strongPct: number | null; national: number | null };
export type GroupStat = { name: string; students: number; started: number; avgReadiness: number | null; readyPct: number | null; weakestCourse: string | null };
export type StudentRow = { userId: string; name: string; roll: string; department: string; campus: string; program: string; semester: string; readiness: number; status: string; courses: Record<string, number | null>; domain: (number | null)[]; domainNames: string[]; partB: number | null; mocks: (number | null)[]; weakest: string; note: string };
export type Brief = {
  scopeName: string; generatedAt: string;
  kpi: { registered: number; started: number; tested2027: number; earlyOnly: number; notStarted: number; partB: number; allThreeMocks: number; avgReadiness: number | null; readyPct: number | null; nationalReadiness: number | null; needAttention: number };
  courses: CourseStat[]; focus: CourseStat[]; strongest: CourseStat[];
  departments: GroupStat[]; campuses: GroupStat[];
  notes: string[]; students: StudentRow[];
};

export async function buildBrief(scope: Scope, scopeName: string): Promise<Brief> {
  const profiles = await prisma.profile.findMany({
    where: scope,
    select: { userId: true, fullName: true, rollNumber: true, program: true, semester: true, readiness: true, bestMock: true, campusName: true, departmentName: true, campus: { select: { name: true } }, department: { select: { name: true } } },
  });
  const ids = profiles.map((p) => p.userId);
  const [mastery, attempts, parts, natRows, natReady] = await Promise.all([
    prisma.mastery.findMany({ where: { userId: { in: ids } }, select: { userId: true, subject: true, correct: true, total: true } }),
    prisma.attempt.findMany({ where: { userId: { in: ids }, submittedAt: { not: null }, type: { in: ["MOCK", "DIAGNOSTIC", "NATIONAL_MOCK"] } }, select: { id: true, userId: true, type: true, label: true, score: true } }),
    prisma.promptAttempt.groupBy({ by: ["userId"], where: { userId: { in: ids }, submittedAt: { not: null } }, _max: { total: true } }),
    prisma.mastery.groupBy({ by: ["subject"], _sum: { correct: true, total: true } }),
    prisma.profile.aggregate({ where: { readiness: { gt: 0 } }, _avg: { readiness: true } }),
  ]);
  const anyTest = new Set((await prisma.attempt.groupBy({ by: ["userId"], where: { userId: { in: ids }, submittedAt: { not: null } } })).map((x) => x.userId));

  // Attempts from the earlier 2026 pattern hold questions from the old areas (Problem Solving, Programming, DSA, Web).
  const legacySubjects = ALL_SUBJECTS.filter((s) => s.section === 0).map((s) => s.key as string);
  const legacy = new Set<string>();
  const aids = attempts.map((a) => a.id);
  for (let i = 0; i < aids.length; i += 2000) {
    const rows = await prisma.$queryRaw<{ attemptId: string }[]>(Prisma.sql`
      SELECT DISTINCT ai."attemptId" AS "attemptId" FROM "AttemptItem" ai JOIN "Question" q ON q."id" = ai."questionId"
      WHERE ai."attemptId" = ANY(${aids.slice(i, i + 2000)}) AND q."subject"::text = ANY(${legacySubjects})`);
    rows.forEach((r) => legacy.add(r.attemptId));
  }

  const mBy = new Map<string, Map<string, { c: number; t: number }>>();
  for (const m of mastery) { const x = mBy.get(m.userId) ?? new Map(); x.set(m.subject, { c: m.correct, t: m.total }); mBy.set(m.userId, x); }
  const acc = (uid: string, k: string) => { const m = mBy.get(uid)?.get(k); return m && m.t >= MIN_ANSWERS ? Math.round((100 * m.c) / m.t) : null; };
  const natMap = new Map(natRows.map((x) => [x.subject as string, x._sum.total ? Math.round((100 * (x._sum.correct ?? 0)) / x._sum.total) : null]));
  const pbBy = new Map(parts.map((x) => [x.userId, x._max.total ?? null]));
  const atBy = new Map<string, typeof attempts>();
  for (const a of attempts) atBy.set(a.userId, [...(atBy.get(a.userId) ?? []), a]);

  // Course statistics. Section I over everyone, Section II over the students whose programme sits that course.
  const dom = new Map<string, string[]>();
  profiles.forEach((p) => { const pr = paperFor(p.program); if (pr) pr.courses.forEach((k) => dom.set(k, [...(dom.get(k) ?? []), p.userId])); });
  const stat = (key: string, section: 1 | 2, uids: string[]): CourseStat => {
    const info = ALL_SUBJECTS.find((s) => s.key === key)!;
    const vals = uids.map((u) => acc(u, key)).filter((v): v is number => v != null);
    return { key, name: info.name, section, rated: vals.length, avg: vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null, weakPct: vals.length ? Math.round((100 * vals.filter((v) => v < 50).length) / vals.length) : null, strongPct: vals.length ? Math.round((100 * vals.filter((v) => v >= 70).length) / vals.length) : null, national: natMap.get(key) ?? null };
  };
  const courses = [...SUBJECTS.map((s) => stat(s.key, 1, ids)), ...[...dom.entries()].map(([k, u]) => stat(k, 2, u))];
  const rankable = courses.filter((c) => c.rated >= 5 && c.weakPct != null);
  const focus = [...rankable].sort((a, b) => (b.weakPct! - a.weakPct!) || ((a.avg ?? 0) - (b.avg ?? 0))).slice(0, 3);
  const strongest = [...rankable].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)).slice(0, 3);

  // One row per student.
  const rows: StudentRow[] = profiles.map((p) => {
    const at = atBy.get(p.userId) ?? [];
    const t27 = at.some((a) => !legacy.has(a.id));
    const started = anyTest.has(p.userId);
    const pr = paperFor(p.program);
    const cs: Record<string, number | null> = {};
    SUBJECTS.forEach((s) => (cs[s.key] = acc(p.userId, s.key)));
    const rated = SUBJECTS.map((s) => ({ s, a: cs[s.key] })).filter((x) => x.a != null) as { s: (typeof SUBJECTS)[number]; a: number }[];
    const weakest = rated.length ? [...rated].sort((a, b) => a.a - b.a).slice(0, 2).map((x) => `${x.s.short} ${x.a}%`).join(", ") : "";
    const mk = [1, 2, 3].map((n) => { const l = at.filter((a) => a.type === "MOCK" && a.label === `Mock ${n}`); return l.length ? Math.max(...l.map((a) => a.score)) : null; });
    let status = "Not started", note = "";
    if (started) { status = t27 ? "Tested (2027 pattern)" : "Earlier pattern only"; }
    if (started && !t27) note = "Only tests from the earlier 2026 pattern. Courses are partly rated. Needs a 2027 pattern mock.";
    else if (started && rated.length < SUBJECTS.length) note = `${SUBJECTS.length - rated.length} of 10 core courses not rated yet (fewer than ${MIN_ANSWERS} answers).`;
    if (!pbBy.has(p.userId) && started) note = (note ? note + " " : "") + "Part B not attempted.";
    return { userId: p.userId, name: p.fullName, roll: p.rollNumber, department: p.department?.name ?? p.departmentName ?? "Not set", campus: p.campus?.name ?? p.campusName ?? "Not set", program: p.program, semester: p.semester, readiness: started ? p.readiness : 0, status, courses: cs, domain: (pr?.courses ?? []).map((k) => acc(p.userId, k)), domainNames: (pr?.courses ?? []).map((k) => ALL_SUBJECTS.find((s) => s.key === k)?.short ?? k), partB: pbBy.get(p.userId) ?? null, mocks: mk, weakest, note };
  });

  const active = rows.filter((r) => r.status !== "Not started");
  const group = (key: "department" | "campus"): GroupStat[] => {
    const m = new Map<string, StudentRow[]>();
    rows.forEach((r) => m.set(r[key], [...(m.get(r[key]) ?? []), r]));
    return [...m.entries()].map(([name, l]) => {
      const a = l.filter((r) => r.status !== "Not started");
      const wk = SUBJECTS.map((s) => { const v = a.map((r) => r.courses[s.key]).filter((x): x is number => x != null); return { s, avg: v.length >= 5 ? v.reduce((x, y) => x + y, 0) / v.length : null }; }).filter((x) => x.avg != null).sort((x, y) => x.avg! - y.avg!)[0];
      return { name, students: l.length, started: a.length, avgReadiness: a.length ? Math.round(a.reduce((t, r) => t + r.readiness, 0) / a.length) : null, readyPct: a.length ? Math.round((100 * a.filter((r) => r.readiness >= 60).length) / a.length) : null, weakestCourse: wk ? wk.s.short : null };
    }).sort((x, y) => y.students - x.students);
  };

  const tested = active.filter((r) => r.status.startsWith("Tested")).length;
  const earlyOnly = active.length - tested;
  const kpi = {
    registered: rows.length, started: active.length, tested2027: tested, earlyOnly, notStarted: rows.length - active.length,
    partB: rows.filter((r) => r.partB != null).length, allThreeMocks: rows.filter((r) => r.mocks.every((m) => m != null)).length,
    avgReadiness: active.length ? Math.round(active.reduce((t, r) => t + r.readiness, 0) / active.length) : null,
    readyPct: active.length ? Math.round((100 * active.filter((r) => r.readiness >= 60).length) / active.length) : null,
    nationalReadiness: natReady._avg.readiness != null ? Math.round(natReady._avg.readiness) : null,
    needAttention: active.filter((r) => r.readiness < 45).length,
  };
  const notes = [
    `Readiness is the platform's own estimate from practice and mocks. It is not an official NSCT result.`,
    `A course is rated only when a student has answered at least ${MIN_ANSWERS} questions in it. Students with fewer answers are left out of that course's average, and the number rated is shown.`,
    earlyOnly ? `${earlyOnly} students took only the earlier 2026 pattern tests, which had different subjects. They count as started, but several courses are not rated for them. Their old Problem Solving, Programming, DSA and Web answers are not used.` : "",
    kpi.notStarted ? `${kpi.notStarted} registered students have not taken any test yet. They are in the registered count and not in the averages.` : "",
    `Part B (prompt writing) is attempted by ${kpi.partB} of ${kpi.registered} students. A missing Part B mark means not attempted, not zero.`,
    `Section II courses are rated only for students whose programme sits that paper.`,
  ].filter(Boolean);
  return { scopeName, generatedAt: new Date().toISOString(), kpi, courses, focus, strongest, departments: group("department"), campuses: group("campus"), notes, students: rows.sort((a, b) => a.readiness - b.readiness) };
}
