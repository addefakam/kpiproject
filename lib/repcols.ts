// Kolomiiwwan gabaasaa: fayyadamaan kanneen mul'atan filachuu danda'a.
// Durtiin qindaa'ina 'report_columns' irraa dhufa; filannoon fayyadamaa cookie keessatti ni yaadatama.
import { cookies } from "next/headers";
import { one, type SP } from "./period";
import { setting } from "./settings";

export type ColKey =
  | "code" | "kpi" | "unit" | "location" | "annual_plan" | "plan_td" | "actual" | "male" | "female"
  | "pct_td" | "pct_annual" | "rank" | "band" | "flags" | "status" | "comment";

/** Tartiiba kolomiiwwanii. Mata dureen label `col.<key>` irraa dhufa. */
export const REPORT_COLUMNS: ColKey[] = [
  "code", "kpi", "unit", "location", "annual_plan", "plan_td", "actual", "male", "female",
  "pct_td", "pct_annual", "rank", "band", "flags", "status", "comment",
];
const VALID = new Set<string>(REPORT_COLUMNS);
export const LEAD: ColKey[] = ["code", "kpi", "unit"];
/** Yeroo hunda mul'atu (filachuun hin dhabamsiifamu): KPI, Karoora waggaa fi % karoora waggaa. */
export const ALWAYS = new Set<ColKey>(["kpi", "annual_plan", "pct_annual"]);

export const colCookie = (uid: number) => `kpi_cols_${uid}`;

function parse(v: string | undefined | null): ColKey[] | null {
  if (v === undefined || v === null) return null;
  const set = new Set(v.split(",").map((s) => s.trim()).filter((s) => VALID.has(s)));
  return REPORT_COLUMNS.filter((k) => set.has(k));
}

export async function defaultColumns(): Promise<ColKey[]> {
  return parse(await setting("report_columns", REPORT_COLUMNS.join(","))) ?? REPORT_COLUMNS;
}

/**
 * Kolomiiwwan mul'atan: URL (`c` filannoo foomii, yookaan `cols`) → cookie fayyadamaa → qindaa'ina.
 * `kpi` yeroo hunda ni mul'ata, akka gabaasni hiika qabaatuuf.
 */
export async function reportColumns(sp: SP, uid: number, mode: "sector" | "location"): Promise<{ cols: ColKey[]; custom: boolean }> {
  let cols: ColKey[] | null = null;
  if (one(sp, "colset") && !one(sp, "colreset")) {
    const c = sp.c;
    cols = parse(Array.isArray(c) ? c.join(",") : c ?? "");
  } else if (!one(sp, "colreset")) {
    cols = parse(one(sp, "cols")) ?? parse((await cookies()).get(colCookie(uid))?.value);
  }
  const custom = cols !== null;
  cols = cols ?? (await defaultColumns());
  cols = REPORT_COLUMNS.filter((k) => ALWAYS.has(k) || cols!.includes(k));
  if (mode === "location") cols = cols.filter((k) => k !== "location");
  return { cols, custom };
}
