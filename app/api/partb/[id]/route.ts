export const dynamic = "force-dynamic";
export const maxDuration = 60;
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { aiMarkingOn } from "@/lib/ai";
import { pkDay } from "@/lib/scoring";
import { markWithAI } from "@/lib/partbMark";
import { CRITERIA, PARTB_WORDS, SCENARIOS, STRONG_PROMPT, TASK_LINES, copiedShare, scorePrompt, wordCount } from "@/lib/partb";

const GRACE_MS = 90 * 1000;
const AI_PER_DAY = Number(process.env.PARTB_AI_DAILY || 3);

async function mine(userId: string, id: string) {
  const a = await prisma.promptAttempt.findUnique({ where: { id } });
  if (!a || a.userId !== userId) throw new HttpError(404, "Attempt not found.");
  return a;
}

function view(a: Awaited<ReturnType<typeof mine>>) {
  const s = SCENARIOS.find((x) => x.key === a.scenario);
  if (!s) throw new HttpError(404, "Scenario not found.");
  const done = !!a.submittedAt;
  return {
    id: a.id, scenario: s, task: TASK_LINES, words: PARTB_WORDS,
    text: a.text, wordCount: a.words,
    leftSec: done ? 0 : Math.round((a.endsAt.getTime() - Date.now()) / 1000),
    submitted: done, total: a.total, band: a.band, marker: a.marker, result: a.result,
    // After submission: the tips and, when the result is still missing, the checklist for the student's own check.
    tips: done ? STRONG_PROMPT : [],
    needSelfCheck: done && a.result == null,
    criteria: done ? CRITERIA : [],
    aiMarking: aiMarkingOn(),
  };
}

export const GET = handle(async (_req: Request, ctx: { params: { id: string } }) => {
  const u = await requireUser();
  return view(await mine(u.id, ctx.params.id));
});

/** Autosave while writing. */
export const PUT = handle(async (req: Request, ctx: { params: { id: string } }) => {
  const u = await requireUser();
  const a = await mine(u.id, ctx.params.id);
  const b = z.object({ text: z.string().max(12000) }).parse(await req.json());
  if (a.submittedAt) return { saved: false, leftSec: 0 };
  if (Date.now() > a.endsAt.getTime() + GRACE_MS) return { saved: false, leftSec: 0 };
  await prisma.promptAttempt.update({ where: { id: a.id }, data: { text: b.text, words: wordCount(b.text) } });
  return { saved: true, leftSec: Math.round((a.endsAt.getTime() - Date.now()) / 1000) };
});

/** Submit, then mark. The AI examiner marks when it is on and the daily limit allows. Otherwise the student checks the rubric. */
export const POST = handle(async (req: Request, ctx: { params: { id: string } }) => {
  const u = await requireUser();
  let a = await mine(u.id, ctx.params.id);
  const b = z.object({ text: z.string().max(12000).optional(), selfCheck: z.record(z.array(z.string().max(2)).max(8)).optional() }).parse(await req.json());
  if (a.submittedAt && a.result != null) return view(a);

  if (!a.submittedAt) {
    // Text sent in time replaces the autosaved text. After the time limit only the autosaved text counts.
    const inTime = Date.now() <= a.endsAt.getTime() + GRACE_MS;
    const text = inTime && b.text != null ? b.text : a.text;
    const end = new Date(Math.min(Date.now(), a.endsAt.getTime()));
    a = await prisma.promptAttempt.update({ where: { id: a.id }, data: { text, words: wordCount(text), submittedAt: end } });
  }
  const s = SCENARIOS.find((x) => x.key === a.scenario);
  if (!s) throw new HttpError(404, "Scenario not found.");

  let result = null as ReturnType<typeof scorePrompt> | null;
  let marker: string | null = null;
  if (a.words < 40) {
    result = scorePrompt({}, { offTopic: true });
    marker = "AUTO";
  } else if (b.selfCheck) {
    const credited: Parameters<typeof scorePrompt>[0] = {};
    for (const c of CRITERIA) credited[c.id] = { present: (b.selfCheck[c.id] ?? []).filter((k) => c.indicators.some((i) => i.id === k)) };
    result = scorePrompt(credited, { copiedSharePct: copiedShare(a.text, s) });
    marker = "SELF";
  } else if (aiMarkingOn()) {
    const today = new Date(`${pkDay()}T00:00:00+05:00`);
    const used = await prisma.promptAttempt.count({ where: { userId: u.id, marker: "AI", submittedAt: { gte: today } } });
    if (used < AI_PER_DAY) {
      try { result = await markWithAI(s, a.text); marker = "AI"; } catch { result = null; }
    }
  }
  if (result) a = await prisma.promptAttempt.update({ where: { id: a.id }, data: { result: result as unknown as Prisma.InputJsonValue, total: result.total, band: result.band, marker } });
  return view(a);
});
