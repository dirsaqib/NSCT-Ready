export const dynamic = "force-dynamic";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { handle } from "@/lib/http";
import { band } from "@/lib/scoring";

/** The student's position among everyone who has practised, and inside their own university. */
export const GET = handle(async () => {
  const u = await requireUser();
  const p = await prisma.profile.findUnique({ where: { userId: u.id }, select: { fullName: true, readiness: true, universityId: true, university: { select: { name: true } } } });
  if (!p || p.readiness <= 0) return { ready: false };
  const [higher, active, uHigher, uActive] = await Promise.all([
    prisma.profile.count({ where: { readiness: { gt: p.readiness } } }),
    prisma.profile.count({ where: { readiness: { gt: 0 } } }),
    prisma.profile.count({ where: { universityId: p.universityId, readiness: { gt: p.readiness } } }),
    prisma.profile.count({ where: { universityId: p.universityId, readiness: { gt: 0 } } }),
  ]);
  return { ready: true, firstName: p.fullName.trim().split(/\s+/)[0], readiness: p.readiness, band: band(p.readiness).label, rank: higher + 1, active, topPct: Math.max(1, Math.ceil((100 * (higher + 1)) / active)), university: p.university?.name ?? "", uniRank: uHigher + 1, uniActive: uActive };
});
