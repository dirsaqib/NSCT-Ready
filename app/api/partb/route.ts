export const dynamic = "force-dynamic";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { aiMarkingOn } from "@/lib/ai";
import { PARTB_MINUTES, SCENARIOS } from "@/lib/partb";

/** Part B practice home: the scenarios, the student's best score on each, and past attempts. */
export const GET = handle(async () => {
  const u = await requireUser();
  const rows = await prisma.promptAttempt.findMany({
    where: { userId: u.id }, orderBy: { startedAt: "desc" }, take: 40,
    select: { id: true, scenario: true, words: true, startedAt: true, endsAt: true, submittedAt: true, total: true, band: true, marker: true },
  });
  const now = Date.now();
  const open = rows.find((r) => !r.submittedAt && r.endsAt.getTime() > now);
  return {
    aiMarking: aiMarkingOn(),
    minutes: PARTB_MINUTES,
    openId: open?.id ?? null,
    scenarios: SCENARIOS.map((s) => {
      const done = rows.filter((r) => r.scenario === s.key && r.total != null);
      return { key: s.key, title: s.title, summary: s.summary, attempts: done.length, best: done.length ? Math.max(...done.map((r) => r.total ?? 0)) : null };
    }),
    attempts: rows.filter((r) => r.submittedAt).map((r) => ({
      id: r.id, title: SCENARIOS.find((s) => s.key === r.scenario)?.title ?? r.scenario, words: r.words,
      submittedAt: r.submittedAt!.toISOString(), total: r.total, band: r.band, marker: r.marker,
    })),
  };
});

/** Starts a 30-minute attempt. An attempt that is still running is continued instead of starting a second one. */
export const POST = handle(async (req: Request) => {
  const u = await requireUser();
  const b = z.object({ scenario: z.string().max(40) }).parse(await req.json());
  const s = SCENARIOS.find((x) => x.key === b.scenario);
  if (!s) throw new HttpError(404, "Scenario not found.");
  const open = await prisma.promptAttempt.findFirst({ where: { userId: u.id, submittedAt: null, endsAt: { gt: new Date() } }, orderBy: { startedAt: "desc" }, select: { id: true } });
  if (open) return { id: open.id, resumed: true };
  const a = await prisma.promptAttempt.create({ data: { userId: u.id, scenario: s.key, endsAt: new Date(Date.now() + PARTB_MINUTES * 60000) }, select: { id: true } });
  return { id: a.id, resumed: false };
});
