export const dynamic = "force-dynamic";
import { prisma } from "@/lib/db";
import { CORE } from "@/lib/syllabus";

/**
 * Public guest trial: 10 questions, one from each Computing Core course. No account and nothing is stored.
 * The questions are sent without answers. The answers are checked here, so they never reach the browser early.
 */
const base = { status: "LIVE" as const, scope: "NATIONAL" as const, type: "SINGLE" as const, secure: false, scenarioId: null };

export async function GET() {
  const picks = await Promise.all(CORE.map(async (c) => {
    const where = { ...base, subject: c.key as never };
    const n = await prisma.question.count({ where });
    if (!n) return null;
    return prisma.question.findFirst({ where, skip: Math.floor(Math.random() * n), orderBy: { id: "asc" }, select: { id: true, subject: true, text: true, code: true, options: true, answers: true } });
  }));
  const qs = picks.filter((q): q is NonNullable<typeof q> => !!q && q.answers.length === 1 && q.options.length >= 2);
  return Response.json({ questions: qs.map((q) => ({ id: q.id, subject: q.subject, course: CORE.find((c) => c.key === q.subject)?.name ?? q.subject, text: q.text, code: q.code, options: q.options })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { answers?: Record<string, number | null> } | null;
  const given = body?.answers ?? {};
  const ids = Object.keys(given).slice(0, 12);
  if (!ids.length) return Response.json({ error: "No answers sent." }, { status: 400 });
  const qs = await prisma.question.findMany({ where: { ...base, id: { in: ids } }, select: { id: true, subject: true, answers: true, explanation: true } });
  const items = qs.map((q) => ({ id: q.id, subject: q.subject, course: CORE.find((c) => c.key === q.subject)?.name ?? q.subject, correctIndex: q.answers[0], yours: typeof given[q.id] === "number" ? given[q.id] : null, right: given[q.id] === q.answers[0], explanation: q.explanation }));
  return Response.json({ score: items.filter((i) => i.right).length, total: items.length, items });
}
