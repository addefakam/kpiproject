"use server";
// Bulchiinsa Karoora Waggaa: sarara KPI (karoora haquu / KPI haquu), bara baajataa haaraa,
// karoora bara darbee garagalchuu, karoora cufuu/banuu fi karoora damee haquu. Bulchaa qofa.
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash, type Flash } from "@/lib/flash";
import { audit } from "@/lib/audit";
import { settingNum } from "@/lib/settings";
import { fiscalYearDates } from "@/lib/period";
import { qs } from "@/lib/view";

const back = (fy: unknown, sector: unknown) => "/karoora" + qs({ fy: Number(fy) || null, sector: Number(sector) || null });

/** Sarara KPI tokko: "clear:<kpiId>" = karoora bara kanaa haqi; "remove:<kpiId>" = KPI haqi (daataa yoo qabaate dhaabi) */
export async function planRowAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const fyId = Number(fd.get("fy")) || null;
  const to = back(fyId, fd.get("sector"));
  const [op, raw] = String(fd.get("op") ?? "").split(":");
  const kpiId = Number(raw);
  const k = Number.isInteger(kpiId) ? await prisma.kpi.findUnique({ where: { id: kpiId }, select: { id: true, code: true, name: true } }) : null;
  if (!k) redirect(withFlash(to, [["danger", t("err.404")]]));
  if (op === "clear") {
    if (!fyId) redirect(to);
    const fy = await prisma.fiscalYear.findUnique({ where: { id: fyId } });
    if (!fy || fy.locked) redirect(withFlash(to, [["danger", t("entry.fy_locked")]]));
    const n = (await prisma.plan.deleteMany({ where: { fyId, kpiId } })).count;
    await audit("plan_clear", u.id, "plan", null, { fy: fy.label, kpi: k.code, rows: n });
    redirect(withFlash(to, [["success", t("plan.row_cleared", { code: k.code, n })]]));
  }
  if (op === "remove") {
    const entries = await prisma.entry.count({ where: { kpiId } });
    if (entries) {
      // Galteen raawwii jira: KPI hin haqamu (seenaa eeguuf), garuu hojii irraa ni dhaabbata
      await prisma.kpi.update({ where: { id: kpiId }, data: { active: false } });
      await audit("kpi_deactivate", u.id, "kpi", kpiId, { code: k.code, entries });
      redirect(withFlash(to, [["warning", t("plan.row_deactivated", { code: k.code, n: entries })]]));
    }
    await prisma.$transaction([
      prisma.plan.deleteMany({ where: { kpiId } }),
      prisma.kpiLocation.deleteMany({ where: { kpiId } }),
      prisma.kpi.delete({ where: { id: kpiId } }),
    ]);
    await audit("delete", u.id, "kpi", kpiId, { code: k.code, name: k.name });
    redirect(withFlash(to, [["success", t("plan.row_removed", { code: k.code })]]));
  }
  redirect(to);
}

/** Bara baajataa: new_fy | copy_prev | lock | unlock | clear_sector */
export async function planYearAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const fyId = Number(fd.get("fy")) || null;
  const sectorId = Number(fd.get("sector")) || null;
  const op = String(fd.get("op") ?? "");
  const to = back(fyId, sectorId);
  const fy = fyId ? await prisma.fiscalYear.findUnique({ where: { id: fyId } }) : null;
  const msgs: Flash[] = [];
  if (op === "new_fy") {
    const labels = (await prisma.fiscalYear.findMany({ select: { label: true } })).map((f) => parseInt(f.label, 10)).filter(Number.isFinite);
    const label = String((labels.length ? Math.max(...labels) : new Date().getFullYear() - 8) + 1);
    let dates: [string | null, string | null] = [null, null];
    try { dates = fiscalYearDates(label, await settingNum("fy_start_eth_month", 11), await settingNum("fy_start_eth_day", 1)); } catch { /* guyyaan booda guutama */ }
    const nf = await prisma.fiscalYear.create({ data: { label, startDate: dates[0], endDate: dates[1] } });
    await audit("create", u.id, "fiscal_year", nf.id, { label });
    redirect(withFlash(back(nf.id, sectorId), [["success", t("plan.fy_created", { label })]]));
  }
  if (!fy) redirect(to);
  if (op === "lock" || op === "unlock") {
    await prisma.fiscalYear.update({ where: { id: fy.id }, data: { plansLocked: op === "lock" } });
    await audit("plans_" + op, u.id, "fiscal_year", fy.id, { label: fy.label });
    redirect(withFlash(to, [["success", t(op === "lock" ? "plan.locked_done" : "plan.unlocked_done", { fy: fy.label })]]));
  }
  if (fy.locked) redirect(withFlash(to, [["danger", t("entry.fy_locked")]]));
  if (op === "copy_prev" && sectorId) {
    const prev = (await prisma.fiscalYear.findMany({ orderBy: { label: "desc" } })).find((f) => f.label < fy.label);
    if (!prev) redirect(to);
    const linked = new Set((await prisma.kpiLocation.findMany({ where: { kpi: { sectorId, active: true } } })).map((a) => `${a.kpiId}:${a.locationId}`));
    const have = new Set((await prisma.plan.findMany({ where: { fyId: fy.id, kpi: { sectorId } }, select: { kpiId: true, locationId: true, annualPlan: true } }))
      .filter((p) => p.annualPlan !== null).map((p) => `${p.kpiId}:${p.locationId}`));
    let n = 0;
    for (const p of await prisma.plan.findMany({ where: { fyId: prev.id, kpi: { sectorId, active: true }, annualPlan: { not: null } } })) {
      const key = `${p.kpiId}:${p.locationId}`;
      if (!linked.has(key) || have.has(key)) continue;
      await prisma.plan.upsert({
        where: { fyId_locationId_kpiId: { fyId: fy.id, locationId: p.locationId, kpiId: p.kpiId } },
        create: { fyId: fy.id, locationId: p.locationId, kpiId: p.kpiId, annualPlan: p.annualPlan, baseline: p.baseline, updatedBy: u.id, updatedAt: new Date() },
        update: { annualPlan: p.annualPlan, baseline: p.baseline, updatedBy: u.id, updatedAt: new Date() },
      });
      n++;
    }
    await audit("plan_copy", u.id, "plan", null, { from: prev.label, to: fy.label, sectorId, rows: n });
    msgs.push(["success", t("plan.copied", { n, from: prev.label })]);
  }
  if (op === "clear_sector" && sectorId) {
    const n = (await prisma.plan.deleteMany({ where: { fyId: fy.id, kpi: { sectorId } } })).count;
    await audit("plan_clear", u.id, "plan", null, { fy: fy.label, sectorId, rows: n });
    msgs.push(["success", t("plan.sector_cleared", { n })]);
  }
  redirect(withFlash(to, msgs));
}
