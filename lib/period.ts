import prisma from "./prisma";

export type FY = { id: number; label: string; startDate: string | null; endDate: string | null; isCurrent: boolean; plansLocked: boolean; locked: boolean };
export type PT = { id: number; name: string; periodsPerYear: number; deadlineDays: number; sort: number; active: boolean; names: { number: number; name: string }[] };
export type SP = Record<string, string | string[] | undefined>;

/** URLSearchParams → SP (furtuuwwan irra deddeebi'an array ta'u). */
export function spFrom(params: URLSearchParams): SP {
  const out: SP = {};
  for (const k of new Set(params.keys())) { const v = params.getAll(k); out[k] = v.length > 1 ? v : v[0]; }
  return out;
}
/** Gatii hunda (array ta'us baay'ee) */
export const many = (sp: SP, k: string): string[] => { const v = sp[k]; return v === undefined ? [] : Array.isArray(v) ? v : [v]; };

export const one = (sp: SP, k: string): string | undefined => {
  const v = sp[k];
  return Array.isArray(v) ? v[0] : v;
};
export const int = (sp: SP, k: string): number | null => {
  const v = one(sp, k);
  if (v === undefined || v === "") return null;
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

const DAY = 86400000;
const parseDate = (s: string | null) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : null);

/** Yeroo ammaa guyyaa jalqaba bara baajataa irraa (gosa yeroo kamiifuu) */
export function currentPeriodNo(fy: FY, pt: PT, today = new Date()): number {
  const start = parseDate(fy.startDate), end = parseDate(fy.endDate);
  if (!start || !end) return 1;
  const total = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  const elapsed = Math.floor((Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - start.getTime()) / DAY);
  if (total <= 0 || elapsed < 0) return 1;
  return Math.max(1, Math.min(pt.periodsPerYear, Math.floor((elapsed * pt.periodsPerYear) / total) + 1));
}

export function periodDue(fy: FY, pt: PT, pno: number): Date | null {
  const start = parseDate(fy.startDate), end = parseDate(fy.endDate);
  if (!start || !end) return null;
  const total = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  const pend = start.getTime() + (Math.round((total * pno) / pt.periodsPerYear) - 1) * DAY;
  return new Date(pend + pt.deadlineDays * DAY);
}

export function periodLabel(pt: PT | null, n: number): string {
  if (!pt) return String(n);
  const nm = pt.names.find((x) => x.number === n);
  return `${pt.name} ${n}` + (nm ? ` – ${nm.name}` : "");
}

export function periodOptions(pt: PT | null): [number, string][] {
  if (!pt) return [];
  return Array.from({ length: pt.periodsPerYear }, (_, i) => [i + 1, periodLabel(pt, i + 1)]);
}

export type Selection = { fys: FY[]; pts: PT[]; fy: FY | null; pt: PT | null; pno: number; periodOpts: [number, string][] };

/** Filannoo bara/gosa yeroo/lakk. yeroo (durtii: bara ammaa, gosa yeroo giddugaleessaa, yeroo ammaa) */
export async function selection(sp: SP): Promise<Selection> {
  const fys = await prisma.fiscalYear.findMany({ orderBy: { label: "desc" } });
  const pts = (await prisma.periodType.findMany({
    where: { active: true }, orderBy: [{ sort: "asc" }, { id: "asc" }],
    include: { names: { select: { number: true, name: true } } },
  })) as PT[];
  const fyId = int(sp, "fy");
  const fy = fys.find((f) => f.id === fyId) ?? fys.find((f) => f.isCurrent) ?? fys[0] ?? null;
  const ptId = int(sp, "pt");
  let pt = pts.find((p) => p.id === ptId) ?? null;
  if (!pt && pts.length) pt = [...pts].sort((a, b) => a.periodsPerYear - b.periodsPerYear)[Math.floor(pts.length / 2)];
  let pno = int(sp, "pno");
  if (fy && pt && (pno === null || pno < 1 || pno > pt.periodsPerYear)) pno = currentPeriodNo(fy, pt);
  return { fys, pts, fy, pt, pno: pno ?? 1, periodOpts: periodOptions(pt) };
}

// ------------------------------------------------ Ethiopian calendar (bara baajataa haaraa)
function jdnToGreg(jdn: number) {
  const a = jdn + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor((1461 * d) / 4), m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1, month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return new Date(Date.UTC(year, month - 1, day));
}
export function ethToGreg(y: number, m: number, d: number) {
  return jdnToGreg(1723856 + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31);
}
export function fiscalYearDates(label: string, startMonth: number, startDay: number): [string, string] {
  const y = parseInt(label, 10);
  if (!Number.isFinite(y)) throw new Error("bad year");
  const start = ethToGreg(y - 1, startMonth, startDay);
  const next = ethToGreg(y, startMonth, startDay);
  const end = new Date(next.getTime() - DAY);
  return [start.toISOString().slice(0, 10), end.toISOString().slice(0, 10)];
}
