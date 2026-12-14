// Moottora herregaa: karoora hanga, %, sadarkaa, haala (band), ida'ama fi mirkaneessa C3–C8.
// Daangaaleen, gosti yeroo, akkaataan karoora fi mirkaneessi kuusdeeta irraa dubbifamu.
import prisma from "./prisma";
import type { FY, PT } from "./period";
import { getSettings } from "./settings";
import type { KpiScope } from "./auth";
import { score } from "./score";
import { weekMode } from "./weekcalc";
import { incEnabled } from "./monthly";

export { score };

export type Band = { id: number; name: string; minPct: number; color: string };
export type Rule = { id: number; code: string; kind: string; name: string; advice: string | null; param: number | null; active: boolean; sort: number };

export type Row = {
  kpiId: number; code: string; kpiName: string; genderSplit: boolean; ksort: number;
  sectorId: number; sectorName: string; ssort: number; unit: string | null;
  higherIsBetter: boolean; planKind: string; aggKind: string;
  locationId: number; locationName: string; lsort: number;
  entryId: number | null; status: string | null; returnReason: string | null; version: number;
  /** true = Raawwiin torbanoota irraa herregame; false = gatii ji'aa kallattiin galfame */
  weekly: boolean;
  planOverride: number | null; actual: number | null; male: number | null; female: number | null; comment: string | null;
  prevActual: number | null; annualPlan: number | null; reported: boolean;
  /** Ka'umsa (KPI Gadi qofaaf): waggaa fi hanga ammaa */
  baseline: number | null; baseTd: number | null;
  planTd: number | null; pctTd: number | null; pctAnnual: number | null; band: Band | null; flags: string[]; rank: number | null;
  /** true = Raawwii ji'a kanaa qofa galfama; Raawwii Hanga Ammaa = hanga ji'a darbee + ji'a kana (KPI baay'inaa) */
  inc: boolean;
  /** Raawwii hanga ji'a darbee (ji'a pno dura kan dhumaa Raawwii qabu; walitti ida'ame) */
  prevMale: number | null; prevFemale: number | null;
  /** Raawwii ji'a kanaa qofa (inc: Hanga Ammaa − hanga ji'a darbee; kan biraa: gatii ji'a kanaa) */
  monthActual: number | null; monthMale: number | null; monthFemale: number | null;
  /** % Karoora Waggaa eegamu: hanga yeroo kanaatti karoora waggaa keessaa hammam raawwatamuu qaba (Karoora Hanga ÷ Karoora Waggaa) */
  expectedPct: number | null;
};
export type Total = { annualPlan: number | null; planTd: number | null; baseline: number | null; baseTd: number | null; actual: number | null; male: number | null; female: number | null; pctTd: number | null; pctAnnual: number | null; band: Band | null; reported: number; expected: number; monthActual: number | null; expectedPct: number | null };

/** % Karoora Waggaa eegamu hanga yeroo kanaatti: Karoora Hanga Ammaa ÷ Karoora Waggaa (KPI Gadi: 100% hin caalu) */
export function expectedOf(planTd: number | null, annualPlan: number | null, hib: boolean) {
  if (planTd === null || annualPlan === null) return null;
  if (!hib) return 1;
  return annualPlan ? planTd / annualPlan : null;
}
const sub = (a: number | null, b: number | null) => (a === null ? null : Math.round((a - (b ?? 0)) * 1e9) / 1e9);
export type Group = { kpiId: number; code: string; kpiName: string; unit: string | null; sectorId: number; sectorName: string; genderSplit: boolean; aggKind: string; higherIsBetter: boolean; rows: Row[]; total: Total | null };

export function planToDate(annual: number | null, kind: string, pno: number, n: number, override: number | null) {
  if (override !== null) return override;
  if (annual === null) return null;
  if (kind === "annual") return annual;
  return n ? (annual * pno) / n : null;
}

export function aggregate(vals: (number | null)[], kind: string) {
  const v = vals.filter((x): x is number => x !== null);
  if (!v.length) return null;
  if (kind === "avg") return v.reduce((a, b) => a + b, 0) / v.length;
  if (kind === "max") return Math.max(...v);
  if (kind === "min") return Math.min(...v);
  return v.reduce((a, b) => a + b, 0);
}

export async function getBands(): Promise<Band[]> {
  return prisma.ratingBand.findMany({ orderBy: { minPct: "desc" } });
}
export function bandFor(bands: Band[], s: number | null) {
  if (s === null) return null;
  return bands.find((b) => s >= b.minPct) ?? bands[bands.length - 1] ?? null;
}
export async function activeRules(): Promise<Rule[]> {
  return prisma.checkRule.findMany({ where: { active: true }, orderBy: [{ sort: "asc" }, { code: "asc" }] });
}

export function rowFlags(r: Row, rules: Rule[], tol: number) {
  const out: string[] = [];
  if (!r.reported) return out;
  for (const rule of rules) {
    let hit = false;
    switch (rule.kind) {
      // KPI Gadi: karoorri 0 (fkn. balaa 0) karoora sirrii dha
      case "plan_missing": hit = r.higherIsBetter === false ? r.annualPlan === null : !r.annualPlan; break;
      case "actual_missing": hit = r.actual === null; break;
      // KPI Gadi: Raawwiin karoora caaluun idilee dha; Ka'umsa (yoo jiraate) caaluu qofatu shakkisiisa
      case "over_plan": {
        const ref = r.higherIsBetter === false ? r.baseline : r.annualPlan;
        hit = !!ref && r.actual !== null && r.actual > ref * (rule.param ?? 1); break;
      }
      case "gender_mismatch":
        if (r.genderSplit && r.actual !== null)
          hit = r.male === null || r.female === null || Math.abs(r.male + r.female - r.actual) > tol;
        break;
      // KPI Gadi: jijjiiramni hamaan dabaluu dha
      case "decreased": hit = r.prevActual !== null && r.actual !== null && (r.higherIsBetter === false ? r.actual > r.prevActual : r.actual < r.prevActual); break;
    }
    if (hit) out.push(rule.code);
  }
  return out;
}

export type ComputeOpts = {
  sectorId?: number | null; locationId?: number | null; kpiId?: number | null;
  statuses?: string[] | null; scopeSector?: number | null; scopeLocation?: number | null;
  /** KPI itti gaafatamaa (scope()[2]) */
  scopeKpi?: KpiScope;
};

/** Sarara (KPI × aanaa) yeroo filatameef hunda herrega */
export async function compute(fy: FY, pt: PT, pno: number, o: ComputeOpts = {}): Promise<Group[]> {
  const sector = o.sectorId ?? o.scopeSector ?? null;
  if (o.sectorId && o.scopeSector && o.sectorId !== o.scopeSector) return [];
  const loc = o.locationId ?? o.scopeLocation ?? null;
  if (o.locationId && o.scopeLocation && o.locationId !== o.scopeLocation) return [];
  const [kpis, entries, prev, plans, bands, rules, settings] = await Promise.all([
    prisma.kpi.findMany({
      where: { active: true, sector: { active: true }, ...(sector ? { sectorId: sector } : {}), ...(o.kpiId ? { id: o.kpiId } : {}), ...(o.scopeKpi ? { AND: [o.scopeKpi] } : {}) },
      include: {
        sector: true, unit: true, direction: true, planMethod: true, aggregation: true,
        locations: { where: { location: { active: true }, ...(loc ? { locationId: loc } : {}) }, include: { location: true } },
      },
    }),
    prisma.entry.findMany({ where: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, ...(loc ? { locationId: loc } : {}) } }),
    // Raawwii hanga ji'a darbee: ji'a pno dura kan dhumaa Raawwii qabu (ji'i gidduu duwwaa yoo jiraate isa dura jiru)
    prisma.entry.findMany({ where: { fyId: fy.id, periodTypeId: pt.id, periodNo: { lt: pno }, actual: { not: null }, ...(loc ? { locationId: loc } : {}) }, orderBy: { periodNo: "desc" }, select: { kpiId: true, locationId: true, actual: true, male: true, female: true } }),
    prisma.plan.findMany({ where: { fyId: fy.id, ...(loc ? { locationId: loc } : {}) } }),
    getBands(), activeRules(), getSettings(),
  ]);
  const incOn = incEnabled(settings);
  const tol = Number(settings["gender_tolerance"] ?? "0.5") || 0.5;
  const k = (a: number, b: number) => a + ":" + b;
  const eMap = new Map(entries.map((e) => [k(e.kpiId, e.locationId), e]));
  const pMap = new Map<string, { actual: number | null; male: number | null; female: number | null }>();
  for (const e of prev) if (!pMap.has(k(e.kpiId, e.locationId))) pMap.set(k(e.kpiId, e.locationId), e);
  const plMap = new Map(plans.map((p) => [k(p.kpiId, p.locationId), p.annualPlan]));
  const blMap = new Map(plans.map((p) => [k(p.kpiId, p.locationId), p.baseline]));
  kpis.sort((a, b) => a.sector.sort - b.sector.sort || a.sector.name.localeCompare(b.sector.name) || a.sort - b.sort || a.code.localeCompare(b.code));
  const groups: Group[] = [];
  for (const kp of kpis) {
    const locs = kp.locations.map((x) => x.location).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
    if (!locs.length) continue;
    const hib = kp.direction ? kp.direction.higherIsBetter : true;
    const g: Group = {
      kpiId: kp.id, code: kp.code, kpiName: kp.name, unit: kp.unit?.name ?? null, sectorId: kp.sectorId, sectorName: kp.sector.name,
      genderSplit: kp.genderSplit, aggKind: kp.aggregation?.kind ?? "sum", higherIsBetter: hib, rows: [], total: null,
    };
    for (const l of locs) {
      const e = eMap.get(k(kp.id, l.id));
      const reported = !!e && (!o.statuses || o.statuses.includes(e.status));
      const r: Row = {
        kpiId: kp.id, code: kp.code, kpiName: kp.name, genderSplit: kp.genderSplit, ksort: kp.sort,
        sectorId: kp.sectorId, sectorName: kp.sector.name, ssort: kp.sector.sort, unit: kp.unit?.name ?? null,
        higherIsBetter: hib, planKind: kp.planMethod?.kind ?? "prorata", aggKind: g.aggKind,
        locationId: l.id, locationName: l.name, lsort: l.sort,
        entryId: e?.id ?? null, status: e?.status ?? null, returnReason: e?.returnReason ?? null, version: e?.version ?? 0, weekly: e?.weekly ?? false,
        planOverride: reported ? e!.planOverride : null, actual: reported ? e!.actual : null,
        male: reported ? e!.male : null, female: reported ? e!.female : null, comment: reported ? e!.comment : null,
        prevActual: pMap.get(k(kp.id, l.id))?.actual ?? null,
        prevMale: pMap.get(k(kp.id, l.id))?.male ?? null, prevFemale: pMap.get(k(kp.id, l.id))?.female ?? null,
        inc: incOn && weekMode({ unit: kp.unit?.name ?? null, higherIsBetter: hib, aggKind: g.aggKind }) === "sum",
        monthActual: null, monthMale: null, monthFemale: null, expectedPct: null,
        annualPlan: plMap.get(k(kp.id, l.id)) ?? null, reported,
        baseline: hib ? null : blMap.get(k(kp.id, l.id)) ?? null, baseTd: null,
        planTd: null, pctTd: null, pctAnnual: null, band: null, flags: [], rank: null,
      };
      r.planTd = planToDate(r.annualPlan, r.planKind, pno, pt.periodsPerYear, r.planOverride);
      // ka'umsi akkaataa karoora wajjin tokko (walqixa yookaan waggaa) hanga ammaatti qoodama
      r.baseTd = planToDate(r.baseline, r.planKind, pno, pt.periodsPerYear, null);
      r.pctTd = score(r.actual, r.planTd, hib, r.baseTd);
      r.pctAnnual = score(r.actual, r.annualPlan, hib, r.baseline);
      r.band = bandFor(bands, r.pctTd);
      r.expectedPct = expectedOf(r.planTd, r.annualPlan, hib);
      if (r.inc) { r.monthActual = sub(r.actual, r.prevActual); r.monthMale = sub(r.male, r.prevMale); r.monthFemale = sub(r.female, r.prevFemale); }
      else { r.monthActual = r.actual; r.monthMale = r.male; r.monthFemale = r.female; }
      r.flags = rowFlags(r, rules, tol);
      g.rows.push(r);
    }
    // sadarkaa
    const scored = g.rows.filter((r) => r.pctTd !== null).sort((a, b) => b.pctTd! - a.pctTd!);
    let prevS: number | null = null, rank = 0;
    scored.forEach((r, i) => { if (r.pctTd !== prevS) { rank = i + 1; prevS = r.pctTd; } r.rank = rank; });
    if (g.rows.length > 1) {
      const rep = g.rows.filter((r) => r.reported);
      const agg = (f: keyof Row) => aggregate(rep.map((r) => r[f] as number | null), g.aggKind);
      const t: Total = { annualPlan: agg("annualPlan"), planTd: agg("planTd"), baseline: agg("baseline"), baseTd: agg("baseTd"), actual: agg("actual"), male: agg("male"), female: agg("female"), pctTd: null, pctAnnual: null, band: null, reported: rep.length, expected: g.rows.length, monthActual: agg("monthActual"), expectedPct: null };
      t.expectedPct = expectedOf(t.planTd, t.annualPlan, hib);
      t.pctTd = score(t.actual, t.planTd, hib, t.baseTd);
      t.pctAnnual = score(t.actual, t.annualPlan, hib, t.baseline);
      t.band = bandFor(bands, t.pctTd);
      g.total = t;
    }
    groups.push(g);
  }
  return groups;
}

/** Ida'ama KPI: Aanaa / Waajjira tokko qofa (fkn. KM Dhibaayyuu) yoo ta'e sarara sana irraa uumama. */
export function groupTotal(g: Group): Total | null {
  if (g.total) return g.total;
  if (g.rows.length !== 1) return null;
  const r = g.rows[0];
  return { annualPlan: r.annualPlan, planTd: r.planTd, baseline: r.baseline, baseTd: r.baseTd, actual: r.actual, male: r.male, female: r.female, pctTd: r.pctTd, pctAnnual: r.pctAnnual, band: r.band, reported: r.reported ? 1 : 0, expected: 1, monthActual: r.monthActual, expectedPct: r.expectedPct };
}

export const allRows = (gs: Group[]) => gs.flatMap((g) => g.rows);

export type Summary = { id: number; name: string; sort: number; kpiCount: number; expected: number; reported: number; missing: number; flagged: number; avgTd: number | null; avgAnnual: number | null; band: Band | null; completeness: number | null; bands: Record<number, number>;
  /** Giddugaleessa % Eegamu (sarara gabaafaman; % Karoora Waggaa wajjin wal bira qabuuf) */
  avgExpected?: number | null };

export function summarize(rows: Row[], bands: Band[], key: (r: Row) => [number, string, number]): Summary[] {
  const m = new Map<number, Summary & { kp: Set<number>; td: number[]; an: number[]; ex: number[] }>();
  for (const r of rows) {
    const [id, name, sort] = key(r);
    let s = m.get(id);
    if (!s) { s = { id, name, sort, kpiCount: 0, expected: 0, reported: 0, missing: 0, flagged: 0, avgTd: null, avgAnnual: null, band: null, completeness: null, bands: {}, kp: new Set(), td: [], an: [], ex: [] }; m.set(id, s); }
    s.kp.add(r.kpiId); s.expected++;
    if (r.reported) {
      s.reported++;
      if (r.pctTd !== null) s.td.push(r.pctTd);
      if (r.pctAnnual !== null) { s.an.push(r.pctAnnual); if (r.expectedPct !== null) s.ex.push(r.expectedPct); }
      if (r.band) s.bands[r.band.id] = (s.bands[r.band.id] ?? 0) + 1;
      if (r.flags.length) s.flagged++;
    } else s.missing++;
  }
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return [...m.values()].map(({ kp, td, an, ex, ...s }) => {
    s.kpiCount = kp.size; s.avgTd = avg(td); s.avgAnnual = avg(an); s.avgExpected = avg(ex); s.band = bandFor(bands, s.avgTd);
    s.completeness = s.expected ? s.reported / s.expected : null;
    return s;
  }).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
}

/** Dameelee/Aanaalee hunda (`all`, tartiiba isaaniitiin) gabatee keessatti agarsiisuu: kanneen sarara hin qabne
 *  (KPI hojii irra jiru ykn Aanaa ramadame hin qabne) sarara duwwaa (0 / 0) ta'anii dabalamu. */
export function withAll(data: Summary[], all: { id: number; name: string }[]): Summary[] {
  const have = new Map(data.map((s) => [s.id, s]));
  const out = all.map((x, i) => have.get(x.id) ?? {
    id: x.id, name: x.name, sort: i, kpiCount: 0, expected: 0, reported: 0, missing: 0, flagged: 0,
    avgTd: null, avgAnnual: null, band: null, completeness: null, bands: {},
  });
  const ids = new Set(all.map((x) => x.id));
  return [...out, ...data.filter((s) => !ids.has(s.id))];
}

export function statusesFor(filter: string): string[] | null {
  if (filter === "approved") return ["approved"];
  if (filter === "submitted") return ["submitted", "approved"];
  return null;
}
