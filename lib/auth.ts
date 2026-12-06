import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect, forbidden } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import prisma from "./prisma";
import type { Prisma } from "@/generated/prisma/client";
import { settingNum } from "./settings";

export const SESSION_COOKIE = "kpi_session";

function secret() {
  const s = process.env.SECRET_KEY;
  if (!s || s.length < 16) throw new Error("SECRET_KEY environment variable is missing (16+ characters)");
  return new TextEncoder().encode(s);
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 10);
export const checkPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export async function createSession(uid: number) {
  const minutes = await settingNum("session_minutes", 240);
  const token = await new SignJWT({ uid })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + minutes * 60)
    .sign(secret());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: minutes * 60,
    secure: await isHttps(),
  });
}

/** Cookie "secure" HTTPS irratti qofa (Vercel: yeroo hunda HTTPS; LAN http irrattis seeniin ni hojjeta) */
async function isHttps() {
  if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === "1";
  const h = await headers();
  return (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof loadUser>>>;

async function loadUser(uid: number) {
  return prisma.user.findFirst({
    where: { id: uid, active: true },
    include: { role: true, sector: true, location: true },
  });
}

/** Fayyadamaa amma seene (yookaan null) */
export const getUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return await loadUser(Number(payload.uid));
  } catch {
    return null;
  }
});

export type Perm = "canAdmin" | "canEnter" | "canApprove" | "canImport" | "canViewAll";

export function can(u: CurrentUser | null, p: Perm) {
  return !!u && (u.role.canAdmin || u.role[p]);
}

/** Fuula/gocha eegumsa: seenuu (fi mirga) barbaachisa */
export async function requireUser(perm?: Perm, opts: { allowPwChange?: boolean } = {}) {
  const u = await getUser();
  if (!u) redirect("/seeni");
  if (u.mustChangePw && !opts.allowPwChange) redirect("/jecha-icciitii");
  if (perm && !can(u, perm)) forbidden();
  return u;
}

/** KPI itti gaafatamaa tokkoo: kpi.owner, yoo duwwaa ta'e immoo abbaa damee (sector.owner) */
export function ownerKpiWhere(owner: string): Prisma.KpiWhereInput {
  return { OR: [{ owner }, { AND: [{ OR: [{ owner: null }, { owner: "" }] }, { sector: { owner } }] }] };
}

/** KPI tokko itti gaafatamaa kanaaf ta'uu isaa (ownerKpiWhere waliin walsima) */
export function ownsKpi(owner: string, kpiOwner: string | null | undefined, sectorOwner: string | null | undefined) {
  return (kpiOwner && kpiOwner.trim() ? kpiOwner : sectorOwner ?? "") === owner;
}

export type KpiScope = Prisma.KpiWhereInput | null;

/** Daangaa: [sectorId, locationId, KPI itti gaafatamaa]; null = hunda. Server irratti fuula fi gocha hundaan hojiirra oola. */
export function scope(u: CurrentUser, forView = false): [number | null, number | null, KpiScope] {
  if (u.role.canAdmin || (forView && u.role.canViewAll)) return [null, null, null];
  return [u.sectorId ?? null, u.locationId ?? null, u.owner ? ownerKpiWhere(u.owner) : null];
}

/** KPI (sectorId, owner, sector.owner) fi aanaa tokko daangaa fayyadamaa keessa jiraachuu */
export function kpiInScope(u: CurrentUser, k: { sectorId: number; owner: string | null; sector: { owner: string | null } }, locationId: number | null, forView = false) {
  const [s, l, kw] = scope(u, forView);
  if (s !== null && s !== k.sectorId) return false;
  if (l !== null && locationId !== null && l !== locationId) return false;
  if (kw && !ownsKpi(u.owner!, k.owner, k.sector.owner)) return false;
  return true;
}

export function inScope(u: CurrentUser, sectorId: number, locationId: number, forView = false) {
  const [s, l] = scope(u, forView);
  return (s === null || s === sectorId) && (l === null || l === locationId);
}
