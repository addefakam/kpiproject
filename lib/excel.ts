// Excel: gabaasa baasuu, unka galtee qopheessuu fi faayilii galtee dubbisuu (exceljs).
import ExcelJS from "exceljs";
import type { Band, Group, Row, Summary } from "./calc";
import type { TFn } from "./i18n";
import { parseNum } from "./format";
import { loadWorkbook } from "./xlsx-load";

const THIN = { style: "thin" as const, color: { argb: "FFBBBBBB" } };
const BORDER: Partial<ExcelJS.Borders> = { left: THIN, right: THIN, top: THIN, bottom: THIN };
const fill = (hex: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + hex.replace("#", "").toUpperCase() } });
const HEAD_FILL = fill("1F4E79"), TOTAL_FILL = fill("E7EEF7"), INPUT_FILL = fill("FFF2CC");
const NUM = "#,##0.##", PCT = "0.0%";

/** Kolomiiwwan unka galtee: [furtuu keessaa, furtuu label]. Mata dureen label irraa dhufa. */
export const IMPORT_COLUMNS: [string, string][] = [
  ["fiscal_year", "imp.col.fiscal_year"], ["period_type", "imp.col.period_type"], ["period_no", "imp.col.period_no"],
  ["location", "imp.col.location"], ["kpi_code", "imp.col.kpi_code"], ["annual_plan", "imp.col.annual_plan"],
  ["plan_override", "imp.col.plan_override"], ["actual", "imp.col.actual"], ["male", "imp.col.male"],
  ["female", "imp.col.female"], ["comment", "imp.col.comment"], ["version", "imp.col.version"],
];
const OPTIONAL = new Set(["version"]);
const INFO_COLUMNS: [string, string][] = [["kpi_name", "col.kpi"], ["sector", "col.sector"], ["unit", "col.unit"]];

function newSheet(t: TFn, sheetKey: string) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(t(sheetKey).slice(0, 31).replace(/[\\/?*[\]:]/g, " "));
  return { wb, ws };
}
function title(ws: ExcelJS.Worksheet, ttl: string, sub: string, ncols: number) {
  ws.getCell(1, 1).value = ttl; ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.getCell(2, 1).value = sub; ws.getCell(2, 1).font = { italic: true, color: { argb: "FF555555" } };
  if (ncols > 1) ws.mergeCells(1, 1, 1, ncols);
}
function head(ws: ExcelJS.Worksheet, row: number, headers: string[]) {
  headers.forEach((h, i) => {
    const c = ws.getCell(row, i + 1);
    c.value = h; c.fill = HEAD_FILL; c.font = { bold: true, color: { argb: "FFFFFFFF" } }; c.border = BORDER;
    c.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
  });
}
function put(ws: ExcelJS.Worksheet, r: number, c: number, v: unknown, o: { fmt?: string; fill?: ExcelJS.Fill | null; bold?: boolean } = {}) {
  const cell = ws.getCell(r, c);
  cell.value = (v === undefined ? null : v) as ExcelJS.CellValue;
  cell.border = BORDER;
  if (o.fmt) cell.numFmt = o.fmt;
  if (o.fill) cell.fill = o.fill;
  if (o.bold) cell.font = { bold: true };
  return cell;
}
const widths = (ws: ExcelJS.Worksheet, w: number[]) => w.forEach((x, i) => (ws.getColumn(i + 1).width = x));
const bandFill = (b: Band | null | undefined) => (b ? fill(b.color) : null);
const save = async (wb: ExcelJS.Workbook) => Buffer.from(await wb.xlsx.writeBuffer());

const REPORT_XL: Record<string, { w: number; fmt?: string }> = {
  code: { w: 8 }, kpi: { w: 42 }, unit: { w: 12 }, location: { w: 18 }, annual_plan: { w: 14, fmt: NUM }, plan_td: { w: 14, fmt: NUM },
  actual: { w: 14, fmt: NUM }, male: { w: 10, fmt: NUM }, female: { w: 10, fmt: NUM }, pct_td: { w: 11, fmt: PCT }, pct_annual: { w: 11, fmt: PCT },
  rank: { w: 9 }, band: { w: 12 }, flags: { w: 12 }, status: { w: 14 }, comment: { w: 30 },
};

/** Gabaasa Excel: kolomiiwwan `cols` (tartiiba isaaniin) qofa baasa. */
export async function reportWorkbook(groups: Group[], ttl: string, sub: string, mode: "sector" | "location", t: TFn, cols: string[]) {
  const { wb, ws } = newSheet(t, "xl.sheet_report");
  cols = cols.filter((k) => REPORT_XL[k] && (mode === "sector" || k !== "location"));
  const headers = [t("col.no"), ...cols.map((k) => t("col." + k))];
  title(ws, ttl, sub, headers.length);
  head(ws, 4, headers);
  const NUMK: Record<string, string> = { annual_plan: "annualPlan", plan_td: "planTd", actual: "actual", male: "male", female: "female", pct_td: "pctTd", pct_annual: "pctAnnual" };
  const firstData = cols.findIndex((k) => !["code", "kpi", "unit"].includes(k));
  let r = 5, last: string | null = null;
  const multiSector = new Set(groups.map((g) => g.sectorId)).size > 1;
  groups.forEach((g, gi) => {
    if ((mode === "location" || multiSector) && g.sectorName !== last) {
      put(ws, r, 1, g.sectorName, { bold: true, fill: TOTAL_FILL });
      if (headers.length > 1) ws.mergeCells(r, 1, r, headers.length);
      last = g.sectorName; r++;
    }
    const items: [Partial<Row> & Record<string, any>, boolean][] = g.rows.map((x) => [x, false]);
    if (mode === "sector" && g.total) items.push([g.total as any, true]);
    items.forEach(([row, isTotal], j) => {
      const f = isTotal ? TOTAL_FILL : null;
      put(ws, r, 1, j === 0 ? gi + 1 : null, { fill: f });
      let totalLabelDone = false;
      cols.forEach((k, ci) => {
        const c = ci + 2;
        const o = { fill: f, bold: isTotal, fmt: REPORT_XL[k].fmt };
        let v: unknown = null;
        if (k === "code") v = g.code;
        else if (k === "kpi") v = j === 0 ? g.kpiName : null;
        else if (k === "unit") v = j === 0 ? g.unit : null;
        else if (k === "location") { v = isTotal ? t("rep.total") : row.locationName; if (isTotal) totalLabelDone = true; }
        else if (NUMK[k]) v = row[NUMK[k]] ?? null;
        else if (k === "rank") v = isTotal ? null : row.rank ?? null;
        else if (k === "band") { put(ws, r, c, row.band?.name ?? null, { fill: bandFill(row.band) ?? f }); return; }
        else if (k === "flags") v = isTotal ? null : (row.flags ?? []).join(", ");
        else if (k === "status") v = isTotal ? null : row.status ? t("status." + row.status) : null;
        else if (k === "comment") v = isTotal ? null : row.comment ?? null;
        put(ws, r, c, v, o);
      });
      // Kolomiin aanaa yoo hin mul'anne, maqaa 'Ida'ama' kolomii KPI irratti barreessi
      if (isTotal && !totalLabelDone) {
        const ki = cols.indexOf("kpi");
        if (ki >= 0 && (firstData < 0 || ki < firstData)) put(ws, r, ki + 2, t("rep.total"), { fill: f, bold: true });
      }
      r++;
    });
  });
  widths(ws, [5, ...cols.map((k) => REPORT_XL[k].w)]);
  ws.views = [{ state: "frozen", ySplit: 4 }];
  return save(wb);
}

export async function dashboardWorkbook(ttl: string, sub: string, bySector: Summary[], byLocation: Summary[], bands: Band[], t: TFn) {
  const { wb, ws } = newSheet(t, "xl.sheet_dashboard");
  const headers = [t("dash.col.name"), t("dash.col.kpis"), t("dash.col.expected"), t("dash.col.reported"), t("dash.col.avg_td"), t("dash.col.avg_annual"),
    ...bands.map((b) => b.name), t("dash.col.missing"), t("dash.col.flagged")];
  title(ws, ttl, sub, headers.length);
  let r = 4;
  for (const [cap, data] of [[t("dash.by_sector"), bySector], [t("dash.by_location"), byLocation]] as const) {
    ws.getCell(r, 1).value = cap; ws.getCell(r, 1).font = { bold: true, size: 12 }; r++;
    head(ws, r, headers); r++;
    for (const s of data) {
      const vals = [s.name, s.kpiCount, s.expected, s.reported, s.avgTd, s.avgAnnual, ...bands.map((b) => s.bands[b.id] ?? 0), s.missing, s.flagged];
      vals.forEach((v, i) => put(ws, r, i + 1, v, { fmt: i === 4 || i === 5 ? PCT : undefined }));
      r++;
    }
    r++;
  }
  widths(ws, [34, 10, 10, 10, 14, 14, ...bands.map(() => 10), 12, 12]);
  return save(wb);
}

export type DataRow = Row & { fyLabel: string; ptName: string; periodNo: number };

export async function dataWorkbook(rows: DataRow[], ttl: string, sub: string, t: TFn) {
  const { wb, ws } = newSheet(t, "xl.sheet_data");
  const headers = [...IMPORT_COLUMNS.filter(([c]) => !OPTIONAL.has(c)).map(([, k]) => t(k)), ...INFO_COLUMNS.map(([, k]) => t(k)),
    t("col.plan_td"), t("col.pct_td"), t("col.pct_annual"), t("col.band"), t("col.flags"), t("col.status")];
  title(ws, ttl, sub, headers.length);
  head(ws, 4, headers);
  rows.forEach((row, i) => {
    const vals = [row.fyLabel, row.ptName, row.periodNo, row.locationName, row.code, row.annualPlan, row.planOverride, row.actual, row.male, row.female,
      row.comment, row.kpiName, row.sectorName, row.unit, row.planTd, row.pctTd, row.pctAnnual, row.band?.name ?? null, row.flags.join(", "), t("status." + (row.status ?? "none"))];
    vals.forEach((v, j) => { const c = put(ws, i + 5, j + 1, v, { fmt: j === 15 || j === 16 ? PCT : undefined }); if (j === 17 && row.band) c.fill = bandFill(row.band)!; });
  });
  widths(ws, [10, 10, 8, 18, 10, 14, 14, 14, 10, 10, 30, 40, 26, 12, 14, 10, 10, 11, 10, 12]);
  ws.views = [{ state: "frozen", ySplit: 4 }];
  return save(wb);
}

/** Unka galtee: sarara KPI × aanaa; seeliiwwan keelloo qofa guutamu; kolomiin Version dhokataa walitti bu'iinsa adda baasa. */
export async function templateWorkbook(rows: Row[], fyLabel: string, ptName: string, pno: number, ttl: string, t: TFn) {
  const { wb, ws } = newSheet(t, "xl.sheet_template");
  const headers = [...IMPORT_COLUMNS.filter(([c]) => !OPTIONAL.has(c)).map(([, k]) => t(k)), ...INFO_COLUMNS.map(([, k]) => t(k)), t("imp.col.version")];
  title(ws, ttl, t("imp.template_note"), headers.length);
  head(ws, 4, headers);
  rows.forEach((row, i) => {
    const vals = [fyLabel, ptName, pno, row.locationName, row.code, row.annualPlan, row.planOverride, row.actual, row.male, row.female, row.comment,
      row.kpiName, row.sectorName, row.unit, row.version || 0];
    vals.forEach((v, j) => put(ws, i + 5, j + 1, v, { fill: j >= 5 && j <= 10 ? INPUT_FILL : null }));
  });
  widths(ws, [10, 10, 8, 18, 10, 14, 14, 14, 10, 10, 30, 44, 26, 12, 8]);
  ws.getColumn(headers.length).hidden = true;
  ws.views = [{ state: "frozen", xSplit: 5, ySplit: 4 }];
  return save(wb);
}

export async function kpiDictionaryWorkbook(kpis: Record<string, unknown>[], ttl: string, org: string, t: TFn) {
  const { wb, ws } = newSheet(t, "xl.sheet_kpis");
  const cols: [string, string][] = [["code", "f.code"], ["sectorName", "col.sector"], ["name", "col.kpi"], ["unitName", "col.unit"],
    ["directionName", "f.direction_id"], ["planMethodName", "f.plan_method_id"], ["aggregationName", "f.aggregation_id"], ["genderSplit", "f.gender_split"],
    ["locationNames", "f.locations"], ["formula", "f.formula"], ["dataSource", "f.data_source"], ["frequency", "f.frequency"], ["owner", "f.owner"],
    ["notes", "f.notes"], ["active", "f.active"]];
  title(ws, ttl, org, cols.length);
  head(ws, 4, cols.map(([, k]) => t(k)));
  kpis.forEach((k, i) => cols.forEach(([f], j) => {
    let v = k[f] as unknown;
    if (f === "genderSplit" || f === "active") v = v ? t("yes") : t("no");
    put(ws, i + 5, j + 1, v ?? null);
  }));
  widths(ws, [8, 26, 44, 12, 9, 11, 11, 9, 30, 30, 26, 16, 26, 26, 8]);
  ws.views = [{ state: "frozen", xSplit: 2, ySplit: 4 }];
  return save(wb);
}

/** Kuusaa: gabatee hunda sheet tokko tokkoon */
export async function backupWorkbook(tables: [string, Record<string, unknown>[]][]) {
  const wb = new ExcelJS.Workbook();
  for (const [name, rows] of tables) {
    const ws = wb.addWorksheet(name.slice(0, 31));
    const cols = rows.length ? Object.keys(rows[0]) : [];
    ws.addRow(cols);
    for (const r of rows) ws.addRow(cols.map((c) => { const v = r[c]; return v instanceof Date ? v.toISOString() : (v as ExcelJS.CellValue); }));
  }
  return save(wb);
}

// ------------------------------------------------------------------ galchii
const norm = (s: unknown) => String(s ?? "").replace(/\n/g, " ").split(/\s+/).filter(Boolean).join(" ").toLowerCase();
function cv(v: ExcelJS.CellValue): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === "object" && !(v instanceof Date)) {
    const o = v as any;
    if ("result" in o) return o.result ?? null;
    if ("richText" in o) return o.richText.map((x: any) => x.text).join("");
    if ("text" in o) return o.text;
    if ("error" in o) return null;
  }
  return v instanceof Date ? v.toISOString() : v;
}

export type ImportRec = Record<string, unknown> & { line: number; sheet: string };

/** Faayilii CSV (UTF-8; qooddii , ; yookaan Tab) gara sarara seeliiwwanii. Mallattoo "..." ni beeka. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const cnt = (c: string) => first.split(c).length - 1;
  const sep = [",", ";", "\t"].sort((a, b) => cnt(b) - cnt(a))[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"' && cell === "") q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const HEADER_ALIASES: Record<string, string> = {
  "aanaa": "location", "waajjira": "location", "karoora hanga": "plan_override", "lakk yeroo": "period_no", "koodii": "kpi_code", "raawwii": "actual",
};

/** Faayilii zip (xlsx) ta'uu isaa mallattoo jalqabaa irraa */
const isZip = (buf: Buffer) => buf.length > 3 && buf[0] === 0x50 && buf[1] === 0x4b;

/** Gabatee (sarara × kolomii, 1-irraa) irraa mata duree barbaadee sarara ImportRec baasa */
function gridRecords(wanted: Map<string, string>, get: (r: number, c: number) => unknown, nrows: number, ncols: (r: number) => number, sheet: string): ImportRec[] | null {
  const required = ["location", "kpi_code", "actual"];
  let headerRow = 0;
  let colmap = new Map<string, number>();
  for (let i = 1; i <= Math.min(30, nrows); i++) {
    const m = new Map<string, number>();
    for (let j = 1; j <= ncols(i); j++) {
      const k = wanted.get(norm(get(i, j)));
      if (k && !m.has(k)) m.set(k, j);
    }
    if (required.every((k) => m.has(k))) { headerRow = i; colmap = m; break; }
  }
  if (!headerRow) return null;
  const out: ImportRec[] = [];
  for (let i = headerRow + 1; i <= nrows; i++) {
    const rec: ImportRec = { line: i, sheet };
    for (const [k, j] of colmap) { const v = get(i, j); rec[k] = typeof v === "string" && v.trim() === "" ? null : v; }
    if (!rec.kpi_code && !rec.location) continue;
    out.push(rec);
  }
  return out;
}
/** Faayilii Excel (.xlsx) yookaan CSV dubbisa: [sarara, dogoggora] */
export async function readImportFile(buf: Buffer, t: TFn, filename = ""): Promise<[ImportRec[] | null, string | null]> {
  const wanted = new Map(IMPORT_COLUMNS.map(([key, lbl]) => [norm(t(lbl)), key]));
  // Mata duree gabaabaa (fkn. "Aanaa", "Karoora Hanga") illee fudhadhu
  for (const [k, v] of Object.entries(HEADER_ALIASES)) if (!wanted.has(k)) wanted.set(k, v);
  if (/\.(csv|txt)$/i.test(filename) || !isZip(buf)) {
    if (isZip(buf) || buf.includes(0)) return [null, t("imp.err_not_excel")];
    const grid = parseCsv(buf.toString("utf8"));
    const recs = gridRecords(wanted, (r, c) => grid[r - 1]?.[c - 1] ?? null, grid.length, (r) => grid[r - 1]?.length ?? 0, "CSV");
    return recs ? [recs, null] : [null, t("imp.err_no_header")];
  }
  let wb: ExcelJS.Workbook;
  try { wb = await loadWorkbook(buf); } catch { return [null, t("imp.err_not_excel")]; }
  for (const ws of wb.worksheets) {
    const recs = gridRecords(wanted, (r, c) => cv(ws.getRow(r).getCell(c).value), ws.rowCount, (r) => ws.getRow(r).cellCount, ws.name);
    if (recs) return [recs, null];
  }
  return [null, t("imp.err_no_header")];
}

export function numOrError(v: unknown): [number | null, string | null] {
  try { return [parseNum(v), null]; } catch { return [null, String(v)]; }
}
