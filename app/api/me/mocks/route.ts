export const dynamic = "force-dynamic";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { finalizeExpired } from "@/lib/tests";
import { mocks, mockPlan } from "@/lib/student";

/** Mock 1, 2 and 3 for the student, with guidance from the latest one. */
export const GET = handle(async () => {
  const u = await requireUser();
  await finalizeExpired(u.id).catch(() => null);
  const [list, plan] = await Promise.all([mocks(u.id, u.universityId), mockPlan(u.id)]);
  return { ...list, plan };
});
