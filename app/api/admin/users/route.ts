export const dynamic = "force-dynamic";
import type { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireRole, HttpError } from "@/lib/auth";
import { handle } from "@/lib/http";
import { audit } from "@/lib/audit";
import { hashPassword, tempPassword } from "@/lib/password";

const STAFF_ROLES: Role[] = ["FACULTY", "HOD", "CAMPUS_ADMIN", "FOCAL", "CHAIR", "DEAN", "VC", "DIRECTOR", "ADMIN"];

const Q = z.object({
  q: z.string().optional(),
  universityId: z.string().optional(),
  role: z.enum(["STUDENT", "FACULTY", "HOD", "CAMPUS_ADMIN", "FOCAL", "CHAIR", "DEAN", "VC", "DIRECTOR", "GOV", "EMPLOYER", "SPONSOR", "ADMIN"]).optional(),
  status: z.enum(["PENDING", "VERIFIED", "ACTIVE", "BLOCKED"]).optional(),
  staff: z.string().optional(),
  page: z.coerce.number().int().min(0).default(0),
});

/** Every user, with search and filters. 100 per page. */
export const GET = handle(async (req: Request) => {
  await requireRole("ADMIN");
  const f = Q.parse(Object.fromEntries(new URL(req.url).searchParams));
  const where = {
    ...(f.role ? { role: f.role } : f.staff ? { role: { in: STAFF_ROLES } } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.universityId ? { universityId: f.universityId } : {}),
    ...(f.q ? { OR: [{ email: { contains: f.q, mode: "insensitive" as const } }, { phone: { contains: f.q } }, { profile: { fullName: { contains: f.q, mode: "insensitive" as const } } }, { profile: { rollNumber: { contains: f.q, mode: "insensitive" as const } } }] } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: f.page * 100,
      take: 100,
      select: {
        id: true, email: true, phone: true, role: true, status: true, lastSeenAt: true, totpEnabled: true, proUntil: true, createdAt: true, universityId: true, campusId: true, departmentId: true, employerId: true, sponsorId: true,
        university: { select: { name: true } },
        profile: { select: { fullName: true, rollNumber: true, program: true, semester: true, readiness: true, bestMock: true, points: true, leaderboard: true, talentPool: true, consentResearch: true } },
        _count: { select: { attempts: true } },
      },
    }),
  ]);
  return { total, users };
});

const NewUser = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().email().max(120),
  role: z.enum(["FOCAL", "HOD", "CAMPUS_ADMIN", "DEAN", "VC", "DIRECTOR", "ADMIN"]),
  designation: z.enum(["Director QEC", "Director Academics", "Pro Vice Chancellor", "Registrar"]).optional(),
  universityId: z.string().optional(),
  campusId: z.string().optional(),
  departmentId: z.string().optional(),
});

/** Create a focal person, campus admin, HOD or another super admin directly. Returns a temporary password, shown once. */
export const POST = handle(async (req: Request) => {
  const u = await requireRole("ADMIN");
  const b = NewUser.parse(await req.json());
  if (b.role !== "ADMIN" && !b.universityId) throw new HttpError(400, "Choose the university.");
  if (b.role === "DIRECTOR" && !b.designation) throw new HttpError(400, "Choose the post of the director.");
  if (b.role === "CAMPUS_ADMIN" && !b.campusId) throw new HttpError(400, "Choose the campus.");
  if (b.role === "HOD" && (!b.campusId || !b.departmentId)) throw new HttpError(400, "Choose the campus and the department.");
  if (b.role === "HOD" || b.role === "CAMPUS_ADMIN") {
    const c = await prisma.campus.findFirst({ where: { id: b.campusId, universityId: b.universityId }, select: { id: true } });
    if (!c) throw new HttpError(400, "That campus does not belong to the chosen university.");
    if (b.role === "HOD" && !(await prisma.department.findFirst({ where: { id: b.departmentId, campusId: b.campusId }, select: { id: true } }))) throw new HttpError(400, "That department does not belong to the chosen campus.");
  }
  const email = b.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw new HttpError(409, "This email already has an account. Edit it instead.");
  const temp = tempPassword();
  const created = await prisma.user.create({ data: { name: b.name, email, role: b.role, designation: b.role === "DIRECTOR" ? b.designation : b.role === "DEAN" ? "Dean" : b.role === "VC" ? "Vice Chancellor" : b.role === "HOD" ? "Head of Department" : undefined, status: "ACTIVE", universityId: b.role === "ADMIN" ? null : b.universityId, campusId: b.role === "HOD" || b.role === "CAMPUS_ADMIN" ? b.campusId : null, departmentId: b.role === "HOD" ? b.departmentId : null, passwordHash: hashPassword(temp, true), mustChangePassword: true } });
  await audit(u.id, "user.create", created.id, { role: b.role });
  return { ok: true, tempPassword: temp };
});
