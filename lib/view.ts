// Filannoo fuulota gabaasaa (bara, yeroo, haala, damee, aanaa) fi daangaa fayyadamaa.
import prisma from "./prisma";
import { scope, type CurrentUser, type KpiScope } from "./auth";
import { selection, int, one, periodLabel, type SP, type Selection } from "./period";
import { compute, statusesFor, type ComputeOpts } from "./calc";
import { setting } from "./settings";
import type { TFn } from "./i18n";

export type Opt = { id: number; name: string };

export async function sectorsFor(u: CurrentUser, forView: boolean): Promise<Opt[]> {
  const [s, , kw] = scope(u, forView);
  // Itti gaafatamaan: damee KPI isaa qabu qofa
  const own = kw ? { OR: [{ owner: u.owner }, { kpis: { some: kw } }] } : {};
  return prisma.sector.findMany({ where: { ...(s ? { id: s } : { active: true }), ...own }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true } });
}
export async function locationsFor(u: CurrentUser, forView: boolean): Promise<Opt[]> {
  const [, l] = scope(u, forView);
  return prisma.location.findMany({ where: l ? { id: l } : { active: true }, orderBy: [{ sort: "asc" }, { name: "asc" }], select: { id: true, name: true } });
}

export type Filters = Selection & {
  status: string; statusOpts: [string, string][]; sectors: Opt[]; locations: Opt[];
  sectorId: number | null; locationId: number | null; scopeSector: number | null; scopeLocation: number | null; scopeKpi: KpiScope;
};

export async function filters(sp: SP, u: CurrentUser, t: TFn): Promise<Filters> {
  const sel = await selection(sp);
  const [sc, sl, kw] = scope(u, true);
  return {
    ...sel,
    status: one(sp, "status") || (await setting("report_default_status", "all")),
    statusOpts: [["all", t("rep.status_all")], ["submitted", t("rep.status_submitted")], ["approved", t("rep.status_approved")]],
    sectors: await sectorsFor(u, true), locations: await locationsFor(u, true),
    sectorId: int(sp, "sector"), locationId: int(sp, "location"), scopeSector: sc, scopeLocation: sl, scopeKpi: kw,
  };
}

export async function subtitle(sel: Filters, t: TFn, extra = "") {
  const parts = [await setting("org_name", ""), t("rep.fy") + " " + (sel.fy?.label ?? ""), periodLabel(sel.pt, sel.pno) + " (" + t("rep.to_date") + ")"];
  if (extra) parts.push(extra);
  const st = sel.statusOpts.find(([v]) => v === sel.status)?.[1];
  if (st) parts.push(st);
  return parts.filter(Boolean).join(" | ");
}

export function computeF(sel: Filters, o: ComputeOpts = {}, pno?: number) {
  if (!sel.fy || !sel.pt) return Promise.resolve([]);
  return compute(sel.fy, sel.pt, pno ?? sel.pno, { statuses: statusesFor(sel.status), scopeSector: sel.scopeSector, scopeLocation: sel.scopeLocation, scopeKpi: sel.scopeKpi, ...o });
}

/** URL query string (gatii duwwaa hin galchu) */
export function qs(p: Record<string, string | number | null | undefined | boolean | (string | number)[]>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(v)) { for (const x of v) u.append(k, String(x)); continue; }
    if (v !== null && v !== undefined && v !== "" && v !== false) u.set(k, String(v));
  }
  const s = u.toString();
  return s ? "?" + s : "";
}
