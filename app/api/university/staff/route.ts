export const dynamic = "force-dynamic";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole, HttpError } from "@/lib/auth";
import { handle } from "@/lib/http";
import { audit } from "@/lib/audit";
import { hashPassword, tempPassword } from "@/lib/password";
import { emailTaken } from "@/lib/register";

/**
 * Team access for a university focal person: create and manage the accounts of Heads of Department and the Dean.
 * A Vice Chancellor or Director QEC account can only be made by the super admin, never here.
 * Everything stays inside the focal person's own university. A department focal person can only make the HOD of that department.
 */
const DEAN = "Dean";
const HOD_TITLE = "Head of Department";

async function ctx() {
  const u = await requireRole("FOCAL");
  if (u.role === "ADMIN") throw new HttpError(400, "Super admins create these accounts in Users and roles.");
  if (u.role !== "FOCAL") throw new HttpError(403, "Only the university focal person manages team access.");
  if (!u.universityId) throw new HttpError(403, "Your account is not linked to a university.");
  return u;
}

export const GET = handle(async () => {
  const u = await ctx();
  const where = u.departmentId ? { universityId: u.universityId!, role: "HOD" as const, departmentId: u.departmentId } : { universityId: u.universityId!, OR: [{ role: "HOD" as const }, { role: "CHAIR" as const, designation: DEAN }] };
  const [team, campuses] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, name: true, email: true, role: true, designation: true, status: true, lastSeenAt: true, totpEnabled: true, mustChangePassword: true, createdAt: true, campus: { select: { name: true } }, department: { select: { name: true } } } }),
    prisma.campus.findMany({ where: { universityId: u.universityId! }, orderBy: { name: "asc" }, select: { id: true, name: true, departments: { orderBy: { name: "asc" }, select: { id: true, name: true } } } }),
  ]);
  const limited = !!u.departmentId;
  return { team, campuses: limited ? campuses.map((c) => ({ ...c, departments: c.departments.filter((d) => d.id === u.departmentId) })).filter((c) => c.departments.length) : campuses, canMakeDean: !limited };
});

const NewUser = z.object({
  name: z.string().trim().min(2).max(80).regex(/^[\p{L}][\p{L} .'-]+$/u, "Name can contain letters only."),
  email: z.string().trim().email().max(120),
  kind: z.enum(["HOD", "DEAN"]),
  campusId: z.string().optional(),
  departmentId: z.string().optional(),
});

export const POST = handle(async (req: Request) => {
  const u = await ctx();
  const b = NewUser.parse(await req.json());
  if (b.kind === "DEAN" && u.departmentId) throw new HttpError(403, "Only a university-wide focal person can create a Dean account.");
  const email = b.email.toLowerCase();
  if (await emailTaken(email)) throw new HttpError(409, "This email already has an account.");
  let campusId: string | null = null, departmentId: string | null = null;
  if (b.kind === "HOD") {
    if (!b.campusId || !b.departmentId) throw new HttpError(400, "Choose the campus and the department.");
    const d = await prisma.department.findFirst({ where: { id: b.departmentId, campusId: b.campusId, campus: { universityId: u.universityId! } }, select: { id: true } });
    if (!d) throw new HttpError(400, "That department is not in your university.");
    if (u.departmentId && d.id !== u.departmentId) throw new HttpError(403, "You can only create the HOD of your own department.");
    campusId = b.campusId; departmentId = d.id;
  }
  const temp = tempPassword();
  const created = await prisma.user.create({
    data: { name: b.name, email, role: b.kind === "HOD" ? "HOD" : "CHAIR", designation: b.kind === "HOD" ? HOD_TITLE : DEAN, status: "ACTIVE", universityId: u.universityId!, campusId, departmentId, passwordHash: hashPassword(temp, true), mustChangePassword: true },
  });
  await audit(u.id, `team.create.${b.kind.toLowerCase()}`, created.id);
  return { ok: true, tempPassword: temp };
});

const Patch = z.object({ id: z.string(), action: z.enum(["resetPassword", "block", "unblock", "reset2fa"]) });

export const PATCH = handle(async (req: Request) => {
  const u = await ctx();
  const b = Patch.parse(await req.json());
  const t = await prisma.user.findFirst({ where: { id: b.id, universityId: u.universityId!, OR: [{ role: "HOD" }, { role: "CHAIR", designation: DEAN }] }, select: { id: true, role: true, departmentId: true } });
  if (!t) throw new HttpError(404, "Account not found.");
  if (u.departmentId && (t.role !== "HOD" || t.departmentId !== u.departmentId)) throw new HttpError(403, "You can only manage the HOD of your own department.");
  let tempPw: string | undefined;
  if (b.action === "block") await prisma.user.update({ where: { id: t.id }, data: { status: "BLOCKED" } });
  else if (b.action === "unblock") await prisma.user.update({ where: { id: t.id }, data: { status: "ACTIVE" } });
  else if (b.action === "reset2fa") await prisma.user.update({ where: { id: t.id }, data: { totpEnabled: false, totpSecret: null } });
  else { tempPw = tempPassword(); await prisma.user.update({ where: { id: t.id }, data: { passwordHash: hashPassword(tempPw, true), mustChangePassword: true, failedLogins: 0, lockedUntil: null } }); }
  await audit(u.id, `team.${b.action}`, t.id);
  return { ok: true, tempPassword: tempPw };
});
