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
  // Rows that are the same place under another spelling (Air University group only): same campus key, fewer students -> merge into the biggest.
  const grp = await prisma.university.findMany({ where: { groupName: { not: null } }, select: { id: true, name: true, groupName: true, _count: { select: { profiles: true, users: true } } } });
  const byKey = new Map<string, typeof grp>();
  for (const g of grp) { const k = campusKey(g.name, g.groupName); byKey.set(k, [...(byKey.get(k) ?? []), g]); }
  const suggestions = [...byKey.entries()].flatMap(([k, l]) => {
    if (l.length < 2) return [];
    const best = [...l].sort((a, b) => b._count.profiles - a._count.profiles)[0];
    return l.filter((x) => x.id !== best.id).map((x) => ({ fromId: x.id, from: x.name, students: x._count.profiles, users: x._count.users, intoId: best.id, into: best.name, key: k }));
  });
  return { suggestions, universities: unis.map((u) => ({ id: u.id, name: u.name, groupName: u.groupName, campuses: u.campuses.length })), duplicates, focals, noCampus };
});

const Op = z.discriminatedUnion("op", [
  z.object({ op: z.literal("merge"), fromId: z.string(), intoId: z.string(), newName: z.string().min(2).max(120).optional() }),
  z.object({ op: z.literal("group"), universityId: z.string(), groupName: z.string().max(80).nullable() }),
  z.object({ op: z.literal("groupWide"), userId: z.string(), value: z.boolean() }),
  z.object({ op: z.literal("relink") }),
  z.object({ op: z.literal("mergeUniversity"), fromId: z.string(), intoId: z.string(), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("fillCampus"), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("moveToCampus"), fromUniversityContains: z.string().min(2).max(60), toUniversityContains: z.string().min(2).max(60), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("normalizePrograms"), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("fillDepartments"), groupName: z.string().min(2).max(80), mainCampusContains: z.string().min(2).max(40), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("removeDepartment"), groupName: z.string().min(2).max(80), departmentName: z.string().min(2).max(120), keepCampusContains: z.string().min(2).max(40), dryRun: z.boolean().optional() }),
  z.object({ op: z.literal("assignDepartment"), groupName: z.string().min(2).max(80), departmentName: z.string().min(2).max(120), programContains: z.array(z.string().min(2).max(40)).min(1).max(8), dryRun: z.boolean().optional() }),
]);

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
/** Move everything from one campus into another campus of the same university, then delete the first. */
async function moveCampus(tx: Tx, from: { id: string; departments: { id: string; name: string; programs: string[] }[] }, into: { id: string; departments: { id: string; name: string; programs: string[] }[] }) {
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
}

export const POST = handle(async (req: Request) => {
  const u = await requireRole("ADMIN");
  const b = Op.parse(await req.json());

  if (b.op === "group") {
    await prisma.university.update({ where: { id: b.universityId }, data: { groupName: b.groupName?.trim() || null } });
    await audit(u.id, "campus.group", b.universityId, { groupName: b.groupName });
    return { ok: true };
  }
  if (b.op === "moveToCampus") {
    // Students who signed up under the wrong campus row (from) while an empty roster record with the same roll number sits on the right one (to):
    // the active account moves to the right campus and the empty roster duplicate is deleted. Duplicates that have any attempts are never deleted.
    const [fromU, toU] = await Promise.all([
      prisma.university.findFirst({ where: { name: { contains: b.fromUniversityContains, mode: "insensitive" } }, select: { id: true, name: true } }),
      prisma.university.findFirst({ where: { name: { contains: b.toUniversityContains, mode: "insensitive" } }, select: { id: true, name: true } }),
    ]);
    if (!fromU || !toU) throw new HttpError(404, "University not found.");
    const [toProfiles, fromProfiles] = await Promise.all([
      prisma.profile.findMany({ where: { universityId: toU.id }, select: { userId: true, rollNumber: true, campusId: true, departmentId: true, user: { select: { email: true } } } }),
      prisma.profile.findMany({ where: { universityId: fromU.id }, select: { userId: true, rollNumber: true } }),
    ]);
    const fromByRoll = new Map(fromProfiles.map((p) => [p.rollNumber.trim().toLowerCase(), p.userId]));
    const pairs = toProfiles.flatMap((t) => { const f = fromByRoll.get(t.rollNumber.trim().toLowerCase()); return f ? [{ t, f }] : []; });
    const withAttempts = new Set((await prisma.attempt.groupBy({ by: ["userId"], where: { userId: { in: pairs.map((x) => x.t.userId) } } })).map((x) => x.userId));
    const todo = pairs.filter((x) => !withAttempts.has(x.t.userId));
    const summary = { from: fromU.name, to: toU.name, matched: pairs.length, skippedBecauseTargetHasAttempts: pairs.length - todo.length, willMove: todo.length, duplicatesWithEmail: todo.filter((x) => x.t.user.email).length };
    if (b.dryRun) return { ok: true, dryRun: true, ...summary };
    for (let i = 0; i < todo.length; i += 50) {
      const chunk = todo.slice(i, i + 50);
      await prisma.$transaction(async (tx) => {
        await tx.user.deleteMany({ where: { id: { in: chunk.map((x) => x.t.userId) } } });
        for (const x of chunk) {
          const data = { universityId: toU.id, campusId: x.t.campusId, departmentId: x.t.departmentId };
          await tx.profile.update({ where: { userId: x.f }, data });
          await tx.user.update({ where: { id: x.f }, data });
        }
      }, { timeout: 60000 });
    }
    await audit(u.id, "campus.moveToCampus", toU.id, summary);
    return { ok: true, dryRun: false, ...summary };
  }
  if (b.op === "normalizePrograms") {
    // Same programme written two ways (BSCYS and BS Cyber Security) becomes one value.
    const map: Record<string, string> = { bscys: "BS Cyber Security", bscs: "BS Computer Science", bsit: "BS Information Technology", bsse: "BS Software Engineering", bsai: "BS Artificial Intelligence", bsds: "BS Data Science" };
    const out: Record<string, number> = {};
    for (const [from, to] of Object.entries(map)) {
      const where = { program: { equals: from, mode: "insensitive" as const } };
      const n = await prisma.profile.count({ where });
      if (!n) continue;
      out[`${from} -> ${to}`] = n;
      if (!b.dryRun) await prisma.profile.updateMany({ where, data: { program: to } });
    }
    if (!b.dryRun) await audit(u.id, "campus.normalizePrograms", "profiles", out);
    return { ok: true, dryRun: !!b.dryRun, changed: out };
  }
  if (b.op === "fillDepartments") {
    // Students with no department: on the main campus the program decides the department, on every other campus they go to Computer Science.
    const profiles = await prisma.profile.findMany({
      where: { departmentId: null, campusId: { not: null }, university: { groupName: b.groupName } },
      select: { userId: true, program: true, campusId: true, campus: { select: { name: true, university: { select: { name: true } } } } },
    });
    const main = (n: string) => n.toLowerCase().includes(b.mainCampusContains.toLowerCase());
    const pick = (prog: string) => {
      const x = (prog || "").toLowerCase();
      if (/cyber/.test(x) || x.includes("bscys")) return "National Cyber Security Academy (NCSA)";
      if (/artificial|\bai\b|software|\bse\b|bsse|data science|\bds\b/.test(x)) return "Creative Technology";
      if (/multimedia|gaming|game/.test(x)) return "Computer Games Development";
      if (/computer|information|bioinformatic|\bit\b|bsit|\bcs\b/.test(x)) return "Computer Science";
      return null;
    };
    const plan = new Map<string, { campusId: string; campus: string; dept: string; ids: string[] }>();
    let skipped = 0;
    for (const p of profiles) {
      const uni = p.campus?.university.name ?? "";
      const dept = main(uni) ? pick(p.program) : "Computer Science";
      if (!dept) { skipped++; continue; }
      const k = p.campusId + "|" + dept;
      const e = plan.get(k) ?? { campusId: p.campusId!, campus: uni, dept, ids: [] };
      e.ids.push(p.userId); plan.set(k, e);
    }
    const out: { campus: string; department: string; students: number; created: boolean }[] = [];
    for (const e of plan.values()) {
      let dept = await prisma.department.findFirst({ where: { campusId: e.campusId, name: { equals: e.dept, mode: "insensitive" } }, select: { id: true } });
      const created = !dept;
      if (!b.dryRun) {
        if (!dept) dept = await prisma.department.create({ data: { campusId: e.campusId, name: e.dept, programs: [] }, select: { id: true } });
        await prisma.profile.updateMany({ where: { userId: { in: e.ids } }, data: { departmentId: dept.id } });
        await prisma.user.updateMany({ where: { id: { in: e.ids } }, data: { departmentId: dept.id } });
      }
      out.push({ campus: e.campus, department: e.dept, students: e.ids.length, created });
    }
    if (!b.dryRun) await audit(u.id, "campus.fillDepartments", b.groupName, { students: profiles.length - skipped });
    return { ok: true, dryRun: !!b.dryRun, skipped, rows: out };
  }
  if (b.op === "removeDepartment") {
    // Undo a department on every campus except the one whose name contains keepCampusContains: students go back to "no department", the department row is deleted.
    const depts = await prisma.department.findMany({
      where: { name: { equals: b.departmentName, mode: "insensitive" }, campus: { university: { groupName: b.groupName }, NOT: { university: { name: { contains: b.keepCampusContains, mode: "insensitive" } } } } },
      select: { id: true, campus: { select: { name: true, university: { select: { name: true } } } } },
    });
    const out: { campus: string; students: number }[] = [];
    for (const d of depts) {
      const n = await prisma.profile.count({ where: { departmentId: d.id } });
      out.push({ campus: d.campus.university.name, students: n });
      if (b.dryRun) continue;
      await prisma.profile.updateMany({ where: { departmentId: d.id }, data: { departmentId: null } });
      await prisma.user.updateMany({ where: { departmentId: d.id }, data: { departmentId: null } });
      await prisma.department.delete({ where: { id: d.id } });
    }
    if (!b.dryRun) await audit(u.id, "campus.removeDepartment", b.departmentName, { campuses: out.length });
    return { ok: true, dryRun: !!b.dryRun, campuses: out };
  }
  if (b.op === "assignDepartment") {
    // Put every student of a program (for example BS Cyber Security) into one department, on the campus where the student already is.
    const profiles = await prisma.profile.findMany({
      where: { university: { groupName: b.groupName }, campusId: { not: null }, OR: b.programContains.map((x) => ({ program: { contains: x, mode: "insensitive" as const } })) },
      select: { userId: true, campusId: true, departmentId: true, campus: { select: { name: true } } },
    });
    const byCampus = new Map<string, { name: string; ids: string[]; already: number }>();
    for (const p of profiles) {
      const c = byCampus.get(p.campusId!) ?? { name: p.campus?.name ?? "", ids: [], already: 0 };
      c.ids.push(p.userId); byCampus.set(p.campusId!, c);
    }
    const out: { campus: string; students: number; departmentCreated: boolean }[] = [];
    for (const [campusId, c] of byCampus) {
      let dept = await prisma.department.findFirst({ where: { campusId, name: { equals: b.departmentName, mode: "insensitive" } }, select: { id: true } });
      const created = !dept;
      if (!b.dryRun) {
        if (!dept) dept = await prisma.department.create({ data: { campusId, name: b.departmentName, programs: ["BS Cyber Security"] }, select: { id: true } });
        await prisma.profile.updateMany({ where: { userId: { in: c.ids } }, data: { departmentId: dept.id } });
        await prisma.user.updateMany({ where: { id: { in: c.ids } }, data: { departmentId: dept.id } });
      }
      out.push({ campus: c.name, students: c.ids.length, departmentCreated: created });
    }
    if (!b.dryRun) await audit(u.id, "campus.assignDepartment", b.departmentName, { students: profiles.length, campuses: out.length });
    return { ok: true, dryRun: !!b.dryRun, students: profiles.length, campuses: out };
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

  if (b.op === "mergeUniversity") {
    if (b.fromId === b.intoId) throw new HttpError(400, "Choose two different rows.");
    const [from, into] = await Promise.all([
      prisma.university.findUnique({ where: { id: b.fromId }, include: { campuses: { include: { departments: true } } } }),
      prisma.university.findUnique({ where: { id: b.intoId }, include: { campuses: { include: { departments: true } } } }),
    ]);
    if (!from || !into) throw new HttpError(404, "University not found.");
    const profiles = await prisma.profile.findMany({ where: { universityId: from.id }, select: { rollNumber: true } });
    const taken = new Set((await prisma.profile.findMany({ where: { universityId: into.id }, select: { rollNumber: true } })).map((p) => p.rollNumber.toLowerCase()));
    const clash = profiles.filter((p) => taken.has(p.rollNumber.toLowerCase())).map((p) => p.rollNumber);
    const users = await prisma.user.count({ where: { universityId: from.id } });
    const summary = { from: from.name, into: into.name, students: profiles.length, accounts: users, rollClashes: clash };
    if (b.dryRun) return { ok: true, dryRun: true, ...summary };
    if (clash.length) throw new HttpError(409, `Same roll number exists in both rows (${clash.slice(0, 5).join(", ")}). Nothing was changed.`);
    await prisma.$transaction(async (tx) => {
      const intoCampuses = [...into.campuses];
      for (const c of from.campuses) {
        const k = campusKey(c.name, into.groupName);
        const twin = intoCampuses.find((x) => campusKey(x.name, into.groupName) === k);
        if (twin) await moveCampus(tx, c, twin);
        else { await tx.campus.update({ where: { id: c.id }, data: { universityId: into.id } }); intoCampuses.push({ ...c, universityId: into.id }); }
      }
      const data = { universityId: into.id };
      const where = { universityId: from.id };
      await tx.profile.updateMany({ where, data });
      await tx.user.updateMany({ where, data });
      await tx.notice.updateMany({ where, data });
      await tx.labTest.updateMany({ where, data });
      await tx.testWindow.updateMany({ where, data });
      await tx.sponsorship.updateMany({ where, data });
      await tx.importBatch.updateMany({ where, data });
      await tx.universityPlan.updateMany({ where, data });
      await tx.university.delete({ where: { id: from.id } });
    }, { timeout: 60000 });
    await audit(u.id, "university.merge", into.id, summary);
    return { ok: true, ...summary };
  }
  if (b.op === "fillCampus") {
    // Group rows that have exactly one campus record (usually "Main campus"): students and staff with no campus belong there.
    const unis = await prisma.university.findMany({ where: { groupName: { not: null } }, select: { id: true, campuses: { select: { id: true } } } });
    let n = 0;
    for (const x of unis) {
      if (x.campuses.length !== 1) continue;
      const cid = x.campuses[0].id;
      const loose = await prisma.profile.findMany({ where: { universityId: x.id, campusId: null }, select: { userId: true } });
      n += loose.length;
      if (b.dryRun || !loose.length) continue;
      await prisma.profile.updateMany({ where: { universityId: x.id, campusId: null }, data: { campusId: cid } });
      await prisma.user.updateMany({ where: { id: { in: loose.map((l) => l.userId) }, campusId: null }, data: { campusId: cid } });
    }
    if (!b.dryRun) await audit(u.id, "campus.fill", "profiles", { linked: n });
    return { ok: true, linked: n, dryRun: !!b.dryRun };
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
    await moveCampus(tx, from, into);
    if (b.newName) await tx.campus.update({ where: { id: into.id }, data: { name: b.newName.trim() } });
  });
  await audit(u.id, "campus.merge", into.id, { from: from.name, into: b.newName ?? into.name });
  return { ok: true };
});
