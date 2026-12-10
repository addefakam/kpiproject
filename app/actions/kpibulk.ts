"use server";
// KPI Damee tokkoo hunda gabatee tokko keessatti al tokkoon gulaaluu (bulchaa sirnaa qofa).
// Sarara jijjiirame qofatu olkaa'ama; KPI tokkoon tokkoon seenaa (audit) keessatti galmaa'a.
import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { withFlash, type Flash } from "@/lib/flash";
import { audit } from "@/lib/audit";
import wbMap from "@/seed/workbook_map.json";

const REFS = ["unitId", "directionId", "planMethodId", "aggregationId"] as const;

export async function saveSectorKpisAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const sectorId = Number(fd.get("sector")) || 0;
  const fy = String(fd.get("fy") ?? "");
  const self = `/bulchiinsa/kpi-damee?sector=${sectorId}${fy ? `&fy=${encodeURIComponent(fy)}` : ""}`;
  const sector = sectorId ? await prisma.sector.findUnique({ where: { id: sectorId }, select: { id: true, name: true } }) : null;
  if (!sector) redirect(withFlash("/bulchiinsa/kpi-damee", [["danger", t("adm.required", { field: t("f.sector_id") })]]));
  // KPI damee kanaa qofa: id kan biraa (damee biraa) dagatama
  const kpis = await prisma.kpi.findMany({ where: { sectorId }, include: { locations: true } });
  const byId = new Map(kpis.map((k) => [k.id, k]));
  const ids = fd.getAll("ids").map(Number).filter((id) => byId.has(id));
  const s = (k: string) => String(fd.get(k) ?? "").trim().replace(/\s+/g, " ");
  const n = (k: string) => Number(fd.get(k)) || null;

  // sadarkaa gabaasaa → aanaalee (workbook_map.reporting_levels)
  const levels = ((wbMap as any).reporting_levels ?? {}) as Record<string, string[]>;
  const locs = await prisma.location.findMany({ where: { active: true }, select: { id: true, level: { select: { code: true } } } });
  const levelLocs = (name: string) => locs.filter((l) => l.level && (levels[name] ?? []).includes(l.level.code)).map((l) => l.id);

  const errors: Flash[] = [];
  const changes: { id: number; code: string; data: Record<string, unknown>; locations: number[] | null; before: Record<string, unknown> }[] = [];
  for (const id of ids) {
    const k = byId.get(id)!;
    const p = `k_${id}_`;
    const data: Record<string, unknown> = {
      name: s(p + "name"), owner: s(p + "owner") || null,
      genderSplit: fd.has(p + "genderSplit"), active: fd.has(p + "active"),
      sort: Number.isFinite(Number(fd.get(p + "sort"))) && s(p + "sort") !== "" ? Math.trunc(Number(fd.get(p + "sort"))) : 0,
    };
    for (const f of REFS) data[f] = n(p + f);
    if (!data.name) { errors.push(["danger", `${k.code}: ${t("adm.required", { field: t("f.kpi_name") })}`]); continue; }
    const diff: Record<string, unknown> = {}, before: Record<string, unknown> = {};
    for (const [f, v] of Object.entries(data)) if ((k as any)[f] !== v) { diff[f] = v; before[f] = (k as any)[f]; }
    // Aanaalee gabaasan: "" = akkuma jiruun; maqaa sadarkaa = aanaalee sadarkaa sanaa hunda
    const lv = s(p + "level");
    let newLocs: number[] | null = null;
    if (lv && levels[lv]) {
      const want = levelLocs(lv).sort((a, b) => a - b);
      const had = k.locations.map((l) => l.locationId).sort((a, b) => a - b);
      if (!want.length) errors.push(["danger", `${k.code}: ${t("kpi.need_location")}`]);
      else if (want.join(",") !== had.join(",")) { newLocs = want; before.locations = had; }
    }
    if (Object.keys(diff).length || newLocs) changes.push({ id, code: k.code, data: diff, locations: newLocs, before });
  }
  // maqaan KPI damee tokko keessatti irra hin deebi'u
  const finalName = new Map(kpis.map((k) => [k.id, k.name]));
  for (const c of changes) if (typeof c.data.name === "string") finalName.set(c.id, c.data.name);
  const seen = new Map<string, string>();
  for (const k of kpis) {
    const key = finalName.get(k.id)!.toLowerCase();
    if (seen.has(key)) errors.push(["danger", t("kpi.exists", { name: finalName.get(k.id) }) + ` (${seen.get(key)}, ${k.code})`]);
    else seen.set(key, k.code);
  }
  if (errors.length) redirect(withFlash(self, errors));
  if (!changes.length) redirect(withFlash(self, [["info", t("kbulk.no_changes")]]));

  const info: Flash[] = [];
  // aanaaleen daataa qaban yoo haqaman: daataan hin badu garuu hin mul'atu (akkuma gulaalaa KPI tokkoo)
  let hidden = 0;
  for (const c of changes) {
    if (!c.locations) continue;
    const dropped = (c.before.locations as number[]).filter((l) => !c.locations!.includes(l));
    if (dropped.length) hidden += (await Promise.all([prisma.plan.count({ where: { kpiId: c.id, locationId: { in: dropped } } }), prisma.entry.count({ where: { kpiId: c.id, locationId: { in: dropped } } })])).reduce((a, b) => a + b, 0);
  }
  if (hidden) info.push(["warning", t("kpi.locations_hidden", { n: hidden })]);
  try {
    await prisma.$transaction(changes.flatMap((c) => [
      ...(Object.keys(c.data).length ? [prisma.kpi.update({ where: { id: c.id }, data: c.data as any })] : []),
      ...(c.locations ? [
        prisma.kpiLocation.deleteMany({ where: { kpiId: c.id } }),
        prisma.kpiLocation.createMany({ data: c.locations.map((locationId) => ({ kpiId: c.id, locationId })) }),
      ] : []),
    ]));
  } catch (e) {
    redirect(withFlash(self, [["danger", t("adm.bad_value", { field: String((e as Error).message).slice(0, 120) })]]));
  }
  for (const c of changes) await audit("update", u.id, "kpi", c.id, { bulk: sector!.name, ...c.data, ...(c.locations ? { locations: c.locations } : {}), before: c.before });
  redirect(withFlash(self, [["success", t("kbulk.saved", { n: changes.length, list: changes.map((c) => c.code).join(", ") })], ...info]));
}

/** KPI hedduu al tokkoon haquu (bulchaa sirnaa qofa). Seerri akkuma "Haqi" Karoora Waggaa irratti:
 *  galtee raawwii (ji'aa/torbanii) hin qabne → KPI, karoora isaa fi aanaalee isaa ni haqamu;
 *  galtee raawwii qabu → hin haqamu (seenaa eeguuf), garuu hojii irraa ni dhaabbata. */
export async function deleteKpisAction(fd: FormData) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const back = String(fd.get("back") ?? "");
  const to = back.startsWith("/kpi") ? back : "/kpi";
  const ids = [...new Set(fd.getAll("ids").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  if (!ids.length) redirect(withFlash(to, [["info", t("kdel.none")]]));
  const kpis = await prisma.kpi.findMany({ where: { id: { in: ids } }, select: { id: true, code: true, name: true, active: true, _count: { select: { entries: true, weeks: true, plans: true } } } });
  const removed: string[] = [], stopped: string[] = [], failed: string[] = [];
  for (const k of kpis) {
    const data = k._count.entries + k._count.weeks;
    if (data) {
      // Galteen raawwii (ji'aa yookaan torbanii) jira: KPI hin haqamu, hojii irraa ni dhaabbata
      if (k.active) {
        await prisma.kpi.update({ where: { id: k.id }, data: { active: false } });
        await audit("kpi_deactivate", u.id, "kpi", k.id, { code: k.code, entries: data, bulk: true });
      }
      stopped.push(k.code);
      continue;
    }
    try {
      await prisma.$transaction([
        prisma.plan.deleteMany({ where: { kpiId: k.id } }),
        prisma.kpiLocation.deleteMany({ where: { kpiId: k.id } }),
        prisma.kpi.delete({ where: { id: k.id } }),
      ]);
    } catch {
      failed.push(k.code);
      continue;
    }
    await audit("delete", u.id, "kpi", k.id, { code: k.code, name: k.name, plans: k._count.plans, bulk: true });
    removed.push(k.code);
  }
  const list = (a: string[]) => (a.length > 25 ? a.slice(0, 25).join(", ") + ` … (+${a.length - 25})` : a.join(", "));
  const msgs: Flash[] = [];
  if (removed.length) msgs.push(["success", t("kdel.removed", { n: removed.length, list: list(removed) })]);
  if (stopped.length) msgs.push(["warning", t("kdel.stopped", { n: stopped.length, list: list(stopped) })]);
  if (failed.length) msgs.push(["danger", t("kdel.failed", { n: failed.length, list: list(failed) })]);
  if (!msgs.length) msgs.push(["info", t("kdel.none")]);
  redirect(withFlash(to, msgs));
}
