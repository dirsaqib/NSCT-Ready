// Detailed mock test results: per section right, wrong and skipped, used by the web view, PDF and Excel.
import { prisma } from "./db";
import { usedSeconds } from "./tests";
import { HttpError } from "./errors";
import { profileScope, type SessionUser } from "./auth";
import { ALL_SUBJECTS, COMPETENCIES, GRADUATE_ATTRIBUTES, LEVELS, sectionOf } from "./syllabus";

export const MOCK_TYPES = ["MOCK", "NATIONAL_MOCK", "DIAGNOSTIC"] as const;

export type Section = { key: string; name: string; weight: number; part: 0 | 1 | 2; total: number; correct: number; wrong: number; skipped: number; pct: number };
/** One line of the NSCT 2027 skills profile: a cognitive level, a graduate attribute, a competency or a section of the paper. */
export type Group = { key: string; name: string; note?: string; total: number; correct: number; pct: number };
export type MockDetail = {
  attemptId: string; label: string; type: string; submittedAt: string | null; minutes: number; score: number;
  total: number; correct: number; wrong: number; skipped: number; autoSubmitted: string | null;
  student: { userId: string; fullName: string; rollNumber: string; program: string; semester: string; section: string | null; university: string; department: string | null };
  sections: Section[];
  /** NSCT 2027 reporting: Section I and II scores, cognitive levels, graduate attributes (GA2 to GA5) and industry competencies. */
  profile: { parts: Group[]; levels: Group[]; attributes: Group[]; competencies: Group[] };
  weakTopics: { topic: string; subject: string; wrong: number; total: number }[];
  questions: { n: number; subject: string; topic: string; status: "correct" | "wrong" | "skipped"; timeSec: number }[];
};

/** Who may see a given student's results: the student, staff whose scope includes the student, or the super admin. */
async function assertCanSee(u: SessionUser, userId: string) {
  if (u.id === userId) return;
  if (u.role === "STUDENT") throw new HttpError(403, "You can only see your own results.");
  if (u.role === "ADMIN") return;
  const ok = await prisma.profile.findFirst({ where: { userId, ...profileScope(u, null, true) }, select: { userId: true } });
  if (!ok) throw new HttpError(403, "This student is not in your university or department.");
}

export async function mockDetail(u: SessionUser, attemptId: string): Promise<MockDetail> {
  const a = await prisma.attempt.findUnique({
    where: { id: attemptId },
    select: { id: true, userId: true, type: true, label: true, score: true, startedAt: true, submittedAt: true, endsAt: true, lastSavedAt: true, flags: true,
      items: { orderBy: { position: "asc" }, select: { position: true, chosen: true, correct: true, timeSec: true, question: { select: { subject: true, topic: true, skillLevel: true, ga: true, competency: true } } } } },
  });
  if (!a) throw new HttpError(404, "Result not found.");
  await assertCanSee(u, a.userId);
  if (!a.submittedAt) throw new HttpError(400, "This test has not been submitted yet.");
  const p = await prisma.profile.findUnique({ where: { userId: a.userId }, select: { userId: true, fullName: true, rollNumber: true, program: true, semester: true, section: true, university: { select: { name: true } }, department: { select: { name: true } } } });

  const by = new Map<string, Section>();
  const parts = new Map<string, { t: number; c: number }>(), levels = new Map<string, { t: number; c: number }>(), gas = new Map<string, { t: number; c: number }>(), comps = new Map<string, { t: number; c: number }>();
  const bump = (m: Map<string, { t: number; c: number }>, k: string, right: boolean) => { const x = m.get(k) ?? { t: 0, c: 0 }; x.t++; if (right) x.c++; m.set(k, x); };
  const group = (m: Map<string, { t: number; c: number }>, defs: { key: string; name: string; note?: string }[]): Group[] =>
    defs.filter((d) => m.has(d.key)).map((d) => { const x = m.get(d.key)!; return { key: d.key, name: d.name, note: d.note, total: x.t, correct: x.c, pct: Math.round((100 * x.c) / x.t) }; });
  const topics = new Map<string, { topic: string; subject: string; wrong: number; total: number }>();
  const questions: MockDetail["questions"] = [];
  for (const it of a.items) {
    const s = ALL_SUBJECTS.find((x) => x.key === it.question.subject);
    const sec = by.get(it.question.subject) ?? { key: it.question.subject, name: s?.name ?? it.question.subject, weight: s?.weight ?? 0, part: sectionOf(it.question.subject), total: 0, correct: 0, wrong: 0, skipped: 0, pct: 0 };
    const status: "correct" | "wrong" | "skipped" = !it.chosen?.length && it.correct !== true ? "skipped" : it.correct ? "correct" : "wrong";
    sec.total++; sec[status === "correct" ? "correct" : status === "wrong" ? "wrong" : "skipped"]++;
    by.set(it.question.subject, sec);
    const tk = `${it.question.subject}|${it.question.topic}`;
    const t = topics.get(tk) ?? { topic: it.question.topic, subject: s?.short ?? it.question.subject, wrong: 0, total: 0 };
    t.total++; if (status !== "correct") t.wrong++;
    topics.set(tk, t);
    const right = status === "correct";
    const part = sectionOf(it.question.subject);
    if (part) bump(parts, String(part), right);
    if (it.question.skillLevel) bump(levels, it.question.skillLevel, right);
    if (it.question.ga) bump(gas, it.question.ga, right);
    if (it.question.competency) bump(comps, it.question.competency, right);
    questions.push({ n: it.position + 1, subject: s?.short ?? it.question.subject, topic: it.question.topic, status, timeSec: it.timeSec });
  }
  const sections = ALL_SUBJECTS.map((s) => by.get(s.key)).filter(Boolean).map((x) => ({ ...x!, pct: x!.total ? Math.round((100 * x!.correct) / x!.total) : 0 }));
  const correct = sections.reduce((t, s) => t + s.correct, 0), wrong = sections.reduce((t, s) => t + s.wrong, 0), skipped = sections.reduce((t, s) => t + s.skipped, 0);
  const auto = a.flags?.find((f) => f.startsWith("AUTO_SUBMITTED_"));
  return {
    attemptId: a.id, label: a.label ?? (a.type === "NATIONAL_MOCK" ? "National mock" : a.type === "DIAGNOSTIC" ? "Diagnostic test" : "Mock test"), type: a.type,
    submittedAt: a.submittedAt.toISOString(), minutes: Math.max(1, Math.round(usedSeconds(a) / 60)),
    score: Math.round(a.score), total: a.items.length, correct, wrong, skipped,
    autoSubmitted: auto ? auto.replace("AUTO_SUBMITTED_", "").replace(/_/g, " ").toLowerCase() : null,
    student: { userId: a.userId, fullName: p?.fullName ?? "Student", rollNumber: p?.rollNumber ?? "", program: p?.program ?? "", semester: p?.semester ?? "", section: p?.section ?? null, university: p?.university?.name ?? "", department: p?.department?.name ?? null },
    sections,
    profile: {
      parts: group(parts, [{ key: "1", name: "Section I: Computing Core" }, { key: "2", name: "Section II: Domain Core" }]),
      levels: group(levels, LEVELS.map((l) => ({ key: l.key, name: l.name, note: `${l.share}% of the NSCT paper` }))),
      attributes: group(gas, GRADUATE_ATTRIBUTES.map((g) => ({ key: g.key, name: `${g.key}: ${g.name}`, note: g.plo }))),
      competencies: group(comps, COMPETENCIES),
    },
    weakTopics: [...topics.values()].filter((t) => t.wrong > 0).sort((x, y) => y.wrong - x.wrong || x.topic.localeCompare(y.topic)).slice(0, 12), questions,
  };
}

/**
 * Mock results list: the student's own, or every student in the staff member's scope.
 * Section totals are counted in the database (one row per test and subject), so thousands of tests load quickly and none are left out.
 */
/** Air University campuses are separate university rows that each have one "Main campus"; show the row's own name so Kamra, Multan etc. are told apart. */
function mockCampus(campus: string, university?: string | null, group?: string | null) {
  return group && university && /^main(\s+campus)?$/i.test(campus.trim()) ? university : campus;
}

export async function mockList(u: SessionUser, opts: { label?: string; labels?: string[]; q?: string; take?: number }) {
  const scopeIds = u.role === "STUDENT" ? [u.id] : null;
  if (u.role === "VC" || u.role === "DIRECTOR") throw new HttpError(403, "Your account is for viewing graphs, not individual results.");
  const profileWhere = u.role === "STUDENT" ? { userId: u.id } : u.role === "ADMIN" ? {} : profileScope(u, null, true);
  const q = (opts.q ?? "").trim();
  const attempts = await prisma.attempt.findMany({
    where: {
      type: { in: [...MOCK_TYPES] }, submittedAt: { not: null },
      ...(opts.label ? { label: opts.label } : opts.labels ? { label: { in: opts.labels } } : {}),
      ...(scopeIds ? { userId: { in: scopeIds } } : { user: { profile: { is: { ...profileWhere, ...(q ? { OR: [{ fullName: { contains: q, mode: "insensitive" } }, { rollNumber: { contains: q, mode: "insensitive" } }] } : {}) } } } }),
    },
    orderBy: { submittedAt: "desc" }, take: Math.min(opts.take ?? 5000, 20000),
    select: { id: true, userId: true, type: true, label: true, score: true, startedAt: true, submittedAt: true, endsAt: true, lastSavedAt: true, flags: true,
      user: { select: { profile: { select: { fullName: true, rollNumber: true, program: true, semester: true, section: true, campusName: true, campus: { select: { name: true } }, university: { select: { name: true, groupName: true } }, department: { select: { name: true } } } } } } },
  });
  // Percentile of each test among everyone nationally who submitted the same test (same rule as the Students page).
  const labels = [...new Set(attempts.map((a) => a.label).filter((l): l is string => !!l))];
  const dist = new Map<string, number[]>();
  for (const l of labels) {
    const all = await prisma.attempt.findMany({ where: { type: { in: [...MOCK_TYPES] }, submittedAt: { not: null }, label: l }, select: { score: true } });
    dist.set(l, all.map((x) => x.score).sort((x, y) => x - y));
  }
  const pctOf = (l: string | null, v: number) => {
    const d = l ? dist.get(l) : undefined;
    if (!d || !d.length) return null;
    let lo = 0, hi = d.length; while (lo < hi) { const m = (lo + hi) >> 1; if (d[m] < v) lo = m + 1; else hi = m; }
    const below = lo; hi = d.length; let up = lo; while (up < hi) { const m = (up + hi) >> 1; if (d[m] <= v) up = m + 1; else hi = m; }
    return Math.round((100 * (below + (up - below) / 2)) / d.length);
  };
  const bySubject = new Map<string, Record<string, { c: number; w: number; s: number; t: number }>>();
  const ids = attempts.map((a) => a.id);
  for (let i = 0; i < ids.length; i += 2000) {
    const part = ids.slice(i, i + 2000);
    const rows = await prisma.$queryRaw<{ attemptId: string; subject: string; t: number; c: number; s: number }[]>`
      SELECT ai."attemptId" AS "attemptId", q."subject"::text AS "subject", COUNT(*)::int AS "t",
        (COUNT(*) FILTER (WHERE ai."correct" IS TRUE))::int AS "c",
        (COUNT(*) FILTER (WHERE ai."correct" IS NOT TRUE AND cardinality(ai."chosen") = 0 AND COALESCE(ai."code", '') = ''))::int AS "s"
      FROM "AttemptItem" ai JOIN "Question" q ON q."id" = ai."questionId"
      WHERE ai."attemptId" = ANY(${part})
      GROUP BY ai."attemptId", q."subject"`;
    for (const r of rows) {
      const sec = bySubject.get(r.attemptId) ?? {};
      sec[r.subject] = { c: r.c, s: r.s, w: r.t - r.c - r.s, t: r.t };
      bySubject.set(r.attemptId, sec);
    }
  }
  return attempts.map((a) => {
    const sec = bySubject.get(a.id) ?? {};
    const tot = Object.values(sec).reduce((x, y) => ({ c: x.c + y.c, w: x.w + y.w, s: x.s + y.s, t: x.t + y.t }), { c: 0, w: 0, s: 0, t: 0 });
    const p = a.user.profile;
    return {
      attemptId: a.id, userId: a.userId, label: a.label ?? (a.type === "NATIONAL_MOCK" ? "National mock" : a.type === "DIAGNOSTIC" ? "Diagnostic test" : "Mock test"), type: a.type, score: Math.round(a.score), percentile: pctOf(a.label, a.score), submittedAt: a.submittedAt,
      minutes: Math.max(1, Math.round(usedSeconds(a) / 60)),
      autoSubmitted: !!a.flags?.some((f) => f.startsWith("AUTO_SUBMITTED_")),
      fullName: p?.fullName ?? "", rollNumber: p?.rollNumber ?? "", program: p?.program ?? "", semester: p?.semester ?? "", section: p?.section ?? null, department: p?.department?.name ?? null,
      university: p?.university?.name ?? "", campus: mockCampus(p?.campus?.name ?? p?.campusName ?? "Main campus", p?.university?.name, p?.university?.groupName),
      correct: tot.c, wrong: tot.w, skipped: tot.s, total: tot.t, sections: sec,
    };
  });
}
