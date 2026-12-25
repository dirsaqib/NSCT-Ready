export const dynamic = "force-dynamic";
import { prisma } from "@/lib/db";
import { requireRole, profileScope } from "@/lib/auth";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { studentReport } from "@/lib/report";

/** One student's result report for staff, only inside their own scope. */
export const GET = handle(async (_req: Request, ctx: { params: { id: string } }) => {
  const u = await requireRole("HOD");
  const ok = await prisma.profile.findFirst({ where: { userId: ctx.params.id, ...profileScope(u) }, select: { userId: true } });
  if (!ok) throw new HttpError(404, "Student not found in your scope.");
  await audit(u.id, "student.report", ctx.params.id);
  const r = await studentReport(ctx.params.id);
  if (!r) throw new HttpError(404, "No profile.");
  return r;
});
