// Seerota hojii: eenyu maal gulaaluu danda'a, karoora/galtee olkaa'uu, erguu.
import prisma from "./prisma";
import { audit } from "./audit";
import { can, type CurrentUser } from "./auth";
import { setting } from "./settings";
import type { FY, PT } from "./period";
import type { Row } from "./calc";
import { entryLockedFor, loadLocks, entryLock, planLockedFor } from "./locks";
import { rollForward } from "./weekly";

export async function editable(u: CurrentUser, status: string | null, fy: FY | null) {
  if (!fy || fy.locked || !can(u, "canEnter")) return false;
  if (status === null || status === "draft" || status === "returned") return true;
  // galtee ergame: bulchaa (mirkaneessaa) qofatu gulaala
  if (status === "submitted") return u.role.canAdmin;
  if (status === "approved") return u.role.canAdmin || (await setting("allow_edit_after_approval", "0")) === "1";
  return false;
}

export function planEditable(u: CurrentUser, fy: FY | null) {
  if (!fy || fy.locked || !can(u, "canEnter")) return false;
  return !fy.plansLocked || u.role.canAdmin;
}

export async function requiredCommentCodes() {
  return (await setting("comment_required_rules", "")).split(",").map((s) => s.trim()).filter(Boolean);
}

/** baseline: undefined = hin tuqin (KPI Ol, galchii, AI); null/lakkoofsa = Ka'umsa KPI Gadi jijjiiri */
export async function upsertPlan(u: CurrentUser, fyId: number, locationId: number, kpiId: number, value: number | null, baseline?: number | null) {
  // Cufaa Damee/KPI: fayyadamaa bulchaa hin taaneef karaa kamiinuu (fuula, galchii, Gaaffii AI) hin jijjiiramu
  if (await planLockedFor(u, fyId, kpiId)) return false;
  const old = await prisma.plan.findUnique({ where: { fyId_locationId_kpiId: { fyId, locationId, kpiId } } });
  const setBase = baseline !== undefined;
  if (old) {
    if (old.annualPlan === value && (!setBase || old.baseline === baseline)) return false;
    await prisma.plan.update({ where: { id: old.id }, data: { annualPlan: value, ...(setBase ? { baseline } : {}), updatedBy: u.id, updatedAt: new Date() } });
    await audit("plan_update", u.id, "plan", old.id, { old: old.annualPlan, new: value, ...(setBase && old.baseline !== baseline ? { baseline_old: old.baseline, baseline_new: baseline } : {}) });
    return true;
  }
  if (value === null && (baseline ?? null) === null) return false;
  const p = await prisma.plan.create({ data: { fyId, locationId, kpiId, annualPlan: value, baseline: baseline ?? null, updatedBy: u.id, updatedAt: new Date() } });
  await audit("plan_create", u.id, "plan", p.id, { new: value, ...(setBase ? { baseline } : {}) });
  return true;
}

export type EntryVals = { planOverride: number | null; actual: number | null; male: number | null; female: number | null; comment: string | null };
const FIELDS = ["planOverride", "actual", "male", "female", "comment"] as const;
type ExistingEntry = Awaited<ReturnType<typeof prisma.entry.findUnique>>;

/** Galtee haaraa uumi yookaan jijjiiri. true = jijjiirameera. */
/** weekly: true = gatiin torbanoota irraa herregame (Galtee torbanaa); false = gatii ji'aa kallattiin (galchii Excel, AI, galtee ji'aa) */
export async function upsertEntry(u: CurrentUser, fy: FY, pt: PT, pno: number, locationId: number, kpiId: number, vals: EntryVals, existing: ExistingEntry, weekly = false) {
  // Cufaa Galtee (Bara + Yeroo, Damee/Aanaa): fayyadamaa bulchaa hin taaneef hin jijjiiramu
  if (await entryLockedFor(u, fy.id, pt.id, pno, locationId, kpiId)) return false;
  if (existing) {
    if (FIELDS.every((f) => (existing[f] ?? null) === (vals[f] ?? null)) && existing.weekly === weekly) return false;
    let status = existing.status;
    if (status === "approved" && !u.role.canAdmin) status = "draft";
    if (status === "returned") status = "draft";
    await prisma.entry.update({ where: { id: existing.id }, data: { ...vals, weekly, status, updatedBy: u.id, updatedAt: new Date(), version: { increment: 1 } } });
    await audit("entry_update", u.id, "entry", existing.id, { old: Object.fromEntries(FIELDS.map((f) => [f, existing[f]])), new: vals });
    // Galtee torbanaa: ji'oota itti aanan Raawwii Hanga Ammaa isaanii haaromsu
    if (existing.actual !== vals.actual || existing.male !== vals.male || existing.female !== vals.female) await rollForward(u.id, fy, pt, pno + 1, kpiId, locationId);
    return true;
  }
  if (FIELDS.every((f) => vals[f] === null || vals[f] === "")) return false;
  const e = await prisma.entry.create({
    data: { fyId: fy.id, periodTypeId: pt.id, periodNo: pno, locationId, kpiId, ...vals, weekly, status: "draft", createdBy: u.id, updatedBy: u.id, updatedAt: new Date() },
  });
  await audit("entry_create", u.id, "entry", e.id, vals);
  await rollForward(u.id, fy, pt, pno + 1, kpiId, locationId);
  return true;
}

/** Sarara qophaa'an ergi: [ergaman, kan yaada barbaadan] */
export async function submitRows(u: CurrentUser, rows: Row[], fy: FY, pt: { id: number }, pno: number): Promise<[number, Row[]]> {
  const need = await requiredCommentCodes();
  const locks = u.role.canAdmin ? null : await loadLocks(fy.id);
  let done = 0;
  const skipped: Row[] = [];
  for (const r of rows) {
    if (!r.entryId || !(r.status === "draft" || r.status === "returned") || r.actual === null) continue;
    if (!(await editable(u, r.status, fy))) continue;
    if (locks && entryLock(locks, pt.id, pno, r.sectorId, r.locationId)) continue;
    if (r.flags.some((f) => need.includes(f)) && !(r.comment ?? "").trim()) { skipped.push(r); continue; }
    await prisma.entry.update({ where: { id: r.entryId }, data: { status: "submitted", submittedBy: u.id, submittedAt: new Date(), returnReason: null } });
    await audit("entry_submit", u.id, "entry", r.entryId);
    done++;
  }
  return [done, skipped];
}
