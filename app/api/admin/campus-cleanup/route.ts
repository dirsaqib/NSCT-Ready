export const dynamic = "force-dynamic";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { handle } from "@/lib/http";
import { HttpError } from "@/lib/errors";
import { audit } from "@/lib/audit";
import { campusKey } from "@/lib/campusNames";

/**
 * Super admin tools for the campus data problems focal persons reported:
 * 1. Duplicate campuses (Main Campus, Islamabad Campus, Islamabad E-9 Campus) can be merged into one.
 * 2. A university can be put in a group (Air University and its affiliated colleges).
 * 3. A focal person can be allowed to report on every campus of the group.
 */
export const GET = handle(async () => {
  await requireRole("ADMIN");
  const unis = await prisma.university.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, groupName: true, campuses: { select: { id: true, name: true, _count: { select: { profiles: true, users: true, departments: true } } } } },
  });
  const duplicates = unis.flatMap((u) => {
    const by = new Map<string, typeof u.campuses>();
    for (const c of u.campuses) { const k = campusKey(c.name, u.groupName); by.set(k, [...(by.get(k) ?? []), c]); }
    return [...by.values()].filter((l) => l.length > 1).map((campuses) => ({ universityId: u.id, university: u.name, campuses }));
  });
  const focals = await prisma.user.findMany({
    where: { role: { in: ["FOCAL", "CHAIR"] } },
    select: { id: true, name: true, email: true, status: true, groupWide: true, university: { select: { name: true, groupName: true } } },
    orderBy: { name: "asc" },
  });
  const noCampus = await prisma.profile.count({ where: { campusId: null } });
  return { universities: unis.map((u) => ({ id: u.id, name: u.name, groupName: u.groupName, campuses: u.campuses.length })), duplicates, focals, noCampus };
});

const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("merge"), fromId: z.string(), intoId: z.string(), newName: z.string().min(2).max(120).optional() }),
  z.object({ op: z.literal("group"), universityId: z.string(), groupName: z.string().max(80).nullable() }),
  z.object({ op: z.literal("groupWide"), userId: z.string(), value: z.boolean() }),
  z.object({ op: z.literal("relink") }),
]);

export const POST = handle(async (req: Request) => {
  const u = await requireRole("ADMIN");
  const b = Op.parse(await req.json());

  if (b.op === "group") {
    await prisma.university.update({ where: { id: b.universityId }, data: { groupName: b.groupName?.trim() || null } });
    await audit(u.id, "campus.group", b.universityId, { groupName: b.groupName });
    return { ok: true };
  }
  if (b.op === "groupWide") {
    await prisma.user.update({ where: { id: b.userId }, data: { groupWide: b.value } });
    await audit(u.id, "focal.groupWide", b.userId, { value: b.value });
    return { ok: true };
  }
  if (b.op === "relink") {
    // Students who typed a campus at sign-up but have no campus record: match the typed name to the campuses of their university.
    const loose = await prisma.profile.findMany({ where: { campusId: null, campusName: { not: null } }, select: { userId: true, universityId: true, campusName: true, university: { select: { groupName: true } } } });
    const cache = new Map<string, { id: string; name: string }[]>();
    let n = 0;
    for (const p of loose) {
      if (!cache.has(p.universityId)) cache.set(p.universityId, await prisma.campus.findMany({ where: { universityId: p.universityId }, select: { id: true, name: true } }));
      const k = campusKey(p.campusName ?? "", p.university.groupName);
      const c = k ? cache.get(p.universityId)!.find((x) => campusKey(x.name, p.university.groupName) === k) : undefined;
      if (!c) continue;
      await prisma.profile.update({ where: { userId: p.userId }, data: { campusId: c.id } });
      await prisma.user.update({ where: { id: p.userId }, data: { campusId: c.id } });
      n++;
    }
    await audit(u.id, "campus.relink", "profiles", { linked: n });
    return { ok: true, linked: n };
  }

  // Merge one campus into another of the same university. Students, staff and departments move over.
  if (b.fromId === b.intoId) throw new HttpError(400, "Choose two different campuses.");
  const [from, into] = await Promise.all([
    prisma.campus.findUnique({ where: { id: b.fromId }, include: { departments: true } }),
    prisma.campus.findUnique({ where: { id: b.intoId }, include: { departments: true } }),
  ]);
  if (!from || !into) throw new HttpError(404, "Campus not found.");
  if (from.universityId !== into.universityId) throw new HttpError(400, "Both campuses must belong to the same university.");
  await prisma.$transaction(async (tx) => {
    for (const d of from.departments) {
      const twin = into.departments.find((x) => x.name.trim().toLowerCase() === d.name.trim().toLowerCase());
      if (twin) {
        await tx.profile.updateMany({ where: { departmentId: d.id }, data: { departmentId: twin.id } });
        await tx.user.updateMany({ where: { departmentId: d.id }, data: { departmentId: twin.id } });
        const programs = [...new Set([...twin.programs, ...d.programs])];
        await tx.department.update({ where: { id: twin.id }, data: { programs } });
        await tx.department.delete({ where: { id: d.id } });
      } else {
        await tx.department.update({ where: { id: d.id }, data: { campusId: into.id } });
      }
    }
    await tx.profile.updateMany({ where: { campusId: from.id }, data: { campusId: into.id } });
    await tx.user.updateMany({ where: { campusId: from.id }, data: { campusId: into.id } });
    await tx.notice.updateMany({ where: { campusId: from.id }, data: { campusId: into.id } });
    await tx.labTest.updateMany({ where: { campusId: from.id }, data: { campusId: into.id } });
    await tx.campus.delete({ where: { id: from.id } });
    if (b.newName) await tx.campus.update({ where: { id: into.id }, data: { name: b.newName.trim() } });
  });
  await audit(u.id, "campus.merge", into.id, { from: from.name, into: b.newName ?? into.name });
  return { ok: true };
});
