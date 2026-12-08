// Gaaffii AI: meeshaalee (tools) Claude waamu. Kan dubbisuu qofa daataa deebisu; kan "propose_*" ajaja ni qopheessa
// garuu HIN raawwatu: fayyadamaan kaardii mirkaneessaa irratti "Mirkaneessi" yoo tuqe qofa raawwatama (lib/ai/actions.ts).
import type Anthropic from "@anthropic-ai/sdk";
import prisma from "@/lib/prisma";
import { can, kpiInScope, scope } from "@/lib/auth";
import { allRows, compute, groupTotal, statusesFor, summarize, type Group, type Row } from "@/lib/calc";
import { editable, planEditable } from "@/lib/workflow";
import { loadLocks, entryLock, planLock } from "@/lib/locks";
import { periodDue, periodLabel } from "@/lib/period";
import { kpiList } from "@/lib/kpis";
import {
  type AiCtx, ToolError, findKpis, num, pct, periodInfo, resolveLocation, resolvePeriod, resolveSector,
} from "./data";

type Tool = Anthropic.Beta.BetaTool;
type Input = Record<string, unknown>;

const S = (description: string) => ({ type: "string", description });
const N = (description: string) => ({ type: "number", description });
const I = (description: string) => ({ type: "integer", description });
const PERIOD = {
  fiscal_year: S("Fiscal year label (Bara baajataa), e.g. \"2018\". Omit for the current year."),
  period_type: S("Period type name (Gosa yeroo), e.g. Ji'a, Kurmaana, Torban. Omit for the default."),
  period_no: I("Period number within the year (1-based). Omit for the current period."),
};
const FILTERS = {
  ...PERIOD,
  sector: S("Damee (sector) name or code. Omit for all sectors in scope."),
  location: S("Aanaa / office name or code. Omit for all locations in scope."),
  status_filter: { type: "string", enum: ["all", "submitted", "approved"], description: "Which entries count as reported. Omit for the system default." },
};

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[] = []): Tool => ({
  name, description, eager_input_streaming: true,
  input_schema: { type: "object", properties, required, additionalProperties: false },
});

export const TOOLS: Tool[] = [
  tool("list_kpis", "Search KPI definitions (code, name, unit, sector, direction, plan method, aggregation, formula, data source, reporting locations). Use to find a KPI code from a name.", {
    search: S("Words from the KPI name or code."), sector: S("Damee name or code."),
  }),
  tool("kpi_summary", "KPI totals for a period: Karoora Waggaa, Karoora Hanga (plan to date), Raawwii (actual), % Karoora Hanga, % Karoora Waggaa, status band, reported/expected. Totals already follow the system rule (sum/avg/max/min, or the single reporting office such as KM Dhibaayyuu).", {
    ...FILTERS, kpi_codes: { type: "array", items: { type: "string" }, description: "Limit to these KPI codes." },
  }),
  tool("kpi_detail", "One KPI broken down by Aanaa/office for a period: plan, actual, %, band, rank, entry status, data-quality flags and comments.", {
    kpi_code: S("KPI code."), ...PERIOD, status_filter: FILTERS.status_filter,
  }, ["kpi_code"]),
  tool("performance_by", "Average performance per Aanaa/office or per Damee for a period: average % Karoora Hanga and % Karoora Waggaa, band, reporting completeness, flagged rows.", {
    group_by: { type: "string", enum: ["location", "sector"] }, ...FILTERS,
  }, ["group_by"]),
  tool("rank_kpis", "Lowest (or highest) performing KPIs by % Karoora Hanga for a period, either KPI totals or individual Aanaa rows.", {
    ...FILTERS, order: { type: "string", enum: ["lowest", "highest"] }, level: { type: "string", enum: ["total", "location"] }, limit: I("How many (default 10, max 40)."),
  }),
  tool("report_status", "Reporting workflow status for a period: counts of not reported / draft (Wixinee) / submitted (Ergame, waiting approval) / approved / returned, by Aanaa and Damee, the due date and whether it is late, and a list of rows in the requested state.", {
    ...FILTERS, state: { type: "string", enum: ["missing", "draft", "submitted", "returned", "approved"], description: "Which rows to list (default: missing)." },
  }),
  tool("compare_periods", "Compare KPI totals between two periods (e.g. this month vs last month, or the same period last year).", {
    ...FILTERS, kpi_codes: { type: "array", items: { type: "string" }, description: "KPI codes (omit to compare per-Damee averages)." },
    compare_fiscal_year: S("Fiscal year of the comparison period (default: same year)."),
    compare_period_no: I("Comparison period number (default: previous period)."),
  }),
  tool("propose_raawwii", "Prepare Raawwii (actual) entries as DRAFT (Wixinee) for user confirmation. Nothing is saved until the user presses Confirm on the card. Use only when the user clearly asked to enter/record data and gave the numbers.", {
    ...PERIOD,
    items: {
      type: "array", description: "1-30 entries.",
      items: {
        type: "object", additionalProperties: false, required: ["kpi_code", "location", "actual"],
        properties: {
          kpi_code: S("KPI code."), location: S("Aanaa / office."), actual: N("Raawwii value as given by the user."),
          male: N("Dhiira (only for KPIs split by gender)."), female: N("Dubartii (only for KPIs split by gender)."), comment: S("Optional comment (Yaada)."),
        },
      },
    },
  }, ["items"]),
  tool("propose_karoora", "Prepare Karoora Waggaa (annual plan) values for user confirmation. Nothing is saved until the user presses Confirm.", {
    fiscal_year: PERIOD.fiscal_year,
    items: {
      type: "array", description: "1-30 plans.",
      items: {
        type: "object", additionalProperties: false, required: ["kpi_code", "location", "annual_plan"],
        properties: { kpi_code: S("KPI code."), location: S("Aanaa / office."), annual_plan: N("Annual plan value.") },
      },
    },
  }, ["items"]),
  tool("propose_approval", "Admin only: prepare approving or returning entries for user confirmation. Nothing changes until the user presses Confirm.", {
    action: { type: "string", enum: ["approve", "return"] }, ...PERIOD,
    sector: FILTERS.sector, location: FILTERS.location,
    kpi_codes: { type: "array", items: { type: "string" }, description: "Limit to these KPI codes (omit for all submitted entries matching the filters)." },
    reason: S("Required when returning: the reason shown to the reporter."),
  }, ["action"]),
];

export const WRITE_TOOLS = new Set(["propose_raawwii", "propose_karoora", "propose_approval"]);

// ------------------------------------------------------------------ validation
function check(name: string, a: Input) {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) throw new ToolError(`Unknown tool ${name}`);
  const props = (t.input_schema.properties ?? {}) as Record<string, { type: string; enum?: string[] }>;
  for (const r of t.input_schema.required ?? []) if (a[r] === undefined || a[r] === null || a[r] === "") throw new ToolError(`Missing required field: ${r}`);
  for (const [k, v] of Object.entries(a)) {
    const p = props[k];
    if (!p) throw new ToolError(`Unknown field: ${k}`);
    if (v === null || v === undefined) continue;
    if ((p.type === "string" && typeof v !== "string" && typeof v !== "number") || (p.type === "array" && !Array.isArray(v)) ||
      ((p.type === "number" || p.type === "integer") && typeof v !== "number")) throw new ToolError(`Field ${k} has the wrong type`);
    if (p.enum && !p.enum.includes(String(v))) throw new ToolError(`Field ${k} must be one of ${p.enum.join(", ")}`);
  }
}

const fin = (v: unknown, field: string, optional = false): number | null => {
  if ((v === undefined || v === null || v === "") && optional) return null;
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ToolError(`${field} must be a number`);
  return v;
};

// ------------------------------------------------------------------ helpers
async function groupsFor(c: AiCtx, a: Input, extra: { kpiId?: number } = {}) {
  const { fy, pt, pno } = resolvePeriod(c, a);
  const sectorId = resolveSector(c, a.sector), locationId = resolveLocation(c, a.location);
  const [sc, sl, kw] = scope(c.u, true);
  const status = typeof a.status_filter === "string" ? a.status_filter : c.defaultStatus;
  const groups = await compute(fy, pt, pno, { sectorId, locationId, scopeSector: sc, scopeLocation: sl, scopeKpi: kw, statuses: statusesFor(status), ...extra });
  // Aanaa tokkotti yoo dhiphate, sararri tokko "waajjira qofa" jechuu miti
  return { fy, pt, pno, groups, status, narrowed: !!(locationId ?? sl) };
}

const totalOut = (g: Group, narrowed = false) => {
  const t = groupTotal(g);
  return {
    code: g.code, kpi: g.kpiName, unit: g.unit, sector: g.sectorName,
    karoora_waggaa: num(t?.annualPlan), karoora_hanga: num(t?.planTd), raawwii: num(t?.actual),
    ...(g.genderSplit ? { dhiira: num(t?.male), dubartii: num(t?.female) } : {}),
    pct_karoora_hanga: pct(t?.pctTd), pct_karoora_waggaa: pct(t?.pctAnnual), band: t?.band?.name ?? null,
    reported: `${t?.reported ?? 0}/${t?.expected ?? g.rows.length}`,
    ...(g.rows.length === 1 && !narrowed ? { total_from_single_office: g.rows[0].locationName } : {}),
    ...(narrowed ? { scope_note: "figures for the selected/allowed location only" } : {}),
  };
};

const rowOut = (r: Row) => ({
  code: r.code, kpi: r.kpiName, location: r.locationName, status: r.status ?? "not_reported",
  karoora_waggaa: num(r.annualPlan), karoora_hanga: num(r.planTd), raawwii: num(r.actual),
  pct_karoora_hanga: pct(r.pctTd), pct_karoora_waggaa: pct(r.pctAnnual), band: r.band?.name ?? null,
  ...(r.flags.length ? { flags: r.flags } : {}), ...(r.comment ? { comment: r.comment } : {}), ...(r.returnReason ? { return_reason: r.returnReason } : {}),
});

const cap = <T,>(list: T[], n: number) => ({ items: list.slice(0, n), ...(list.length > n ? { truncated: `${list.length - n} more not shown; narrow the filters` } : {}) });

// ------------------------------------------------------------------ proposals
export type Proposal = { kind: string; title: string; rows: string[][]; head: string[]; payload: unknown; note?: string };

async function proposeRaawwii(c: AiCtx, a: Input): Promise<Proposal> {
  if (!can(c.u, "canEnter")) throw new ToolError("This user has no permission to enter data.");
  const items = (a.items as Input[]).slice(0, 30);
  if (!items.length) throw new ToolError("items is empty");
  const { fy, pt, pno } = resolvePeriod(c, a);
  if (fy.locked) throw new ToolError(`Fiscal year ${fy.label} is locked.`);
  const kpis = await findKpis(c, items.map((i) => i.kpi_code), false);
  const locks = c.u.role.canAdmin ? null : await loadLocks(fy.id);
  const out: { kpiId: number; locationId: number; actual: number; male: number | null; female: number | null; comment: string | null }[] = [];
  const rows: string[][] = [];
  for (const it of items) {
    const k = kpis.find((x) => x.code.toLowerCase() === String(it.kpi_code).trim().toLowerCase())!;
    const locationId = resolveLocation(c, it.location)!;
    if (!c.wLocations.some((l) => l.id === locationId)) throw new ToolError(`User cannot enter data for location "${it.location}".`);
    if (!k.locations.some((l) => l.locationId === locationId)) throw new ToolError(`KPI ${k.code} is not reported by "${it.location}".`);
    if (!kpiInScope(c.u, k, locationId)) throw new ToolError(`KPI ${k.code} is outside this user's responsibility.`);
    if (locks && entryLock(locks, pt.id, pno, k.sectorId, locationId)) throw new ToolError(`Data entry for ${k.code} / ${it.location} in ${periodLabel(pt, pno)} ${fy.label} is locked by the system administrator.`);
    const actual = fin(it.actual, "actual")!;
    let male = fin(it.male, "male", true), female = fin(it.female, "female", true);
    if (!k.genderSplit) male = female = null;
    const ex = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, locationId, kpiId: k.id } } });
    if (!(await editable(c.u, ex?.status ?? null, fy))) throw new ToolError(`Entry ${k.code} / ${it.location} is ${ex?.status} and cannot be edited by this user.`);
    if (out.some((o) => o.kpiId === k.id && o.locationId === locationId)) throw new ToolError(`Duplicate item ${k.code} / ${it.location}.`);
    const comment = typeof it.comment === "string" && it.comment.trim() ? it.comment.trim().slice(0, 500) : ex?.comment ?? null;
    out.push({ kpiId: k.id, locationId, actual, male, female, comment });
    const loc = c.locations.find((l) => l.id === locationId)!.name;
    rows.push([k.code, loc, ex?.actual === null || ex?.actual === undefined ? "" : String(ex.actual), String(actual) + (k.genderSplit && male !== null ? ` (Dh ${male} / Dub ${female ?? "?"})` : ""), k.unit?.name ?? "", k.name]);
  }
  return {
    kind: "raawwii", title: `Raawwii: ${periodLabel(pt, pno)}, ${fy.label}`,
    head: ["Koodii", "Aanaa", "Kan duraa", "Haaraa", "Safartuu", "KPI"], rows,
    payload: { fyId: fy.id, ptId: pt.id, pno, items: out },
    note: "Wixinee (draft) ta'ee olkaa'ama; hin ergamu.",
  };
}

async function proposeKaroora(c: AiCtx, a: Input): Promise<Proposal> {
  const items = (a.items as Input[]).slice(0, 30);
  if (!items.length) throw new ToolError("items is empty");
  const { fy } = resolvePeriod(c, { fiscal_year: a.fiscal_year });
  if (!planEditable(c.u, fy)) throw new ToolError(`This user cannot change plans for ${fy.label} (no permission or plans are locked).`);
  const kpis = await findKpis(c, items.map((i) => i.kpi_code), false);
  const locks = c.u.role.canAdmin ? null : await loadLocks(fy.id);
  const out: { kpiId: number; locationId: number; value: number }[] = [];
  const rows: string[][] = [];
  for (const it of items) {
    const k = kpis.find((x) => x.code.toLowerCase() === String(it.kpi_code).trim().toLowerCase())!;
    const locationId = resolveLocation(c, it.location)!;
    if (!c.wLocations.some((l) => l.id === locationId)) throw new ToolError(`User cannot enter plans for location "${it.location}".`);
    if (!k.locations.some((l) => l.locationId === locationId)) throw new ToolError(`KPI ${k.code} is not reported by "${it.location}".`);
    if (!kpiInScope(c.u, k, locationId)) throw new ToolError(`KPI ${k.code} is outside this user's responsibility.`);
    if (locks && planLock(locks, k)) throw new ToolError(`Karoora Waggaa for ${k.code} (${fy.label}) is locked by the system administrator.`);
    const value = fin(it.annual_plan, "annual_plan")!;
    if (out.some((o) => o.kpiId === k.id && o.locationId === locationId)) throw new ToolError(`Duplicate item ${k.code} / ${it.location}.`);
    const old = await prisma.plan.findUnique({ where: { fyId_locationId_kpiId: { fyId: fy.id, locationId, kpiId: k.id } } });
    out.push({ kpiId: k.id, locationId, value });
    rows.push([k.code, c.locations.find((l) => l.id === locationId)!.name, old?.annualPlan === null || old?.annualPlan === undefined ? "" : String(old.annualPlan), String(value), k.unit?.name ?? "", k.name]);
  }
  return { kind: "karoora", title: `Karoora Waggaa ${fy.label}`, head: ["Koodii", "Aanaa", "Kan duraa", "Haaraa", "Safartuu", "KPI"], rows, payload: { fyId: fy.id, items: out } };
}

async function proposeApproval(c: AiCtx, a: Input): Promise<Proposal> {
  if (!c.u.role.canAdmin) throw new ToolError("Only administrators can approve or return entries.");
  const action = String(a.action);
  const reason = typeof a.reason === "string" ? a.reason.trim().slice(0, 500) : "";
  if (action === "return" && !reason) throw new ToolError("A reason is required to return entries. Ask the user for it.");
  const { fy, pt, pno } = resolvePeriod(c, a);
  if (fy.locked) throw new ToolError(`Fiscal year ${fy.label} is locked.`);
  const kpis = await findKpis(c, a.kpi_codes);
  const groups = await compute(fy, pt, pno, { sectorId: resolveSector(c, a.sector), locationId: resolveLocation(c, a.location) });
  const rows = allRows(groups).filter((r) => r.entryId && (!kpis.length || kpis.some((k) => k.id === r.kpiId)) &&
    (action === "approve" ? r.status === "submitted" && r.actual !== null : r.status === "submitted" || r.status === "approved")).slice(0, 200);
  if (!rows.length) throw new ToolError(`No ${action === "approve" ? "submitted" : "submitted/approved"} entries match these filters for ${periodLabel(pt, pno)} ${fy.label}.`);
  return {
    kind: "approval", title: `${action === "approve" ? "Mirkaneessi" : "Deebisi"}: ${periodLabel(pt, pno)}, ${fy.label} (${rows.length})`,
    head: ["Koodii", "Aanaa", "Raawwii", "%", "KPI"],
    rows: rows.map((r) => [r.code, r.locationName, r.actual === null ? "" : String(num(r.actual)), r.pctTd === null ? "" : pct(r.pctTd) + "%", r.kpiName]),
    payload: { action, reason, ids: rows.map((r) => r.entryId) },
    note: action === "return" ? `Sababa: ${reason}` : undefined,
  };
}

// ------------------------------------------------------------------ run
export type ToolOutcome = { content: string; proposal?: Proposal; isError?: boolean };

export async function runTool(c: AiCtx, name: string, raw: unknown): Promise<ToolOutcome> {
  try {
    const a = (raw && typeof raw === "object" ? raw : {}) as Input;
    check(name, a);
    if (WRITE_TOOLS.has(name)) {
      const p = name === "propose_raawwii" ? await proposeRaawwii(c, a) : name === "propose_karoora" ? await proposeKaroora(c, a) : await proposeApproval(c, a);
      return { content: "", proposal: p };
    }
    return { content: JSON.stringify(await readTool(c, name, a)) };
  } catch (e) {
    if (e instanceof ToolError) return { content: e.message, isError: true };
    console.error("ai tool", name, e);
    return { content: "Internal error while reading data.", isError: true };
  }
}

async function readTool(c: AiCtx, name: string, a: Input): Promise<unknown> {
  switch (name) {
    case "list_kpis": {
      const [sc, , kw] = scope(c.u, true);
      const sector = resolveSector(c, a.sector) ?? sc;
      const ks = (await kpiList(sector, typeof a.search === "string" ? a.search.trim() : "", kw)).filter((k) => k.active);
      return cap(ks.map((k) => ({
        code: k.code, name: k.name, sector: k.sectorName, unit: k.unitName, direction: k.directionName, plan_method: k.planMethodName,
        aggregation: k.aggregationName, gender_split: k.genderSplit, formula: k.formula, data_source: k.dataSource, frequency: k.frequency,
        owner: k.owner, locations: k.locationNames,
      })), 40);
    }
    case "kpi_summary": {
      const kpis = await findKpis(c, a.kpi_codes);
      const { fy, pt, pno, groups, status, narrowed } = await groupsFor(c, a);
      const gs = kpis.length ? groups.filter((g) => kpis.some((k) => k.id === g.kpiId)) : groups;
      return { ...periodInfo(fy, pt, pno), status_filter: status, kpis: cap(gs.map((g) => totalOut(g, narrowed)), 80) };
    }
    case "kpi_detail": {
      const [k] = await findKpis(c, a.kpi_code);
      const { fy, pt, pno, groups, narrowed } = await groupsFor(c, a, { kpiId: k.id });
      const g = groups[0];
      if (!g) return { ...periodInfo(fy, pt, pno), message: "No reporting locations in scope for this KPI." };
      return { ...periodInfo(fy, pt, pno), total: totalOut(g, narrowed), by_location: g.rows.map((r) => ({ ...rowOut(r), rank: r.rank })) };
    }
    case "performance_by": {
      const { fy, pt, pno, groups } = await groupsFor(c, a);
      const by = a.group_by === "sector";
      const s = summarize(allRows(groups), c.bands, (r) => (by ? [r.sectorId, r.sectorName, r.ssort] : [r.locationId, r.locationName, r.lsort]));
      return {
        ...periodInfo(fy, pt, pno), group_by: by ? "sector" : "location",
        rows: s.map((x) => ({ name: x.name, kpis: x.kpiCount, reported: `${x.reported}/${x.expected}`, completeness_pct: pct(x.completeness), avg_pct_karoora_hanga: pct(x.avgTd), avg_pct_karoora_waggaa: pct(x.avgAnnual), band: x.band?.name ?? null, flagged_rows: x.flagged })),
      };
    }
    case "rank_kpis": {
      const { fy, pt, pno, groups, narrowed } = await groupsFor(c, a);
      const n = Math.min(Math.max(Number(a.limit) || 10, 1), 40);
      const dir = a.order === "highest" ? -1 : 1;
      if (a.level === "location") {
        const rs = allRows(groups).filter((r) => r.pctTd !== null).sort((x, y) => dir * (x.pctTd! - y.pctTd!));
        return { ...periodInfo(fy, pt, pno), rows: rs.slice(0, n).map(rowOut), without_score: allRows(groups).filter((r) => r.pctTd === null).length };
      }
      const ts = groups.map((g) => ({ g, t: groupTotal(g) })).filter((x) => x.t?.pctTd !== null && x.t?.pctTd !== undefined).sort((x, y) => dir * (x.t!.pctTd! - y.t!.pctTd!));
      return { ...periodInfo(fy, pt, pno), kpis: ts.slice(0, n).map((x) => totalOut(x.g, narrowed)), without_score: groups.length - ts.length };
    }
    case "report_status": {
      const { fy, pt, pno, groups } = await groupsFor(c, { ...a, status_filter: "all" });
      const rows = allRows(groups);
      const state = typeof a.state === "string" ? a.state : "missing";
      const st = (r: Row) => (!r.entryId || r.actual === null ? (r.status === "draft" || r.status === "returned" ? r.status : "missing") : r.status!);
      const tally = (key: (r: Row) => string) => {
        const m = new Map<string, Record<string, number>>();
        for (const r of rows) { const k = key(r); const o = m.get(k) ?? { expected: 0, missing: 0, draft: 0, submitted: 0, approved: 0, returned: 0 }; o.expected++; o[st(r)]++; m.set(k, o); }
        return Object.fromEntries(m);
      };
      const due = periodDue(fy, pt, pno);
      return {
        ...periodInfo(fy, pt, pno), late: due ? c.today > due : null,
        by_location: tally((r) => r.locationName), by_sector: tally((r) => r.sectorName),
        listed_state: state, rows: cap(rows.filter((r) => st(r) === state).map((r) => ({ code: r.code, kpi: r.kpiName, location: r.locationName, sector: r.sectorName, ...(r.returnReason ? { return_reason: r.returnReason } : {}) })), 60),
      };
    }
    case "compare_periods": {
      const cur = resolvePeriod(c, a);
      let fy2 = cur.fy, pno2 = cur.pno - 1;
      if (a.compare_fiscal_year) { fy2 = resolvePeriod(c, { fiscal_year: a.compare_fiscal_year, period_type: cur.pt.id, period_no: 1 }).fy; pno2 = cur.pno; }
      if (a.compare_period_no !== undefined && a.compare_period_no !== null) pno2 = Number(a.compare_period_no);
      if (!Number.isInteger(pno2) || pno2 < 1 || pno2 > cur.pt.periodsPerYear) throw new ToolError("There is no earlier period in this year; give compare_fiscal_year or compare_period_no.");
      const kpis = await findKpis(c, a.kpi_codes);
      const A = await groupsFor(c, { ...a, fiscal_year: cur.fy.label, period_type: cur.pt.id, period_no: cur.pno });
      const B = await groupsFor(c, { ...a, fiscal_year: fy2.label, period_type: cur.pt.id, period_no: pno2 });
      const head = { current: periodInfo(cur.fy, cur.pt, cur.pno), compared_with: periodInfo(fy2, cur.pt, pno2) };
      if (kpis.length) {
        return {
          ...head, kpis: kpis.map((k) => {
            const ga = A.groups.find((g) => g.kpiId === k.id), gb = B.groups.find((g) => g.kpiId === k.id);
            const ta = ga ? groupTotal(ga) : null, tb = gb ? groupTotal(gb) : null;
            return { code: k.code, kpi: k.name, unit: k.unit?.name ?? null, raawwii_current: num(ta?.actual), raawwii_compared: num(tb?.actual), pct_karoora_hanga_current: pct(ta?.pctTd), pct_karoora_hanga_compared: pct(tb?.pctTd), change: ta?.actual != null && tb?.actual != null ? num(ta.actual - tb.actual) : null };
          }),
        };
      }
      const key = (r: Row): [number, string, number] => [r.sectorId, r.sectorName, r.ssort];
      const sa = summarize(allRows(A.groups), c.bands, key), sb = summarize(allRows(B.groups), c.bands, key);
      return { ...head, by_sector: sa.map((x) => { const y = sb.find((z) => z.id === x.id); return { sector: x.name, avg_pct_karoora_hanga_current: pct(x.avgTd), avg_pct_karoora_hanga_compared: pct(y?.avgTd), reported_current: `${x.reported}/${x.expected}`, reported_compared: y ? `${y.reported}/${y.expected}` : null }; }) };
    }
  }
  throw new ToolError(`Unknown tool ${name}`);
}
