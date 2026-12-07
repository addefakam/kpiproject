// Gaaffii AI: daangaa fayyadamaa, bara/yeroo, damee/aanaa fi KPI maqaa irraa barbaaduu.
// Meeshaaleen (tools) hundi asii fayyadamu; daangaan (scope) server irratti yeroo hunda hojiirra oola.
import prisma from "@/lib/prisma";
import { can, scope, type CurrentUser } from "@/lib/auth";
import { currentPeriodNo, periodDue, periodLabel, type FY, type PT } from "@/lib/period";
import { getBands, type Band } from "@/lib/calc";
import { sectorsFor, locationsFor, type Opt } from "@/lib/view";
import { setting } from "@/lib/settings";

export type Loc = Opt & { code: string; aliases: string | null };
export type Sec = Opt & { code: string; aliases: string | null };

export type AiCtx = {
  u: CurrentUser;
  fys: FY[]; pts: PT[]; fy: FY | null; pt: PT | null; pno: number;
  /** filannoo ilaaluu (forView) */
  sectors: Sec[]; locations: Loc[];
  /** filannoo galchuu (galtee/karoora) */
  wSectors: Opt[]; wLocations: Opt[];
  bands: Band[]; defaultStatus: string; today: Date;
};

export async function loadCtx(u: CurrentUser): Promise<AiCtx> {
  const fys = await prisma.fiscalYear.findMany({ orderBy: { label: "desc" } });
  const pts = (await prisma.periodType.findMany({
    where: { active: true }, orderBy: [{ sort: "asc" }, { id: "asc" }], include: { names: { select: { number: true, name: true } } },
  })) as PT[];
  const fy = fys.find((f) => f.isCurrent) ?? fys[0] ?? null;
  // durtii: gosa yeroo giddugaleessaa (akka fuula gabaasaa)
  const pt = pts.length ? [...pts].sort((a, b) => a.periodsPerYear - b.periodsPerYear)[Math.floor(pts.length / 2)] : null;
  const pno = fy && pt ? currentPeriodNo(fy, pt) : 1;
  const [sv, lv, ws, wl, bands, defaultStatus] = await Promise.all([
    sectorsFor(u, true), locationsFor(u, true), sectorsFor(u, false), locationsFor(u, false), getBands(), setting("report_default_status", "all"),
  ]);
  const [secRows, locRows] = await Promise.all([
    prisma.sector.findMany({ where: { id: { in: sv.map((s) => s.id) } }, select: { id: true, code: true, aliases: true } }),
    prisma.location.findMany({ where: { id: { in: lv.map((l) => l.id) } }, select: { id: true, code: true, aliases: true } }),
  ]);
  const sm = new Map(secRows.map((s) => [s.id, s])), lm = new Map(locRows.map((l) => [l.id, l]));
  return {
    u, fys, pts, fy, pt, pno,
    sectors: sv.map((s) => ({ ...s, code: sm.get(s.id)?.code ?? "", aliases: sm.get(s.id)?.aliases ?? null })),
    locations: lv.map((l) => ({ ...l, code: lm.get(l.id)?.code ?? "", aliases: lm.get(l.id)?.aliases ?? null })),
    wSectors: ws, wLocations: wl, bands, defaultStatus, today: new Date(),
  };
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ሀ-፿]+/g, "");

/** Maqaa/koodii/alias irraa barbaadi: walsimsiisa guutuu dura, achiis keessatti argamuu (tokko qofa yoo ta'e) */
function find<T extends Opt & { code: string; aliases: string | null }>(list: T[], q: string | null | undefined): T | null | "ambiguous" {
  if (!q || !String(q).trim()) return null;
  const n = norm(String(q));
  const keys = (x: T) => [x.name, x.code, ...(x.aliases ?? "").split(";")].map((s) => norm(s ?? "")).filter(Boolean);
  const exact = list.filter((x) => keys(x).includes(n) || String(x.id) === String(q).trim());
  if (exact.length === 1) return exact[0];
  const part = list.filter((x) => keys(x).some((k) => k.includes(n) || (k.length > 3 && n.includes(k))));
  if (part.length === 1) return part[0];
  return part.length > 1 || exact.length > 1 ? "ambiguous" : null;
}

export class ToolError extends Error {}

export function resolveSector(c: AiCtx, q: unknown): number | null {
  if (q === undefined || q === null || q === "") return null;
  const s = find(c.sectors, String(q));
  if (s === "ambiguous") throw new ToolError(`Sector "${q}" matches more than one Damee. Options: ${c.sectors.map((x) => x.name).join("; ")}`);
  if (!s) throw new ToolError(`Sector "${q}" not found in this user's scope. Options: ${c.sectors.map((x) => x.name).join("; ")}`);
  return s.id;
}

export function resolveLocation(c: AiCtx, q: unknown): number | null {
  if (q === undefined || q === null || q === "") return null;
  const l = find(c.locations, String(q));
  if (l === "ambiguous") throw new ToolError(`Location "${q}" matches more than one Aanaa/office. Options: ${c.locations.map((x) => x.name).join("; ")}`);
  if (!l) throw new ToolError(`Location "${q}" not found in this user's scope. Options: ${c.locations.map((x) => x.name).join("; ")}`);
  return l.id;
}

export function resolvePeriod(c: AiCtx, a: { fiscal_year?: unknown; period_type?: unknown; period_no?: unknown }): { fy: FY; pt: PT; pno: number } {
  let fy = c.fy;
  if (a.fiscal_year !== undefined && a.fiscal_year !== null && a.fiscal_year !== "") {
    fy = c.fys.find((f) => f.label === String(a.fiscal_year).trim() || String(f.id) === String(a.fiscal_year)) ?? null;
    if (!fy) throw new ToolError(`Fiscal year "${a.fiscal_year}" not found. Options: ${c.fys.map((f) => f.label).join(", ")}`);
  }
  let pt = c.pt;
  if (a.period_type !== undefined && a.period_type !== null && a.period_type !== "") {
    const n = norm(String(a.period_type));
    pt = c.pts.find((p) => norm(p.name) === n || String(p.id) === String(a.period_type)) ?? c.pts.find((p) => norm(p.name).startsWith(n) || n.startsWith(norm(p.name))) ?? null;
    if (!pt) throw new ToolError(`Period type "${a.period_type}" not found. Options: ${c.pts.map((p) => p.name).join(", ")}`);
  }
  if (!fy || !pt) throw new ToolError("No fiscal year or period type is configured in the system.");
  let pno = a.period_no === undefined || a.period_no === null || a.period_no === "" ? null : Number(a.period_no);
  if (pno === null) pno = currentPeriodNo(fy, pt);
  if (!Number.isInteger(pno) || pno < 1 || pno > pt.periodsPerYear) throw new ToolError(`period_no must be 1..${pt.periodsPerYear} for ${pt.name}.`);
  return { fy, pt, pno };
}

export const periodInfo = (fy: FY, pt: PT, pno: number) => {
  const due = periodDue(fy, pt, pno);
  return { fiscal_year: fy.label, period: periodLabel(pt, pno), period_type: pt.name, period_no: pno, due_date: due ? due.toISOString().slice(0, 10) : null };
};

/** KPI koodii irraa, daangaa fayyadamaa keessatti (forView: ilaaluu) */
export async function findKpis(c: AiCtx, codes: unknown, forView = true) {
  const list = (Array.isArray(codes) ? codes : codes ? [codes] : []).map((x) => String(x).trim()).filter(Boolean).slice(0, 60);
  if (!list.length) return [];
  const [sc, , kw] = scope(c.u, forView);
  const ks = await prisma.kpi.findMany({
    where: { active: true, OR: list.map((code) => ({ code: { equals: code, mode: "insensitive" as const } })), ...(sc ? { sectorId: sc } : {}), ...(kw ? { AND: [kw] } : {}) },
    include: { sector: true, unit: true, locations: { select: { locationId: true } } },
  });
  const missing = list.filter((code) => !ks.some((k) => k.code.toLowerCase() === code.toLowerCase()));
  if (missing.length) throw new ToolError(`KPI code(s) not found in this user's scope: ${missing.join(", ")}. Use list_kpis to search by name.`);
  return ks;
}

export const pct = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 1000) / 10);
export const num = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);

export function roleText(c: AiCtx) {
  const u = c.u;
  const perms = (["canAdmin", "canEnter", "canApprove", "canImport", "canViewAll"] as const).filter((p) => can(u, p));
  return { perms, admin: u.role.canAdmin };
}
