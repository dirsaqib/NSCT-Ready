export const dynamic = "force-dynamic";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { HttpError } from "@/lib/errors";
import { handle } from "@/lib/http";

/**
 * Starts the clock when the student presses Start, so time spent reading the instructions is not lost.
 * The clock starts only once. Calling this again (after a refresh, or with ?sync=1) never changes the time,
 * it only reports the seconds left as the server sees them, which keeps the countdown on the screen correct.
 */
export const POST = handle(async (req: Request, ctx: { params: { id: string } }) => {
  const u = await requireUser();
  const syncOnly = new URL(req.url).searchParams.get("sync") === "1";
  const a = await prisma.attempt.findUnique({ where: { id: ctx.params.id }, select: { id: true, userId: true, startedAt: true, endsAt: true, beganAt: true, submittedAt: true, items: { where: { NOT: { chosen: { isEmpty: true } } }, select: { id: true }, take: 1 } } });
  if (!a || a.userId !== u.id) throw new HttpError(404, "Test not found.");
  const left = (end: Date | null) => (end ? Math.round((end.getTime() - Date.now()) / 1000) : null);
  if (a.submittedAt || !a.endsAt) return { endsAt: a.endsAt, leftSec: a.submittedAt ? null : left(a.endsAt), submitted: !!a.submittedAt };
  const now = Date.now();
  if (syncOnly || a.beganAt || a.items.length || now - a.startedAt.getTime() > 30 * 60000) return { endsAt: a.endsAt, leftSec: left(a.endsAt), submitted: false };
  const duration = a.endsAt.getTime() - a.startedAt.getTime();
  const upd = await prisma.attempt.update({ where: { id: a.id }, data: { startedAt: new Date(now), beganAt: new Date(now), endsAt: new Date(now + duration) }, select: { endsAt: true } });
  return { endsAt: upd.endsAt, leftSec: left(upd.endsAt), submitted: false };
});
