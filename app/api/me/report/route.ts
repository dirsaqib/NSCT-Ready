export const dynamic = "force-dynamic";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { studentReport } from "@/lib/report";

/** The signed-in student's own result report. */
export const GET = handle(async () => {
  const u = await requireUser();
  const r = await studentReport(u.id);
  if (!r) throw new HttpError(404, "Create your profile first.");
  return r;
});
