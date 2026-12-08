import { cookies } from "next/headers";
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

/** Guyyaa Gregorian → guyyaa Itoophiyaa [bara, ji'a 1..13, guyyaa] */
export function gregToEth(d: Date): [number, number, number] {
  const jdn = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY) + 2440588;
  const r = (jdn - 1723856) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460);
  const y = 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  return [y, Math.floor(n / 30) + 1, (n % 30) + 1];
}
const ADDIS_MS = 3 * 3600000;
/** Guyyaa har'aa Finfinnee keessatti (UTC+3), sa'aatii malee */
export const todayAddis = (now = new Date()) => { const d = new Date(now.getTime() + ADDIS_MS); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); };

/** Ji'a bara baajataa ammaa (1..12) kalaandara Itoophiyaa irraa; Phaagumeen ji'a isa dura (Hagayya) keessa jira */
export function fiscalMonthNo(fy: FY, today = todayAddis()): number | null {
  const start = parseDate(fy.startDate), end = parseDate(fy.endDate);
  if (!start || !end) return null;
  if (today < start) return 1;
  if (today > end) return 12;
  const [sy, sm, sd] = gregToEth(start), [ty, tm, td] = gregToEth(today);
  const idx = (m: number) => Math.min(m, 12) - 1;
  let n = ty * 12 + idx(tm) - (sy * 12 + idx(sm));
  if (tm <= 12 && td < sd) n -= 1;
  return Math.max(1, Math.min(12, n + 1));
}

/** Yeroo ammaa. Gosa yeroo ji'aan walsimu (12, 6, 4, 3, 2, 1 waggaatti) ji'a Itoophiyaa irraa; kan biroo (fkn torban) guyyaa irraa. */
export function currentPeriodNo(fy: FY, pt: PT, today = todayAddis()): number {
  if (12 % pt.periodsPerYear === 0) {
    const m = fiscalMonthNo(fy, today);
    if (m !== null) return Math.floor(((m - 1) * pt.periodsPerYear) / 12) + 1;
  }
  const start = parseDate(fy.startDate), end = parseDate(fy.endDate);
  if (!start || !end) return 1;
  const total = Math.round((end.getTime() - start.getTime()) / DAY) + 1;
  const elapsed = Math.floor((today.getTime() - start.getTime()) / DAY);
  if (total <= 0 || elapsed < 0) return 1;
  return Math.max(1, Math.min(pt.periodsPerYear, Math.floor((elapsed * pt.periodsPerYear) / total) + 1));
}

/** Bara baajataa durtii: kan har'a of keessaa qabu; yoo hin jiru, kan 'ammaa' jedhame; achiis kan guyyaa har'aatti dhihoo ta'e. */
export function defaultFy<T extends Pick<FY, "startDate" | "endDate" | "isCurrent">>(fys: T[], today = todayAddis()): T | null {
  const t = today.getTime();
  const range = (f: T) => [parseDate(f.startDate)?.getTime(), parseDate(f.endDate)?.getTime()] as const;
  const inside = fys.find((f) => { const [a, b] = range(f); return a !== undefined && b !== undefined && a <= t && t <= b; });
  if (inside) return inside;
  const cur = fys.find((f) => f.isCurrent);
  if (cur) return cur;
  const dist = (f: T) => { const [a, b] = range(f); return a === undefined || b === undefined ? Infinity : t < a ? a - t : t - b; };
  return [...fys].sort((x, y) => dist(x) - dist(y))[0] ?? null;
}

/** Gosa yeroo durtii: Ji'a (12 waggaatti); yoo hin jiru, giddugaleessa */
export function defaultPt<T extends Pick<PT, "periodsPerYear">>(pts: T[]): T | null {
  if (!pts.length) return null;
  return pts.find((p) => p.periodsPerYear === 12) ?? [...pts].sort((a, b) => a.periodsPerYear - b.periodsPerYear)[Math.floor(pts.length / 2)];
}

/** Cookie yeroo fayyadamaan filate (browser cufamu hanga ta'etti qofa jiraata) */
export const PERIOD_COOKIE = "kpi_period";
async function savedPeriod(): Promise<SP> {
  try {
    const v = (await cookies()).get(PERIOD_COOKIE)?.value;
    if (!v) return {};
    const o = JSON.parse(decodeURIComponent(v));
    const out: SP = {};
    for (const k of ["fy", "pt", "pno"]) if (/^\d+$/.test(String(o?.[k] ?? ""))) out[k] = String(o[k]);
    return out;
  } catch { return {}; }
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

/** Filannoo bara/gosa yeroo/lakk. yeroo. Durtii: ji'a ammaa (bara har'a of keessaa qabu, gosa yeroo Ji'a).
 *  Fayyadamaan yoo jijjiire: URL irraa, yookaan filannoo isaa dhumaa (cookie) fayyadama. */
export async function selection(sp: SP): Promise<Selection> {
  const fys = await prisma.fiscalYear.findMany({ orderBy: { label: "desc" } });
  const pts = (await prisma.periodType.findMany({
    where: { active: true }, orderBy: [{ sort: "asc" }, { id: "asc" }],
    include: { names: { select: { number: true, name: true } } },
  })) as PT[];
  // URL irratti fy/pt/pno tokkollee yoo hin jiru, filannoo fayyadamaa dhumaa fayyadami
  if (!["fy", "pt", "pno"].some((k) => one(sp, k))) sp = { ...sp, ...(await savedPeriod()) };
  const fyId = int(sp, "fy");
  const fy = fys.find((f) => f.id === fyId) ?? defaultFy(fys);
  const ptId = int(sp, "pt");
  const pt = pts.find((p) => p.id === ptId) ?? defaultPt(pts);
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
