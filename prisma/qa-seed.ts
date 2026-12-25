// QA test accounts for the staging site only. Runs when VERCEL_ENV is "preview" and QA_SEED=1.
// It never runs on the live site. Passwords are random and are printed once in the build log
// (visible only to the Vercel team), only when an account has no password yet or QA_RESET=1.
import type { PrismaClient, Role } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../lib/password";

type Acct = { key: string; role: Role; name: string; uni: string; roll?: string };

const ACCOUNTS: Acct[] = [
  { key: "student1", role: "STUDENT", name: "QA Student One", uni: "Air University, E-9, Islamabad", roll: "QA-001" },
  { key: "student2", role: "STUDENT", name: "QA Student Two", uni: "Air University, Multan Campus", roll: "QA-002" },
  { key: "focal", role: "FOCAL", name: "QA Focal Person", uni: "Air University, E-9, Islamabad" },
  { key: "hod", role: "HOD", name: "QA Head of Department", uni: "Air University, E-9, Islamabad" },
  { key: "campusadmin", role: "CAMPUS_ADMIN", name: "QA Campus Admin", uni: "Air University, E-9, Islamabad" },
  { key: "admin", role: "ADMIN", name: "QA Super Admin", uni: "Air University, E-9, Islamabad" },
];

export async function seedQaAccounts(prisma: PrismaClient) {
  if (process.env.VERCEL_ENV !== "preview" || process.env.QA_SEED !== "1") return;
  const reset = process.env.QA_RESET === "1";
  const lines: string[] = [];
  for (const a of ACCOUNTS) {
    const uni = await prisma.university.findFirst({ where: { name: a.uni } });
    if (!uni) { console.log(`QA seed: university not found, skipped ${a.key}: ${a.uni}`); continue; }
    let campus = await prisma.campus.findFirst({ where: { universityId: uni.id }, orderBy: { name: "asc" } });
    if (!campus) campus = await prisma.campus.create({ data: { universityId: uni.id, name: "Main campus" } });
    let dept = await prisma.department.findFirst({ where: { campusId: campus.id }, orderBy: { name: "asc" } });
    if (!dept) dept = await prisma.department.create({ data: { campusId: campus.id, name: "Computing", programs: [] } });

    const email = `qa.${a.key}@tayarihub.test`;
    const ex = await prisma.user.findUnique({ where: { email } });
    const setPw = !ex?.passwordHash || reset;
    const pw = setPw ? randomBytes(9).toString("base64url") + "a1" : "";
    const scoped = a.role === "ADMIN" ? {} : { universityId: uni.id, campusId: campus.id };
    const dep = a.role === "HOD" || a.role === "STUDENT" ? { departmentId: dept.id } : {};
    const user = await prisma.user.upsert({
      where: { email },
      create: { email, name: a.name, role: a.role, status: "ACTIVE", emailVerified: new Date(), passwordHash: hashPassword(pw), ...scoped, ...dep },
      update: { role: a.role, status: "ACTIVE", failedLogins: 0, lockedUntil: null, ...scoped, ...dep, ...(setPw ? { passwordHash: hashPassword(pw), mustChangePassword: false } : {}) },
    });
    if (a.role === "STUDENT") {
      await prisma.profile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, fullName: a.name, universityId: uni.id, campusId: campus.id, departmentId: dept.id, program: "BS Computer Science", semester: "6", rollNumber: a.roll!, gender: "Male", verifiedAt: new Date() },
        update: { universityId: uni.id, campusId: campus.id, departmentId: dept.id },
      });
    }
    lines.push(`${a.role} ${email}${setPw ? ` password=${pw}` : " (password unchanged)"}`);
  }
  console.log("QA seed accounts (staging only):\n" + lines.join("\n"));
}
