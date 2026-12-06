import prisma from "./prisma";
import type { KpiScope } from "./auth";

export async function kpiList(sectorId: number | null, term: string, kw: KpiScope = null) {
  const ks = await prisma.kpi.findMany({
    where: {
      ...(sectorId ? { sectorId } : {}),
      ...(kw ? { AND: [kw] } : {}),
      ...(term ? { OR: [{ code: { contains: term, mode: "insensitive" } }, { name: { contains: term, mode: "insensitive" } }] } : {}),
    },
    include: { sector: true, unit: true, direction: true, planMethod: true, aggregation: true, locations: { include: { location: true } } },
  });
  ks.sort((a, b) => a.sector.sort - b.sector.sort || a.sector.name.localeCompare(b.sector.name) || a.sort - b.sort || a.code.localeCompare(b.code));
  return ks.map((k) => ({
    ...k, sectorName: k.sector.name, unitName: k.unit?.name ?? null, directionName: k.direction?.name ?? null,
    planMethodName: k.planMethod?.name ?? null, aggregationName: k.aggregation?.name ?? null,
    locationNames: k.locations.map((l) => l.location).sort((a, b) => a.sort - b.sort).map((l) => l.name).join(", "),
  }));
}
