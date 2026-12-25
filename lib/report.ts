// One result report for one student: the ten Computing Core courses, the three Domain Core courses of the student's
// own programme, Part B, the mocks, and a plain list of what is counted and what is not, and why.
import { prisma } from "./db";
import { SUBJECTS, ALL_SUBJECTS, paperFor } from "./syllabus";
import { band } from "./scoring";

export type Status = "strong" | "fair" | "weak" | "few";
export type CourseRow = { key: string; name: string; section: 1 | 2; accuracy: number | null; answered: number; national: number | null; status: Status; weakTopics: { topic: string; accuracy: number; answered: number }[] };
export type Report = {
  student: { name: string; roll: string; program: string; semester: string; university: string | null; campus: string | null; department: string | null };
  paper: { code: string; name: string } | null;
  readiness: number; band: { label: string; level: string };
  bestMock: number; percentile: number | null;
  sectionI: CourseRow[]; sectionII: CourseRow[];
  improveFirst: { key: string; name: string; accuracy: number | null; why: string; topics: string[] }[];
  mocks: { n: number; label: string; best: number | null; tries: number; last: string | null }[];
  partB: { attempts: number; best: number | null; band: string | null } | null;
  counted: string[]; notCounted: string[];
  minAnswers: number; generatedAt: string;
};

const MIN = 5;
const status = (acc: number | null, n: number): Status => (n < MIN || acc == null ? "few" : acc >= 70 ? "strong" : acc >= 50 ? "fair" : "weak");

export async function studentReport(userId: string): Promise<Report | null> {
  const p = await prisma.profile.findUnique({ where: { userId }, include: { university: { select: { name: true } }, campus: { select: { name: true } }, department: { select: { name: true } } } });
  if (!p) return null;
  const [mastery, topics, attempts, parts, nat, higher, active] = await Promise.all([
    prisma.mastery.findMany({ where: { userId } }),
    prisma.topicMastery.findMany({ where: { userId, total: { gte: 2 } } }),
    prisma.attempt.findMany({ where: { userId, submittedAt: { not: null } }, orderBy: { submittedAt: "desc" }, select: { type: true, label: true, score: true, submittedAt: true } }),
    prisma.promptAttempt.findMany({ where: { userId, submittedAt: { not: null } }, select: { total: true, band: true } }),
    prisma.mastery.groupBy({ by: ["subject"], _sum: { correct: true, total: true } }),
    prisma.profile.count({ where: { readiness: { gt: p.readiness } } }),
    prisma.profile.count({ where: { readiness: { gt: 0 } } }),
  ]);
  const paper = paperFor(p.program);
  const natMap = new Map(nat.map((x) => [x.subject as string, x._sum.total ? Math.round((100 * (x._sum.correct ?? 0)) / x._sum.total) : null]));
  const row = (key: string, section: 1 | 2): CourseRow => {
    const info = ALL_SUBJECTS.find((s) => s.key === key)!;
    const m = mastery.find((x) => x.subject === key);
    const accuracy = m?.total ? Math.round((100 * m.correct) / m.total) : null;
    const answered = m?.total ?? 0;
    const weakTopics = topics.filter((t) => t.subject === key).map((t) => ({ topic: t.topic, accuracy: Math.round((100 * t.correct) / t.total), answered: t.total })).filter((t) => t.accuracy < 60).sort((a, b) => a.accuracy - b.accuracy).slice(0, 3);
    return { key, name: info.name, section, accuracy, answered, national: natMap.get(key) ?? null, status: status(accuracy, answered), weakTopics };
  };
  const sectionI = SUBJECTS.map((s) => row(s.key, 1));
  const sectionII = (paper?.courses ?? []).map((k) => row(k, 2));

  // Where to spend time first: courses with the most marks still to gain. A course with too few answers counts as 40%.
  const gain = [...sectionI, ...sectionII].map((c) => ({ c, g: 100 - (c.status === "few" ? 40 : c.accuracy ?? 40) })).sort((a, b) => b.g - a.g).filter((x) => x.c.status !== "strong").slice(0, 3);
  const improveFirst = gain.map(({ c }) => ({
    key: c.key, name: c.name, accuracy: c.accuracy,
    why: c.status === "few" ? `Only ${c.answered} answers so far, so this course is still a blind spot. Practise it to see where you stand.` : `You answered ${c.accuracy}% correctly over ${c.answered} questions${c.national != null ? `, national average ${c.national}%` : ""}.`,
    topics: c.weakTopics.map((t) => `${t.topic} (${t.accuracy}%)`),
  }));

  // Mock 1 to 3 are the 2027 pattern tests. Mocks with no number were taken under the earlier 2026 pattern.
  const mockRows = [1, 2, 3].map((n) => {
    const l = attempts.filter((a) => a.type === "MOCK" && a.label === `Mock ${n}`);
    return { n, label: `Mock ${n}`, best: l.length ? Math.max(...l.map((a) => a.score)) : null, tries: l.length, last: l[0]?.submittedAt?.toISOString() ?? null };
  });
  const earlyMocks = attempts.filter((a) => a.type === "MOCK" && !a.label);
  const pb = parts.length ? { attempts: parts.length, best: Math.max(...parts.map((x) => x.total ?? 0)), band: parts.sort((a, b) => (b.total ?? 0) - (a.total ?? 0))[0]?.band ?? null } : null;

  const counted: string[] = [];
  const notCounted: string[] = [];
  const done = mockRows.filter((m) => m.tries);
  if (done.length) counted.push(`${done.map((m) => m.label).join(", ")} (2027 pattern) and your preparation levels feed the course-wise results.`);
  const missing = mockRows.filter((m) => !m.tries).map((m) => m.label);
  if (missing.length) notCounted.push(`${missing.join(", ")}: not taken yet.`);
  if (earlyMocks.length) notCounted.push(`${earlyMocks.length} early mock${earlyMocks.length > 1 ? "s" : ""} (${new Date(earlyMocks[earlyMocks.length - 1].submittedAt!).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}): taken under the earlier 2026 pattern. They stay in your test history but are not used in the course-wise results, because that pattern had different subjects.`);
  if (!pb) notCounted.push("Part B (prompt writing): not attempted yet, so no Part B mark is shown.");
  else counted.push(`Part B: best of ${pb.attempts} attempt${pb.attempts > 1 ? "s" : ""}.`);
  const few = [...sectionI, ...sectionII].filter((c) => c.status === "few").map((c) => c.name);
  if (few.length) notCounted.push(`Not enough answers yet (fewer than ${MIN}) to judge: ${few.join(", ")}.`);
  if (!paper) notCounted.push("Section II is not shown because your programme could not be matched to a Domain Core paper. Check your programme in your profile.");

  return {
    student: { name: p.fullName, roll: p.rollNumber, program: p.program, semester: p.semester, university: p.university?.name ?? null, campus: p.campus?.name ?? p.campusName ?? null, department: p.department?.name ?? p.departmentName ?? null },
    paper: paper ? { code: paper.code, name: paper.name } : null,
    readiness: p.readiness, band: band(p.readiness), bestMock: p.bestMock,
    percentile: p.readiness > 0 && active ? Math.round(100 * (1 - higher / active)) : null,
    sectionI, sectionII, improveFirst, mocks: mockRows, partB: pb, counted, notCounted, minAnswers: MIN, generatedAt: new Date().toISOString(),
  };
}
