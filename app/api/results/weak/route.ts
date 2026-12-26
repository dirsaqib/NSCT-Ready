export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { prisma } from "@/lib/db";
import { requireRole, profileScope } from "@/lib/auth";
import { logError } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { ALL_SUBJECTS, sectionOf } from "@/lib/syllabus";

/**
 * Weak areas behind a mock result: for one student or a group of students (a class, program, campus), every course
 * with its score and, inside each course, every topic with its score, weakest first. One student also gets the mock history.
 * Body: { userIds: string[] }. Only students inside the caller's own scope are used.
 */
export async function POST(req: Request) {
  try {
    const u = await requireRole("HOD");
    const body = (await req.json().catch(() => ({}))) as { userIds?: string[] };
    const ids = [...new Set((body.userIds ?? []).filter((x) => typeof x === "string"))].slice(0, 3000);
    if (!ids.length) return Response.json({ subjects: [], students: 0, attempts: [] });
    const scope = u.role === "ADMIN" ? {} : profileScope(u, null, true);
    const viewerOnly = u.role === "VC" || u.role === "DIRECTOR";
    const ok = await prisma.profile.findMany({ where: { ...scope, userId: { in: ids } }, select: { userId: true, fullName: true, rollNumber: true, program: true, semester: true, section: true, campusName: true, university: { select: { name: true } } } });
    const allowed = ok.map((p) => p.userId);
    if (!allowed.length) return Response.json({ subjects: [], students: 0, attempts: [] });

    const rows = await prisma.$queryRaw<{ s: string; t: string; n: number; c: number }[]>`
      SELECT q."subject"::text AS s, q."topic" AS t, COUNT(*)::int AS n, SUM(CASE WHEN i."correct" THEN 1 ELSE 0 END)::int AS c
      FROM "AttemptItem" i
      JOIN "Attempt" a ON a."id" = i."attemptId"
      JOIN "Question" q ON q."id" = i."questionId"
      WHERE a."userId" = ANY(${allowed}::text[]) AND a."type"::text IN ('MOCK', 'NATIONAL_MOCK') AND a."submittedAt" IS NOT NULL AND i."correct" IS NOT NULL
      GROUP BY 1, 2`;
    const bySub = new Map<string, { n: number; c: number; topics: { topic: string; n: number; pct: number }[] }>();
    for (const r of rows) {
      if (!sectionOf(r.s)) continue; // older 2026 courses are not part of the 2027 paper
      const x = bySub.get(r.s) ?? { n: 0, c: 0, topics: [] };
      x.n += r.n; x.c += r.c; x.topics.push({ topic: r.t || "General", n: r.n, pct: Math.round((100 * r.c) / r.n) });
      bySub.set(r.s, x);
    }
    const subjects = [...bySub.entries()].map(([key, x]) => {
      const info = ALL_SUBJECTS.find((s) => s.key === key);
      return { key, name: info?.name ?? key, section: sectionOf(key), questions: x.n, pct: Math.round((100 * x.c) / x.n), topics: x.topics.sort((a, b) => a.pct - b.pct || b.n - a.n) };
    }).sort((a, b) => a.pct - b.pct);

    let attempts: { label: string | null; date: string | null; score: number; correct: number; total: number }[] = [];
    let student: (typeof ok)[number] | null = null;
    if (allowed.length === 1 && !viewerOnly) {
      student = ok[0];
      const at = await prisma.attempt.findMany({ where: { userId: allowed[0], type: { in: ["MOCK", "NATIONAL_MOCK"] }, submittedAt: { not: null } }, orderBy: { submittedAt: "asc" }, select: { label: true, submittedAt: true, score: true, correct: true, total: true } });
      attempts = at.map((a) => ({ label: a.label, date: a.submittedAt ? a.submittedAt.toISOString().slice(0, 10) : null, score: a.score, correct: Math.round(a.correct), total: a.total }));
    }
    return Response.json({ subjects, students: allowed.length, attempts, student: student ? { fullName: student.fullName, rollNumber: student.rollNumber, program: student.program, semester: student.semester, section: student.section, campus: student.campusName, university: student.university?.name } : null });
  } catch (e) {
    const st = e instanceof HttpError ? e.status : 500;
    if (st === 500) await logError(e, req);
    return Response.json({ error: e instanceof HttpError ? e.message : "Could not load the weak areas." }, { status: st });
  }
}
