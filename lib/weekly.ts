// Galtee torbanaa (Torban 1..4) fi cufaa ji'aa: qindaa'ina, daataa torbanootaa, ji'a banaa fi herrega Raawwii ji'aa.
// Cufaan ji'aa cufaa daataa (DataLock) Ji'a guutuu (Damee/Aanaa hunda) dha: bulchaan cufa/bana, fayyadamaan kan biraa hin jijjiiru.
// Raawwiin ji'aa yeroo torbanni galfamu hunda ofumaan haaromfama; kanaaf Gabaasni yeroo hunda daataa hanga ammaa (cufaa dura
// torbanoota galfaman, cufaa booda daataa hanga cufaatti galfame) fayyadama.
import prisma from "./prisma";
import { getSettings } from "./settings";
import { periodLock, type Locks } from "./locks";
import { fiscalMonthNo, todayAddis, gregToEth, type FY, type PT } from "./period";
import { monthFromWeeks, weekMode, type WV, type WeekVal } from "./weekcalc";
import { audit } from "./audit";

export type WeekCfg = { on: boolean; count: number; visible: number[] };

export async function weekCfg(): Promise<WeekCfg> {
  const s = await getSettings();
  const count = Math.max(1, Math.min(5, parseInt(s["weekly_count"] ?? "4", 10) || 4));
  const raw = (s["weekly_visible"] ?? "").trim();
  const visible = raw === "" ? [] : [...new Set(raw.split(",").map((x) => parseInt(x.trim(), 10)).filter((n) => n >= 1 && n <= count))].sort((a, b) => a - b);
  return { on: (s["weekly_entry"] ?? "0") === "1", count, visible };
}

/** Galteen torbanaan gosa yeroo kanaaf ni hojjeta? (Ji'a qofa) */
export const weeklyFor = (cfg: WeekCfg, pt: Pick<PT, "periodsPerYear"> | null) => !!pt && cfg.on && pt.periodsPerYear === 12;

/** Torbanoota fayyadamaan kun arguu/galchuu danda'u: bulchaan hunda, kan biraa kan bulchaan agarsiise qofa */
export const weeksFor = (cfg: WeekCfg, admin: boolean) => (admin ? Array.from({ length: cfg.count }, (_, i) => i + 1) : cfg.visible);

/** Ji'a banaa: ji'a cufame dhumaa booda kan jiru. Ji'i tokkollee yoo hin cufamne: null (ji'a kalaandaraa fayyadami). */
export function openMonth(locks: Locks, pt: Pick<PT, "id" | "periodsPerYear">): number | null {
  let max = 0;
  for (let n = 1; n <= pt.periodsPerYear; n++) if (periodLock(locks, pt.id, n)) max = n;
  return max ? Math.min(max + 1, pt.periodsPerYear) : null;
}

/** Torban durtii: ji'a kalaandaraa ammaa yoo ta'e guyyaa irraa (1–7 → 1, 8–14 → 2, ...); yoo kanaa miti torban dhumaa */
export function defaultWeek(fy: FY, pno: number, weeks: number[], count: number, today = todayAddis()): number | null {
  if (!weeks.length) return null;
  let w = count;
  if (fiscalMonthNo(fy, today) === pno) w = Math.min(count, Math.floor((gregToEth(today)[2] - 1) / 7) + 1);
  return [...weeks].reverse().find((x) => x <= w) ?? weeks[0];
}

const key = (kpiId: number, locationId: number) => kpiId + ":" + locationId;

/** Torbanoota ji'a tokkoo: kpi:aanaa → [torban] */
export async function loadWeeks(fyId: number, ptId: number, pno: number, locationId?: number | null) {
  const rows = await prisma.weekEntry.findMany({ where: { fyId, periodTypeId: ptId, periodNo: pno, ...(locationId ? { locationId } : {}) }, orderBy: { week: "asc" } });
  const m = new Map<string, WeekVal[]>();
  for (const r of rows) {
    const k = key(r.kpiId, r.locationId);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push({ week: r.week, actual: r.actual, male: r.male, female: r.female });
  }
  return m;
}

/** Raawwii hanga ji'a darbee: ji'a pno dura kan dhumaa Raawwii qabu (kpi:aanaa → gatii) */
export async function prevToDate(fyId: number, ptId: number, pno: number, locationId?: number | null, kpiId?: number | null) {
  const rows = await prisma.entry.findMany({
    where: { fyId, periodTypeId: ptId, periodNo: { lt: pno }, actual: { not: null }, ...(locationId ? { locationId } : {}), ...(kpiId ? { kpiId } : {}) },
    orderBy: { periodNo: "desc" }, select: { kpiId: true, locationId: true, actual: true, male: true, female: true },
  });
  const m = new Map<string, WV>();
  for (const r of rows) { const k = key(r.kpiId, r.locationId); if (!m.has(k)) m.set(k, { actual: r.actual, male: r.male, female: r.female }); }
  // Ji'a jijjiirraa: gatiin ji'aa duraanii ji'a kanaa (fkn. 964) ka'umsa torbanootaa ta'a (964 + torbanoota)
  for (const [k, v] of await switchBase(fyId, ptId, pno, locationId, kpiId)) m.set(k, v);
  return m;
}

/** Ji'a jijjiirraa: KPI/aanaa ji'a kana gatii ji'aa duraanii (torban malee) qabu fi ji'a darbe torbanni hin galfamne.
 *  Ka'umsi torbanootaa gatii duraanii sana (yookaan cufaa booda base* kuufame) ta'a. */
export async function switchBase(fyId: number, ptId: number, pno: number, locationId?: number | null, kpiId?: number | null) {
  const f = { fyId, periodTypeId: ptId, ...(locationId ? { locationId } : {}), ...(kpiId ? { kpiId } : {}) };
  const cur = await prisma.entry.findMany({
    where: { ...f, periodNo: pno, OR: [{ baseActual: { not: null } }, { weekly: false, actual: { not: null } }] },
    select: { kpiId: true, locationId: true, actual: true, male: true, female: true, weekly: true, baseActual: true, baseMale: true, baseFemale: true },
  });
  const m = new Map<string, WV>();
  if (!cur.length) return m;
  const prevWeeks = new Set((await prisma.weekEntry.findMany({ where: { ...f, periodNo: pno - 1 }, select: { kpiId: true, locationId: true } })).map((w) => key(w.kpiId, w.locationId)));
  for (const e of cur) {
    const k = key(e.kpiId, e.locationId);
    if (e.baseActual !== null) m.set(k, { actual: e.baseActual, male: e.baseMale, female: e.baseFemale });
    else if (!e.weekly && !prevWeeks.has(k)) m.set(k, { actual: e.actual, male: e.male, female: e.female });
  }
  return m;
}

export async function kpiWeekInfo(kpiId: number) {
  const k = await prisma.kpi.findUnique({ where: { id: kpiId }, include: { unit: true, direction: true, aggregation: true } });
  if (!k) return null;
  return { mode: weekMode({ unit: k.unit?.name ?? null, higherIsBetter: k.direction ? k.direction.higherIsBetter : true, aggKind: k.aggregation?.kind ?? "sum" }), split: k.genderSplit };
}

/**
 * Raawwiin ji'a tokkoo yoo jijjiirame, ji'oota itti aanan kan torbanoota qaban (KPI "sum") Raawwii Hanga Ammaa
 * isaanii irra deebi'anii herregu (ji'a torbanni hin galfamne irratti ni dhaabata: gatiin isaa kallattiin galfame).
 */
export async function rollForward(userId: number | null, fy: Pick<FY, "id">, pt: Pick<PT, "id" | "periodsPerYear">, fromPno: number, kpiId: number, locationId: number) {
  if (pt.periodsPerYear !== 12 || fromPno > pt.periodsPerYear) return;
  // Galteen torbanaa yoo dhaabbate (galtee ji'aa): gatiin ji'oota itti aananii torbanoota irraa hin herregamu
  if (!(await weekCfg()).on) return;
  const first = await prisma.weekEntry.findFirst({ where: { fyId: fy.id, periodTypeId: pt.id, periodNo: fromPno, kpiId, locationId }, select: { id: true } });
  if (!first) return;
  const info = await kpiWeekInfo(kpiId);
  if (!info || info.mode !== "sum") return;
  for (let pno = fromPno; pno <= pt.periodsPerYear; pno++) {
    const weeks = (await loadWeeks(fy.id, pt.id, pno, locationId)).get(key(kpiId, locationId)) ?? [];
    const prev = (await prevToDate(fy.id, pt.id, pno, locationId, kpiId)).get(key(kpiId, locationId)) ?? null;
    const v = monthFromWeeks("sum", weeks, prev, info.split);
    if (!v) return;
    const e = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, locationId, kpiId } } });
    // gatii ji'aa duraanii (cufaa dura): hin jijjiiramu; ji'oonni booda isa irraa ka'u
    if (e && !e.weekly && e.actual !== null) return;
    if (e && e.actual === v.actual && e.male === v.male && e.female === v.female) continue;
    if (e) {
      await prisma.entry.update({ where: { id: e.id }, data: { ...v, weekly: true, updatedBy: userId, updatedAt: new Date(), version: { increment: 1 } } });
      await audit("entry_update", userId, "entry", e.id, { old: { actual: e.actual, male: e.male, female: e.female }, new: v, weekly_roll: true });
    } else {
      const n = await prisma.entry.create({ data: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, locationId, kpiId, ...v, weekly: true, status: "draft", createdBy: userId, updatedBy: userId, updatedAt: new Date() } });
      await audit("entry_create", userId, "entry", n.id, { ...v, weekly_roll: true });
    }
  }
}

/**
 * Cufaa ji'aa: gatii ji'aa duraanii (kallattiin galfame) qabu kan torbanoota qabu hundaaf Raawwii ji'aa torbanoota irraa
 * herregi (ida'ama / torban dhumaa), achiis ji'oota itti aanan haaromsi. Gatiin duraanii audit keessatti hafa.
 */
export async function finalizeMonth(userId: number, fy: Pick<FY, "id">, pt: Pick<PT, "id" | "periodsPerYear">, pno: number) {
  if (pt.periodsPerYear !== 12) return 0;
  const weeks = await loadWeeks(fy.id, pt.id, pno);
  const prev = await prevToDate(fy.id, pt.id, pno);
  let n = 0;
  for (const [k, ws] of weeks) {
    const [kpiId, locationId] = k.split(":").map(Number);
    const e = await prisma.entry.findUnique({ where: { fyId_periodTypeId_periodNo_locationId_kpiId: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, locationId, kpiId } } });
    if (!e || e.weekly) continue;
    const info = await kpiWeekInfo(kpiId);
    if (!info) continue;
    const v = monthFromWeeks(info.mode, ws, prev.get(k) ?? null, info.split);
    if (!v) continue;
    // ji'a jijjiirraa: ka'umsa (gatii duraanii) kuusi
    const sw = info.mode === "sum" && !(await prisma.weekEntry.findFirst({ where: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno - 1, kpiId, locationId }, select: { id: true } }));
    const base = sw ? { baseActual: e.actual, baseMale: e.male, baseFemale: e.female } : {};
    await prisma.entry.update({ where: { id: e.id }, data: { ...v, ...base, weekly: true, updatedBy: userId, updatedAt: new Date(), version: { increment: 1 } } });
    await audit("entry_update", userId, "entry", e.id, { old: { actual: e.actual, male: e.male, female: e.female }, new: v, month_close: true });
    await rollForward(userId, fy, pt, pno + 1, kpiId, locationId);
    n++;
  }
  return n;
}

/**
 * Ji'a cufame irra deebi'anii banuu: ji'a cufuun dura haala isaatti deebisi. Galtee cufaa ji'aatiin gatiin ji'aa duraanii
 * isaa bakka bu'e (audit "month_close") gatii duraanii sanatti deebi'a (weekly = false); torbanoonni akkuma jiranitti
 * hafu; ji'oonni itti aanan ofumaan haaromfamu. Audit irraa dubbifama, kanaaf ji'a duraan cufame illee ni deebi'a.
 */
export async function reopenMonth(userId: number, fy: Pick<FY, "id">, pt: Pick<PT, "id" | "periodsPerYear">, pno: number) {
  if (pt.periodsPerYear !== 12) return 0;
  const entries = await prisma.entry.findMany({ where: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, weekly: true } });
  let n = 0;
  for (const e of entries) {
    // gocha cufaa/banaa dhumaa galtee kanaa: cufaa yoo ta'e qofa deebisi
    const last = await prisma.audit.findFirst({
      where: { action: "entry_update", tableName: "entry", rowId: e.id, OR: [{ detail: { contains: '"month_close":true' } }, { detail: { contains: '"month_reopen":true' } }] },
      orderBy: { id: "desc" },
    });
    if (!last?.detail || !last.detail.includes('"month_close":true')) continue;
    let old: { actual?: number | null; male?: number | null; female?: number | null } | null = null;
    try { old = JSON.parse(last.detail).old ?? null; } catch { /* */ }
    if (!old || old.actual === undefined || old.actual === null) continue;
    const v = { actual: old.actual ?? null, male: old.male ?? null, female: old.female ?? null };
    await prisma.entry.update({ where: { id: e.id }, data: { ...v, weekly: false, baseActual: null, baseMale: null, baseFemale: null, updatedBy: userId, updatedAt: new Date(), version: { increment: 1 } } });
    await audit("entry_update", userId, "entry", e.id, { old: { actual: e.actual, male: e.male, female: e.female }, new: v, month_reopen: true });
    await rollForward(userId, fy, pt, pno + 1, e.kpiId, e.locationId);
    n++;
  }
  return n;
}
