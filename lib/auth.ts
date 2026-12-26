// Sign-in with a password only. Students use university plus roll number (or email), staff use email.
// Staff roles must also pass a second factor (authenticator app) before they can use their panel.
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { verifyTotp } from "./totp";
import { decrypt } from "./crypto";
import { HttpError } from "./errors";
import { verifyPassword } from "./password";
import { audit } from "./audit";

export { HttpError };

/** Roles that must use two-factor authentication. The super admin (ADMIN) is not forced and can turn it on from the Security page. */
export const TWO_FACTOR_ROLES: Role[] = ["HOD", "CAMPUS_ADMIN", "FOCAL", "CHAIR", "DEAN", "VC", "DIRECTOR", "GOV"];

/** Staging only: QA test accounts (@tayarihub.test) skip 2FA when QA_SKIP_2FA=1 on a Vercel Preview deployment. Never active on the live site. */
export function needsTwoFactor(u: { role: Role; email?: string | null }): boolean {
  if (!TWO_FACTOR_ROLES.includes(u.role)) return false;
  const qa = process.env.VERCEL_ENV === "preview" && process.env.QA_SKIP_2FA === "1" && !!u.email?.toLowerCase().endsWith("@tayarihub.test");
  return !qa;
}

/** Find the account for a login: email, or university plus roll number. */
async function findLogin(login: string, universityId?: string) {
  const l = login.trim();
  let user;
  if (l.includes("@")) user = await prisma.user.findUnique({ where: { email: l.toLowerCase() } });
  else {
    // Roll numbers are matched ignoring case, spaces, dashes and Excel formatting. If the student picked a
    // slightly different entry for their university, a roll number that exists only once is still found.
    const key = l.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!key) return null;
    const hits = await prisma.$queryRaw<{ userId: string; universityId: string }[]>`SELECT "userId", "universityId" FROM "Profile" WHERE regexp_replace(upper("rollNumber"), '[^A-Z0-9]', '', 'g') = ${key} LIMIT 20`;
    const pick = hits.find((h) => h.universityId === universityId) ?? (hits.length === 1 ? hits[0] : undefined);
    user = pick ? await prisma.user.findUnique({ where: { id: pick.userId } }) : null;
  }
  if (!user) return null;
  // The hash is hidden from normal queries, so read it directly.
  const rows = await prisma.$queryRaw<{ passwordHash: string | null }[]>`SELECT "passwordHash" FROM "User" WHERE id = ${user.id}`;
  return { ...user, passwordHash: rows[0]?.passwordHash ?? null };
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 7 * 24 * 3600 },
  providers: [
    CredentialsProvider({
      id: "password",
      name: "Password",
      credentials: { login: { type: "text" }, universityId: { type: "text" }, password: { type: "password" } },
      async authorize(c) {
        if (!c?.login || !c?.password) return null;
        const user = await findLogin(c.login, c.universityId || undefined);
        if (!user) return null;
        // A lock is never extended by more tries: the time left is reported and counts down to the original end.
        if (user.lockedUntil && user.lockedUntil > new Date()) throw new Error(`LOCKED_${user.lockedUntil.getTime()}`);
        if (!verifyPassword(c.password, user.passwordHash)) {
          // After a lock has ended the count starts again from zero, so one wrong try does not lock again.
          const fails = (user.lockedUntil ? 0 : user.failedLogins) + 1;
          const until = fails >= 5 ? new Date(Date.now() + 15 * 60000) : null;
          await prisma.user.update({ where: { id: user.id }, data: { failedLogins: fails, lockedUntil: until } });
          await audit(user.id, "signin.fail").catch(() => {});
          if (until) throw new Error(`LOCKED_${until.getTime()}`);
          return null;
        }
        if (user.status === "BLOCKED") throw new Error("BLOCKED");
        if (user.role !== "STUDENT" && user.status === "PENDING") throw new Error("PENDING_APPROVAL");
        await prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null, lastSeenAt: new Date() } });
        await audit(user.id, "signin.ok").catch(() => {});
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  pages: { signIn: "/signin" },
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) token.uid = user.id;
      if (!token.uid) return token;
      // The second factor is checked when the client calls update({ totp: "123456" }).
      if (trigger === "update" && session?.totp) {
        const u = await prisma.user.findUnique({ where: { id: token.uid as string }, select: { totpSecret: true, totpEnabled: true, failedLogins: true, lockedUntil: true } });
        const locked = u?.lockedUntil && u.lockedUntil > new Date();
        if (!locked && u?.totpEnabled && u.totpSecret && verifyTotp(decrypt(u.totpSecret), String(session.totp))) {
          token.tfa = true;
          await prisma.user.update({ where: { id: token.uid as string }, data: { failedLogins: 0 } });
        } else {
          if (!locked) {
            const fails = (u?.lockedUntil ? 0 : u?.failedLogins ?? 0) + 1;
            await prisma.user.update({ where: { id: token.uid as string }, data: { failedLogins: fails, lockedUntil: fails >= 5 ? new Date(Date.now() + 15 * 60000) : null } });
          }
        }
      }
      const db = await prisma.user.findUnique({
        where: { id: token.uid as string },
        select: { role: true, status: true, universityId: true, campusId: true, departmentId: true, employerId: true, sponsorId: true, totpEnabled: true, locale: true, mustChangePassword: true, university: { select: { groupName: true } } },
      });
      if (db) { const { university, ...rest } = db; Object.assign(token, rest, { groupName: university?.groupName ?? null }); }
      return token;
    },
    async session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user, id: token.uid, role: token.role, status: token.status, universityId: token.universityId, campusId: token.campusId,
          departmentId: token.departmentId, employerId: token.employerId, sponsorId: token.sponsorId, totpEnabled: token.totpEnabled, tfa: !!token.tfa, locale: token.locale, mustChangePassword: !!token.mustChangePassword, groupName: (token.groupName as string | null) ?? null,
        },
      };
    },
  },
};

export type SessionUser = {
  id: string; role: Role; status: string; email?: string | null;
  universityId: string | null; campusId: string | null; departmentId: string | null;
  employerId: string | null; sponsorId: string | null; totpEnabled: boolean; tfa: boolean; locale: string; mustChangePassword?: boolean; groupName?: string | null;
};

export async function currentUser(): Promise<SessionUser | null> {
  const s = await getServerSession(authOptions);
  return (s?.user as SessionUser) ?? null;
}

export async function requireUser(opts: { allowWithout2fa?: boolean; allowPasswordChange?: boolean } = {}): Promise<SessionUser> {
  const u = await currentUser();
  if (!u?.id) throw new HttpError(401, "Please sign in.");
  if (u.status === "BLOCKED") throw new HttpError(403, "Your account is blocked. Contact support.");
  if (u.role !== "STUDENT" && u.status === "PENDING") throw new HttpError(403, "Your registration is waiting for approval by the NSCT super admin.", "PENDING_APPROVAL");
  if (!opts.allowPasswordChange && u.mustChangePassword) throw new HttpError(403, "Please set a new password to continue.", "PASSWORD_CHANGE");
  if (!opts.allowWithout2fa && needsTwoFactor(u)) {
    if (!u.totpEnabled) throw new HttpError(403, "Set up two-factor authentication to continue.", "2FA_SETUP");
    if (!u.tfa) throw new HttpError(403, "Enter your authenticator code to continue.", "2FA_REQUIRED");
  }
  prisma.user.update({ where: { id: u.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  return u;
}

// University ladder. GOV, EMPLOYER and SPONSOR sit outside it and never see student records.
const RANK: Record<Role, number> = { STUDENT: 0, GOV: -1, EMPLOYER: -1, SPONSOR: -1, FACULTY: 1, HOD: 2, DEAN: 2, VC: 2, DIRECTOR: 2, CAMPUS_ADMIN: 3, FOCAL: 4, CHAIR: 4, ADMIN: 9 };
export const GROUP_ROLES: Role[] = ["DEAN", "VC", "DIRECTOR"];

export async function requireRole(min: Role): Promise<SessionUser> {
  const u = await requireUser();
  if (RANK[u.role] < RANK[min]) throw new HttpError(403, "You do not have access to this.");
  return u;
}

export async function requireAnyRole(roles: Role[]): Promise<SessionUser> {
  const u = await requireUser();
  if (!roles.includes(u.role)) throw new HttpError(403, "You do not have access to this.");
  return u;
}

/** Staff can only see their own part of the hierarchy. Returns a Prisma filter for Profile. */
export function profileScope(u: SessionUser, requestedUniversityId?: string | null, wide = false): { universityId?: string; campusId?: string; departmentId?: string; university?: { groupName: string } } {
  if (u.role === "ADMIN") return requestedUniversityId ? { universityId: requestedUniversityId } : {};
  // Dean, VC and directors see every campus and affiliated college of their university group, in the report pages that ask for it.
  if (wide && GROUP_ROLES.includes(u.role) && u.groupName) return { university: { groupName: u.groupName } };
  if (!u.universityId) throw new HttpError(403, "Your account is not linked to a university.");
  if (u.role === "HOD") {
    if (!u.departmentId) throw new HttpError(403, "Your account is not linked to a department.");
    return { universityId: u.universityId, departmentId: u.departmentId };
  }
  // Focal persons and chairs linked to one department see only that department.
  if ((u.role === "FOCAL" || u.role === "CHAIR") && u.departmentId) return { universityId: u.universityId, departmentId: u.departmentId };
  if (u.role === "CAMPUS_ADMIN") {
    if (!u.campusId) throw new HttpError(403, "Your account is not linked to a campus.");
    return { universityId: u.universityId, campusId: u.campusId };
  }
  return { universityId: u.universityId };
}

/** Kept for older routes. */
export function universityScope(u: SessionUser, requested?: string | null): string | null {
  if (u.role === "ADMIN") return requested || null;
  if (!u.universityId) throw new HttpError(403, "Your account is not linked to a university.");
  return u.universityId;
}

export const HOME: Record<Role, string> = {
  STUDENT: "/dashboard", FACULTY: "/contribute", HOD: "/university", CAMPUS_ADMIN: "/university", FOCAL: "/university", CHAIR: "/university", DEAN: "/university", VC: "/university", DIRECTOR: "/university",
  GOV: "/gov", EMPLOYER: "/employer", SPONSOR: "/sponsor", ADMIN: "/admin/analytics",
};
