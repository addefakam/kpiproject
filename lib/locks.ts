// Cufaa daataa: Karoora Waggaa (Damee / KPI) fi Galtee Daataa (Bara + Yeroo, Damee/Aanaa filannoo).
// Bulchaan cufaa hin dhorkamu (cufuu/banuu ni danda'a); fayyadamaa kan biraa qofaaf hojiirra oola.
// Mirkaneessi server irratti (workflow.ts, importer, Gaaffii AI) hunduu as irraa dubbisa.
import prisma from "./prisma";
import type { CurrentUser } from "./auth";

export type Lock = {
  id: number; kind: string; fyId: number; sectorId: number | null; kpiId: number | null;
  periodTypeId: number | null; periodNo: number | null; locationId: number | null;
  note: string | null; createdBy: number | null; createdAt: Date;
};

export type Locks = { plan: Lock[]; entry: Lock[] };

export async function loadLocks(fyId: number | null | undefined): Promise<Locks> {
  if (!fyId) return { plan: [], entry: [] };
  const rows = await prisma.dataLock.findMany({ where: { fyId }, orderBy: { id: "asc" } });
  return { plan: rows.filter((r) => r.kind === "plan"), entry: rows.filter((r) => r.kind === "entry") };
}

/** Cufaa karoora KPI tokkoo: cufaa KPI dursa, sana booda kan Damee */
export function planLock(l: Locks, kpi: { id: number; sectorId: number }): Lock | null {
  return l.plan.find((x) => x.kpiId === kpi.id) ?? l.plan.find((x) => x.kpiId === null && x.sectorId === kpi.sectorId) ?? null;
}

/** Cufaa galtee: yeroo (gosa + lakk.), damee fi aanaa; null = hunda */
export function entryLock(l: Locks, ptId: number, pno: number, sectorId: number, locationId: number): Lock | null {
  return l.entry.find((x) =>
    (x.periodTypeId === null || x.periodTypeId === ptId) && (x.periodNo === null || x.periodNo === pno) &&
    (x.sectorId === null || x.sectorId === sectorId) && (x.locationId === null || x.locationId === locationId)) ?? null;
}

/** Galteen yeroo kanaa (damee/aanaa hundaaf) guutummaatti cufameera? (Galtee irratti cufuu/banuu saffisaa) */
export function periodLock(l: Locks, ptId: number, pno: number): Lock | null {
  return l.entry.find((x) => x.periodTypeId === ptId && x.periodNo === pno && x.sectorId === null && x.locationId === null) ?? null;
}

/** Fayyadamaa kanaaf karoorri KPI kanaa cufameera? (bulchaa: false) */
export async function planLockedFor(u: CurrentUser, fyId: number, kpiId: number) {
  if (u.role.canAdmin) return false;
  const k = await prisma.kpi.findUnique({ where: { id: kpiId }, select: { id: true, sectorId: true } });
  if (!k) return false;
  return !!(await prisma.dataLock.findFirst({ where: { kind: "plan", fyId, OR: [{ kpiId }, { kpiId: null, sectorId: k.sectorId }] }, select: { id: true } }));
}

/** Fayyadamaa kanaaf galteen kun cufameera? (bulchaa: false) */
export async function entryLockedFor(u: CurrentUser, fyId: number, ptId: number, pno: number, locationId: number, kpiId: number) {
  if (u.role.canAdmin) return false;
  const k = await prisma.kpi.findUnique({ where: { id: kpiId }, select: { sectorId: true } });
  if (!k) return false;
  return !!(await prisma.dataLock.findFirst({
    where: {
      kind: "entry", fyId,
      AND: [
        { OR: [{ periodTypeId: null }, { periodTypeId: ptId }] }, { OR: [{ periodNo: null }, { periodNo: pno }] },
        { OR: [{ sectorId: null }, { sectorId: k.sectorId }] }, { OR: [{ locationId: null }, { locationId }] },
      ],
    },
    select: { id: true },
  }));
}

/** Kuusaa cufaa bara tokkoof (importer / AI: sarara baay'eef gaaffii tokko) */
export function lockCache() {
  const m = new Map<number, Promise<Locks>>();
  return (fyId: number) => { if (!m.has(fyId)) m.set(fyId, loadLocks(fyId)); return m.get(fyId)!; };
}
