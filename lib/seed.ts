// Gatii jalqabaa (seed/*.json) fi workbook standaardii (Excel) kuusdeetatti galchuu.
// Akkaataan workbook itti dubbifamu seed/workbook_map.json keessa jira (koodii keessa miti).
import ExcelJS from "exceljs";
import type { PrismaClient } from "../generated/prisma/client";
import defaults from "../seed/defaults.json";
import labelsFile from "../seed/labels_om.json";
import wbMap from "../seed/workbook_map.json";
import { readFile } from "node:fs/promises";
import { fiscalYearDates } from "./period";
import { loadWorkbook } from "./xlsx-load";

type Stats = Record<string, number | number[]>;
const bump = (s: Stats, k: string) => { s[k] = ((s[k] as number) ?? 0) + 1; };

/** Gatii jalqabaa galcha. Kan duraan jiru hin tuqu (labels malee yoo overwriteLabels). */
export async function seedDefaults(prisma: PrismaClient, overwriteLabels = false) {
  const d = defaults as any;
  await prisma.setting.createMany({ data: d.settings.map((s: any) => ({ key: s.key, value: s.value, label: s.label, description: s.description })), skipDuplicates: true });
  await prisma.role.createMany({
    data: d.roles.map((r: any) => ({ name: r.name, canAdmin: !!r.can_admin, canEnter: !!r.can_enter, canApprove: !!r.can_approve, canImport: !!r.can_import, canViewAll: !!r.can_view_all, sort: r.sort })),
    skipDuplicates: true,
  });
  await prisma.locationLevel.createMany({ data: d.location_levels, skipDuplicates: true });
  if (!(await prisma.ratingBand.count()))
    await prisma.ratingBand.createMany({ data: d.rating_bands.map((r: any) => ({ name: r.name, minPct: r.min_pct, color: r.color, sort: r.sort })) });
  await prisma.direction.createMany({ data: d.directions.map((r: any) => ({ name: r.name, higherIsBetter: !!r.higher_is_better, sort: r.sort })), skipDuplicates: true });
  await prisma.planMethod.createMany({ data: d.plan_methods, skipDuplicates: true });
  await prisma.aggregation.createMany({ data: d.aggregations, skipDuplicates: true });
  await prisma.periodType.createMany({ data: d.period_types.map((r: any) => ({ name: r.name, periodsPerYear: r.periods_per_year, deadlineDays: r.deadline_days, sort: r.sort })), skipDuplicates: true });
  for (const [ptName, names] of Object.entries(d.period_names as Record<string, string[]>)) {
    const pt = await prisma.periodType.findUnique({ where: { name: ptName } });
    if (pt) await prisma.periodName.createMany({ data: names.map((name, i) => ({ periodTypeId: pt.id, number: i + 1, name })), skipDuplicates: true });
  }
  await prisma.checkRule.createMany({ data: d.check_rules.map((r: any) => ({ code: r.code, kind: r.kind, name: r.name, advice: r.advice, param: r.param, sort: r.sort })), skipDuplicates: true });
  const labels = Object.entries(labelsFile as Record<string, string>);
  if (overwriteLabels) {
    await prisma.$transaction(labels.map(([key, text]) => prisma.label.upsert({ where: { key }, create: { key, text }, update: { text } })));
  } else await prisma.label.createMany({ data: labels.map(([key, text]) => ({ key, text })), skipDuplicates: true });
}

// ----------------------------------------------------------- gargaartota
function cellVal(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") {
    if (v instanceof Date) return v;
    const o = v as any;
    if ("result" in o) return o.result ?? null;
    if ("richText" in o) return o.richText.map((t: any) => t.text).join("");
    if ("text" in o) return o.text;
    if ("error" in o) return null;
  }
  return v;
}
const colIdx = (letter: string) => letter.toUpperCase().split("").reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0);
const col = (row: ExcelJS.Row, letter: string) => cellVal(row.getCell(colIdx(letter)).value);
const str = (v: unknown) => { if (v === null || v === undefined) return null; const s = String(v).trim(); return s || null; };
const num = (v: unknown) => {
  if (v === null || v === undefined || (typeof v === "string" && !v.trim())) return null;
  if (typeof v === "number") return v;
  const n = Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : null;
};

export async function ensureFiscalYear(prisma: PrismaClient, label: unknown, makeCurrent = false) {
  const lbl = String(label).split(".")[0].trim();
  let fy = await prisma.fiscalYear.findUnique({ where: { label: lbl } });
  if (!fy) {
    const get = async (k: string, d: number) => Number((await prisma.setting.findUnique({ where: { key: k } }))?.value || d) || d;
    let start: string | null = null, end: string | null = null;
    try { [start, end] = fiscalYearDates(lbl, await get("fy_start_eth_month", 11), await get("fy_start_eth_day", 1)); } catch { /* label lakkoofsa miti */ }
    fy = await prisma.fiscalYear.create({ data: { label: lbl, startDate: start, endDate: end } });
  }
  if (makeCurrent) {
    await prisma.fiscalYear.updateMany({ where: { id: { not: fy.id } }, data: { isCurrent: false } });
    await prisma.fiscalYear.update({ where: { id: fy.id }, data: { isCurrent: true } });
  }
  return fy.id;
}

async function getOrCreate(prisma: PrismaClient, model: "unit" | "direction" | "planMethod", name: string, extra: Record<string, unknown>, stats: Stats) {
  const m = (prisma as any)[model];
  const ex = await m.findUnique({ where: { name } });
  if (ex) return ex.id as number;
  bump(stats, model);
  return (await m.create({ data: { name, ...extra } })).id as number;
}

/** Workbook standaardii irraa tarreewwan, KPI fi (yoo barbaachise) daataa galcha */
export async function importStandardWorkbook(prisma: PrismaClient, file: Buffer | ArrayBuffer | string, includeData = true, userId: number | null = null): Promise<Stats> {
  const m = wbMap as any;
  const wb = await loadWorkbook(typeof file === "string" ? await readFile(file) : (file as Buffer));
  const sheet = (name: string) => { const ws = wb.getWorksheet(name); if (!ws) throw new Error(`Sheet '${name}' hin argamne`); return ws; };
  const rowsFrom = (ws: ExcelJS.Worksheet, first: number) => { const out: [number, ExcelJS.Row][] = []; for (let i = first; i <= ws.rowCount; i++) out.push([i, ws.getRow(i)]); return out; };
  const stats: Stats = {};

  // 1. Tarreewwan
  const L = m.lists;
  const levels = Object.fromEntries((await prisma.locationLevel.findMany()).map((l) => [l.code, l.id]));
  const lvlMap = m.location_levels, aliases: Record<string, string[]> = m.location_aliases ?? {};
  for (const [r, row] of rowsFrom(sheet(L.sheet), L.first_row)) {
    const i = r - L.first_row;
    const loc = str(col(row, L.locations_col));
    if (loc) {
      const ex = await prisma.location.findUnique({ where: { name: loc } });
      const al = aliases[loc] ?? [];
      if (ex) {
        const old = (ex.aliases ?? "").split(";").filter(Boolean);
        await prisma.location.update({ where: { id: ex.id }, data: { aliases: [...old, ...al.filter((a) => !old.includes(a))].join(";") } });
      } else {
        let code = loc.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10) || `L${i + 1}`;
        if (await prisma.location.findUnique({ where: { code } })) code = `${code.slice(0, 8)}${i + 1}`;
        await prisma.location.create({ data: { code, name: loc, levelId: levels[lvlMap.by_name[loc] ?? lvlMap.default] ?? null, aliases: al.join(";"), sort: i + 1 } });
        bump(stats, "location");
      }
    }
    const ptn = str(col(row, L.period_types_col));
    if (ptn) {
      const n = num(col(row, L.periods_per_year_col));
      if (n && !(await prisma.periodType.findUnique({ where: { name: ptn } }))) {
        await prisma.periodType.create({ data: { name: ptn, periodsPerYear: Math.round(n), sort: i + 1 } });
        bump(stats, "period_type");
      }
    }
    const sec = str(col(row, L.sectors_col));
    if (sec && !(await findSector(prisma, sec))) {
      await prisma.sector.create({ data: { code: `S${String(i + 1).padStart(2, "0")}`, name: sec, sort: i + 1 } });
      bump(stats, "sector");
    }
    const d = str(col(row, L.directions_col));
    if (d) await getOrCreate(prisma, "direction", d, { higherIsBetter: true, sort: i + 1 }, stats);
    const p = str(col(row, L.plan_methods_col));
    if (p) await getOrCreate(prisma, "planMethod", p, { kind: "prorata", sort: i + 1 }, stats);
  }

  // 2. Filannoo: bara, daangaa, maqaa dhaabbataa
  const O = m.options;
  const wso = sheet(O.sheet);
  const fyLabel = cellVal(wso.getCell(O.fiscal_year_cell).value);
  if (fyLabel) await ensureFiscalYear(prisma, fyLabel, true);
  const bands = await prisma.ratingBand.findMany({ orderBy: { minPct: "desc" } });
  for (const [ref, b] of [[O.green_cell, bands[0]], [O.amber_cell, bands[1]]] as const) {
    const v = num(cellVal(wso.getCell(ref).value));
    if (v !== null && b) await prisma.ratingBand.update({ where: { id: b.id }, data: { minPct: v } });
  }
  const org = str(cellVal(wso.getCell(O.org_name_cell).value));
  if (org) await prisma.setting.updateMany({ where: { key: "org_name" }, data: { value: org } });

  // 3. KPI
  const K = m.kpis, C = K.columns;
  const yes = new Set((K.yes_values as string[]).map((y) => y.toLowerCase()));
  const rl: Record<string, string[]> = m.reporting_levels;
  const agg = await prisma.aggregation.findFirst({ orderBy: { sort: "asc" } });
  let sort = 0;
  for (const [, row] of rowsFrom(sheet(K.sheet), K.first_row)) {
    let code = str(col(row, C.code));
    if (!code) continue;
    sort++;
    code = code.toUpperCase();
    const prefix = code.replace(/\d/g, "");
    const secName = str(col(row, C.sector)) ?? "";
    let sec = await findSector(prisma, secName);
    if (!sec) {
      sec = await prisma.sector.create({ data: { code: (await prisma.sector.findUnique({ where: { code: prefix } })) ? code : prefix || code, name: secName, sort: 99 } });
      bump(stats, "sector");
    } else if (/^S\d+$/.test(sec.code) && prefix && !(await prisma.sector.findUnique({ where: { code: prefix } }))) {
      sec = await prisma.sector.update({ where: { id: sec.id }, data: { code: prefix } });
    }
    const owner = str(col(row, C.owner));
    if (owner && !sec.owner) await prisma.sector.update({ where: { id: sec.id }, data: { owner } });
    const unit = str(col(row, C.unit));
    const unitId = unit ? (await prisma.unit.findUnique({ where: { name: unit } }))?.id ?? (bump(stats, "unit"), (await prisma.unit.create({ data: { name: unit } })).id) : null;
    const d = str(col(row, C.direction));
    const directionId = d ? await getOrCreate(prisma, "direction", d, { higherIsBetter: true }, stats) : null;
    const p = str(col(row, C.plan_method));
    const planMethodId = p ? await getOrCreate(prisma, "planMethod", p, { kind: "prorata" }, stats) : null;
    const vals = {
      sectorId: sec.id, name: str(col(row, C.name)) ?? code, unitId, directionId, planMethodId,
      genderSplit: yes.has((str(col(row, C.gender_split)) ?? "").toLowerCase()),
      formula: str(col(row, C.formula)), dataSource: str(col(row, C.data_source)), frequency: str(col(row, C.frequency)),
      owner, notes: str(col(row, C.notes)), sort,
    };
    const ex = await prisma.kpi.findUnique({ where: { code } });
    if (ex) { await prisma.kpi.update({ where: { id: ex.id }, data: vals }); bump(stats, "kpi_updated"); }
    else {
      const k = await prisma.kpi.create({ data: { ...vals, code, aggregationId: agg?.id ?? null } });
      bump(stats, "kpi");
      const lv = rl[str(col(row, C.level)) ?? ""] ?? [lvlMap.default];
      const locs = await prisma.location.findMany({ where: { level: { code: { in: lv } } }, select: { id: true } });
      await prisma.kpiLocation.createMany({ data: locs.map((l) => ({ kpiId: k.id, locationId: l.id })), skipDuplicates: true });
    }
  }

  // 4. Daataa
  if (includeData) {
    const D = m.data, DC = D.columns;
    const locs = new Map<string, number>();
    for (const l of await prisma.location.findMany()) {
      locs.set(l.name.toLowerCase(), l.id);
      for (const a of (l.aliases ?? "").split(";")) if (a.trim()) locs.set(a.trim().toLowerCase(), l.id);
    }
    const kpis = new Map((await prisma.kpi.findMany({ select: { id: true, code: true } })).map((k) => [k.code, k.id]));
    const pts = new Map((await prisma.periodType.findMany()).map((p) => [p.name, p.id]));
    const status: string = m.imported_status ?? "approved";
    const skipped: number[] = [];
    const ts = new Date();
    const fyCache = new Map<string, number>();
    for (const [i, row] of rowsFrom(sheet(D.sheet), D.first_row)) {
      const code = str(col(row, DC.kpi_code));
      if (!code) continue;
      const fyl = col(row, DC.fiscal_year);
      const loc = locs.get((str(col(row, DC.location)) ?? "").toLowerCase());
      const kid = kpis.get(code.toUpperCase());
      const ptid = pts.get(str(col(row, DC.period_type)) ?? "");
      const pno = num(col(row, DC.period_no));
      if (!(fyl && loc && kid && ptid && pno)) { skipped.push(i); continue; }
      const fk = String(fyl);
      const fyId = fyCache.get(fk) ?? (await ensureFiscalYear(prisma, fyl));
      fyCache.set(fk, fyId);
      const plan = num(col(row, DC.annual_plan));
      if (plan !== null)
        await prisma.plan.upsert({
          where: { fyId_locationId_kpiId: { fyId, locationId: loc, kpiId: kid } },
          create: { fyId, locationId: loc, kpiId: kid, annualPlan: plan, updatedBy: userId, updatedAt: ts },
          update: { annualPlan: plan, updatedBy: userId, updatedAt: ts },
        });
      const vals = {
        planOverride: num(col(row, DC.plan_override)), actual: num(col(row, DC.actual)), male: num(col(row, DC.male)),
        female: num(col(row, DC.female)), comment: str(col(row, DC.comment)), status, updatedBy: userId, updatedAt: ts,
      };
      const appr = status === "approved" ? { approvedBy: userId, approvedAt: ts } : {};
      await prisma.entry.upsert({
        where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId, periodTypeId: ptid, periodNo: Math.round(pno), locationId: loc, kpiId: kid } },
        create: { fyId, periodTypeId: ptid, periodNo: Math.round(pno), locationId: loc, kpiId: kid, ...vals, createdBy: userId, submittedBy: userId, submittedAt: ts, ...appr },
        update: { ...vals, version: { increment: 1 } },
      });
      bump(stats, "entry");
    }
    if (skipped.length) stats.skipped_lines = skipped.slice(0, 50);
  }
  return stats;
}

/** Damee maqaa yookaan maqaa biraa (aliases, ";"n addaan baafame) irraa barbaadi.
 *  Damee walitti makame (fkn. Qusannoo fi Liqii → Interpraayizii fi Industirii) irra deebi'ee hin uumamu. */
async function findSector(prisma: Pick<PrismaClient, "sector">, name: string) {
  const exact = await prisma.sector.findUnique({ where: { name } });
  if (exact || !name) return exact;
  const key = name.trim().toLowerCase();
  const all = await prisma.sector.findMany({ where: { aliases: { not: null } }, select: { id: true, aliases: true } });
  const hit = all.find((x) => (x.aliases ?? "").split(";").some((a) => a.trim().toLowerCase() === key));
  return hit ? prisma.sector.findUnique({ where: { id: hit.id } }) : null;
}
