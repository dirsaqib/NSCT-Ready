import { prisma } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import type { SessionUser } from "@/lib/auth";

/**
 * University groups. Air University and its affiliated colleges are listed as separate university rows (each has its
 * own focal person and sign-up list), but share one groupName. A focal person marked "all campuses" by the super admin
 * may report across the whole group. Super admins may report on any group.
 */
export async function groupScope(u: SessionUser, wantedGroup?: string | null) {
  if (u.role === "ADMIN") {
    const groups = (await prisma.university.findMany({ where: { groupName: { not: null } }, distinct: ["groupName"], select: { groupName: true } })).map((g) => g.groupName as string);
    const name = wantedGroup && groups.includes(wantedGroup) ? wantedGroup : groups[0];
    if (!name) throw new HttpError(404, "No university group is set up yet.");
    return { groupName: name, groups, universities: await prisma.university.findMany({ where: { groupName: name }, select: { id: true, name: true, city: true } }) };
  }
  const inherentlyGroupWide = u.role === "DEAN" || u.role === "VC" || u.role === "DIRECTOR";
  if (u.role !== "FOCAL" && u.role !== "CHAIR" && !inherentlyGroupWide) throw new HttpError(403, "Not allowed.");
  const me = await prisma.user.findUnique({ where: { id: u.id }, select: { groupWide: true, university: { select: { groupName: true } } } });
  const name = me?.university?.groupName;
  if ((!me?.groupWide && !inherentlyGroupWide) || !name) throw new HttpError(403, "Your account is not set up for all campuses. Ask the super admin to switch it on.");
  return { groupName: name, groups: [name], universities: await prisma.university.findMany({ where: { groupName: name }, select: { id: true, name: true, city: true } }) };
}
