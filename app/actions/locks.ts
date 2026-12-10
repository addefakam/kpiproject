"use server";
// Cufaa daataa: bulchaa sirnaa qofatu cufa/bana. Gochi hundi audit keessatti (fayyadamaa fi yeroo) galmaa'a.
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash } from "@/lib/flash";
import { audit } from "@/lib/audit";
import { qs } from "@/lib/view";
import { periodLabel } from "@/lib/period";
import { weekCfg, weeklyFor, finalizeMonth, reopenMonth } from "@/lib/weekly";
import defaults from "@/seed/defaults.json";

/** Teessoo deebii: karaa keessaa qofa (open redirect dhorki) */
const safeBack = (v: FormDataEntryValue | null, dflt: string) => {
  const s = String(v ?? "");
  return s.startsWith("/") && !s.startsWith("//") && !s.includes("\\") ? s : dflt;
};
const id = (v: FormDataEntryValue | null) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : null; };

/** Ibsa cufaa (audit fi ergaa): koodii/maqaa dubbifamu */
async function describe(l: { kind: string; fyId: number; sectorId: number | null; kpiId: number | null; periodTypeId: number | null; periodNo: number | null; locationId: number | null; note?: string | null }) {
  const [fy, sector, kpi, pt, loc] = await Promise.all([
    prisma.fiscalYear.findUnique({ where: { id: l.fyId }, select: { label: true } }),
    l.sectorId ? prisma.sector.findUnique({ where: { id: l.sectorId }, select: { name: true } }) : null,
    l.kpiId ? prisma.kpi.findUnique({ where: { id: l.kpiId }, select: { code: true } }) : null,
    l.periodTypeId ? prisma.periodType.findUnique({ where: { id: l.periodTypeId }, include: { names: true } }) : null,
    l.locationId ? prisma.location.findUnique({ where: { id: l.locationId }, select: { name: true } }) : null,
  ]);
  const pname = pt ? (l.periodNo ? periodLabel(pt, l.periodNo) : pt.name) : null;
  return {
    kind: l.kind, fy: fy?.label, ...(sector ? { sector: sector.name } : {}), ...(kpi ? { kpi: kpi.code } : {}),
    ...(pname ? { period: pname } : {}), ...(loc ? { location: loc.name } : {}), ...(l.note ? { note: l.note } : {}),
  };
}

/** Karoora Waggaa: op = lock_sector | unlock_sector | lock_kpi:<id> | unlock_kpi:<id> */
export async function planLockAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const fyId = id(fd.get("fy"));
  const sectorId = id(fd.get("sector"));
  const to = "/karoora" + qs({ fy: fyId, sector: sectorId });
  const [op, raw] = String(fd.get("op") ?? "").split(":");
  if (!fyId || !(await prisma.fiscalYear.findUnique({ where: { id: fyId } }))) redirect(to);
  if (op === "lock_sector" || op === "unlock_sector") {
    if (!sectorId) redirect(to);
    const where = { kind: "plan", fyId: fyId!, sectorId, kpiId: null };
    const sector = await prisma.sector.findUnique({ where: { id: sectorId }, select: { name: true } });
    if (!sector) redirect(to);
    if (op === "lock_sector") {
      if (!(await prisma.dataLock.findFirst({ where }))) {
        const l = await prisma.dataLock.create({ data: { ...where, createdBy: u.id } });
        await audit("lock", u.id, "data_lock", l.id, await describe(l));
      }
      redirect(withFlash(to, [["success", t("lock.sector_locked", { name: sector!.name })]]));
    }
    for (const l of await prisma.dataLock.findMany({ where })) {
      await prisma.dataLock.delete({ where: { id: l.id } });
      await audit("unlock", u.id, "data_lock", l.id, await describe(l));
    }
    redirect(withFlash(to, [["success", t("lock.sector_unlocked", { name: sector!.name })]]));
  }
  if (op === "lock_kpi" || op === "unlock_kpi") {
    const kpi = id(raw) ? await prisma.kpi.findUnique({ where: { id: Number(raw) }, select: { id: true, code: true, sectorId: true } }) : null;
    if (!kpi) redirect(withFlash(to, [["danger", t("err.404")]]));
    const where = { kind: "plan", fyId: fyId!, kpiId: kpi!.id };
    if (op === "lock_kpi") {
      if (!(await prisma.dataLock.findFirst({ where }))) {
        const l = await prisma.dataLock.create({ data: { ...where, sectorId: kpi!.sectorId, createdBy: u.id } });
        await audit("lock", u.id, "data_lock", l.id, await describe(l));
      }
      redirect(withFlash(to, [["success", t("lock.kpi_locked", { code: kpi!.code })]]));
    }
    for (const l of await prisma.dataLock.findMany({ where })) {
      await prisma.dataLock.delete({ where: { id: l.id } });
      await audit("unlock", u.id, "data_lock", l.id, await describe(l));
    }
    redirect(withFlash(to, [["success", t("lock.kpi_unlocked", { code: kpi!.code })]]));
  }
  redirect(to);
}

/** Galtee Daataa: cufaa haaraa (Bara + Yeroo; Damee/Aanaa filannoo). pno duwwaa = yeroo hunda; pt duwwaa = bara guutuu */
export async function entryLockAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const back = safeBack(fd.get("back"), "/bulchiinsa/cufaa");
  const fyId = id(fd.get("fy"));
  const periodTypeId = id(fd.get("pt"));
  const periodNo = periodTypeId ? id(fd.get("pno")) : null;
  const sectorId = id(fd.get("sector"));
  const locationId = id(fd.get("location"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 300) || null;
  if (!fyId || !(await prisma.fiscalYear.findUnique({ where: { id: fyId } }))) redirect(withFlash(back, [["danger", t("lock.need_fy")]]));
  if (periodTypeId) {
    const pt = await prisma.periodType.findUnique({ where: { id: periodTypeId } });
    if (!pt || (periodNo !== null && periodNo > pt.periodsPerYear)) redirect(withFlash(back, [["danger", t("err.404")]]));
  }
  const key = { kind: "entry", fyId: fyId!, periodTypeId, periodNo, sectorId, locationId };
  if (await prisma.dataLock.findFirst({ where: key })) redirect(withFlash(back, [["info", t("lock.exists")]]));
  const l = await prisma.dataLock.create({ data: { ...key, note, createdBy: u.id } });
  // Galtee torbanaa: ji'a guutuu cufuun gatii ji'aa duraanii torbanoota irraa herregameen bakka buusa
  if (periodTypeId && periodNo && !sectorId && !locationId) {
    const pt = await prisma.periodType.findUnique({ where: { id: periodTypeId } });
    if (pt && weeklyFor(await weekCfg(), pt)) await finalizeMonth(u.id, { id: fyId! }, pt, periodNo);
  }
  const d = await describe(l);
  await audit("lock", u.id, "data_lock", l.id, d);
  redirect(withFlash(back, [["success", t("lock.entry_locked", { what: [d.fy, d.period, d.sector, d.location].filter(Boolean).join(" · ") })]]));
}

/** Cufaa kamiyyuu banuu (id) */
export async function unlockAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const back = safeBack(fd.get("back"), "/bulchiinsa/cufaa");
  const l = id(fd.get("id")) ? await prisma.dataLock.findUnique({ where: { id: Number(fd.get("id")) } }) : null;
  if (!l) redirect(withFlash(back, [["warning", t("lock.gone")]]));
  const d = await describe(l!);
  await prisma.dataLock.delete({ where: { id: l!.id } });
  // Galtee torbanaa: ji'a guutuu irra deebi'anii banuun gatii ji'aa duraanii (cufaa dura) deebisa
  if (l!.kind === "entry" && l!.periodTypeId && l!.periodNo && !l!.sectorId && !l!.locationId) {
    const pt = await prisma.periodType.findUnique({ where: { id: l!.periodTypeId } });
    if (pt && weeklyFor(await weekCfg(), pt)) await reopenMonth(u.id, { id: l!.fyId }, pt, l!.periodNo);
  }
  await audit("unlock", u.id, "data_lock", l!.id, d);
  redirect(withFlash(back, [["success", t("lock.unlocked", { what: [d.fy, d.period, d.kpi, d.sector, d.location].filter(Boolean).join(" · ") })]]));
}

/** Galtee torbanaa: bulchaan torban tokko agarsiisa/dhoksa (qindaa'ina weekly_visible). Torbanni dhokfame fayyadamaa
 *  bulchaa hin taaneef hin mul'atu, hin galfamu; gatiin isaa garuu Raawwii ji'aa keessatti ni lakkaa'ama. */
export async function weekVisibleAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const back = safeBack(fd.get("back"), "/galtee");
  const cfg = await weekCfg();
  const w = id(fd.get("week"));
  if (!w || w > cfg.count) redirect(back);
  const on = !cfg.visible.includes(w!);
  const visible = on ? [...cfg.visible, w!].sort((a, b) => a - b) : cfg.visible.filter((x) => x !== w);
  const def = (defaults.settings as { key: string; label: string; description: string }[]).find((s) => s.key === "weekly_visible");
  await prisma.setting.upsert({ where: { key: "weekly_visible" }, update: { value: visible.join(",") }, create: { key: "weekly_visible", value: visible.join(","), label: def?.label, description: def?.description } });
  await audit(on ? "week_show" : "week_hide", u.id, "setting", null, { week: w, visible: visible.join(",") });
  redirect(withFlash(back, [["success", t(on ? "week.shown" : "week.hidden", { week: t("week.n", { n: w }) })]]));
}
