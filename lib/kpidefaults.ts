// KPI haaraaf gatii durtii: foormulaa, madda daataa, yeroo gabaasaa fi abbaa qabeenyaa.
// Herregni % (lib/calc.ts) KPI hundaaf tokko dha; dirreen 'foormulaa' ibsa qofa. Kanaaf KPI haaraan
// ibsa KPI jiran irraa (baay'inaan fayyadamame) ofumaan argata, itti gaafatamaan immoo damee isaa; koodii keessatti gatiin hin galfamne.
import prisma from "./prisma";

const top = (vals: (string | null)[]): string | null => {
  const c = new Map<string, number>();
  for (const v of vals) if (v && v.trim()) c.set(v, (c.get(v) ?? 0) + 1);
  let best: string | null = null, n = 0;
  for (const [v, k] of c) if (k > n) { best = v; n = k; }
  return best;
};

export type KpiDefaults = { formula: string | null; dataSource: string | null; frequency: string | null; owner: string | null };

/** sectorId: damee KPI haaraa; locationIds: aanaalee filataman (madda daataa sadarkaa aanaa/KM irratti hundaa'a) */
export async function kpiDefaults(sectorId: number | null, locationIds: number[]): Promise<KpiDefaults> {
  const [kpis, locs, sector] = await Promise.all([
    prisma.kpi.findMany({ select: { sectorId: true, formula: true, dataSource: true, frequency: true, owner: true, locations: { select: { location: { select: { levelId: true } } } } } }),
    prisma.location.findMany({ where: { id: { in: locationIds } }, select: { levelId: true } }),
    sectorId ? prisma.sector.findUnique({ where: { id: sectorId }, select: { owner: true, name: true } }) : null,
  ]);
  const sig = (ids: (number | null)[]) => [...new Set(ids.map((x) => x ?? 0))].sort((a, b) => a - b).join(",");
  const mine = sig(locs.map((l) => l.levelId));
  const same = kpis.filter((k) => sig(k.locations.map((l) => l.location.levelId)) === mine);
  return {
    formula: top(kpis.map((k) => k.formula)),
    frequency: top(kpis.map((k) => k.frequency)),
    dataSource: top(same.map((k) => k.dataSource)) ?? top(kpis.map((k) => k.dataSource)),
    // Itti gaafatamaan KPI damee filatame dha (abbaa damee yoo galmeeffame, yoo hin jiraanne maqaa damee)
    owner: sector?.owner || sector?.name || null,
  };
}
