"use server";
import crypto from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { checkPassword, createSession, destroySession, getUser, hashPassword } from "@/lib/auth";
import { withFlash } from "@/lib/flash";
import { getT } from "@/lib/i18n";
import { settingNum } from "@/lib/settings";
import { seedDefaults, importStandardWorkbook } from "@/lib/seed";
import path from "node:path";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function loginAction(fd: FormData) {
  const t = await getT();
  const username = s(fd, "username").trim();
  const pw = s(fd, "password");
  const maxTry = await settingNum("login_max_attempts", 0), lockMin = await settingNum("login_lock_minutes", 0);
  const key = username.toLowerCase();
  if (maxTry > 0) {
    const since = new Date(Date.now() - lockMin * 60000);
    if ((await prisma.loginFail.count({ where: { username: key, ts: { gte: since } } })) >= maxTry)
      redirect(withFlash("/seeni", [["danger", t("auth.locked", { n: lockMin })]]));
  }
  const u = await prisma.user.findFirst({ where: { username: { equals: username, mode: "insensitive" } } });
  if (u && u.active && (await checkPassword(pw, u.passwordHash))) {
    await prisma.loginFail.deleteMany({ where: { username: key } });
    await prisma.user.update({ where: { id: u.id }, data: { lastLogin: new Date() } });
    await audit("login", u.id, "user", u.id);
    await createSession(u.id);
    const nxt = s(fd, "next");
    redirect(nxt.startsWith("/") && !nxt.startsWith("//") ? nxt : "/");
  }
  const ip = ((await headers()).get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  await prisma.loginFail.create({ data: { username: key, ip } });
  redirect(withFlash("/seeni", [["danger", t("auth.bad_login")]]));
}

export async function logoutAction() {
  await destroySession();
  redirect("/seeni");
}

export async function changePasswordAction(fd: FormData) {
  const t = await getT();
  const me = await getUser();
  if (!me) redirect("/seeni");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  const old = s(fd, "old"), nw = s(fd, "new"), nw2 = s(fd, "new2");
  const minlen = await settingNum("min_password_length", 6);
  let err: string | null = null;
  if (!(await checkPassword(old, u.passwordHash))) err = t("auth.old_wrong");
  else if (nw !== nw2) err = t("auth.pw_mismatch");
  else if (nw.length < minlen) err = t("auth.pw_short", { n: minlen });
  if (err) redirect(withFlash("/jecha-icciitii", [["danger", err]]));
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(nw), mustChangePw: false } });
  await audit("password_change", u.id, "user", u.id);
  redirect(withFlash("/", [["success", t("auth.pw_changed")]]));
}

/** Qophii jalqabaa browser irraa: SETUP_TOKEN fi fayyadamaan tokkollee yoo hin jirre qofa */
export async function setupAction(fd: FormData) {
  const t = await getT();
  const token = process.env.SETUP_TOKEN;
  if (!token) redirect("/qophii");
  if ((await prisma.user.count()) > 0) redirect("/seeni");
  const given = Buffer.from(s(fd, "token")), want = Buffer.from(token);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) redirect(withFlash("/qophii", [["danger", t("err.403")]]));
  const username = s(fd, "username").trim(), pw = s(fd, "password");
  if (!username || pw.length < 8 || pw !== s(fd, "password2")) redirect(withFlash("/qophii", [["danger", t("setup.bad_input")]]));
  await seedDefaults(prisma);
  let stats: Record<string, unknown> | null = null;
  if (fd.get("import_workbook") && !(await prisma.kpi.count()))
    stats = await importStandardWorkbook(prisma, path.join(process.cwd(), "seed", "Gabaasa_KPI_Standaardii_KMDH.xlsx"), true);
  const role = await prisma.role.findFirstOrThrow({ where: { canAdmin: true }, orderBy: { sort: "asc" } });
  await prisma.user.create({ data: { username, fullName: username, passwordHash: await hashPassword(pw), roleId: role.id, mustChangePw: false } });
  const t2 = await getT();
  redirect(withFlash("/seeni", [["success", t2("setup.done", { stats: stats ? JSON.stringify(stats) : "" })]]));
}
