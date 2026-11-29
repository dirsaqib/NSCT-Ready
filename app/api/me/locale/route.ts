export const dynamic = "force-dynamic";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";

export const PATCH = handle(async (req: Request) => {
  const u = await requireUser({ allowWithout2fa: true });
  // The interface is English only. Any saved choice is set back to English.
  z.object({ locale: z.string().max(5).optional() }).parse(await req.json().catch(() => ({})));
  await prisma.user.update({ where: { id: u.id }, data: { locale: "en" } });
  return { locale: "en" };
});
