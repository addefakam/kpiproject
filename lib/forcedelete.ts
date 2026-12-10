import prisma from "./prisma";

/** Haquu cimaa (bulchaa qofa, mirkaneessa booda): galmee bakka biraatti itti fayyadamaa jiru haquu.
 *  Waan itti hidhame: "del" = ni haqama, "unlink" = hidhamni ni kutama (null), galmeen ni hafa. */
export type Dep = { key: string; n: number; how: "del" | "unlink" };

const kpiData = (where: Record<string, unknown>) =>
  Promise.all([
    prisma.plan.count({ where: { kpi: where } }),
    prisma.entry.count({ where: { kpi: where } }),
    prisma.weekEntry.count({ where: { kpi: where } }),
  ]);

/** Waan galmee kana haquun tuqu: lakkoofsa gosa gosaan (0 kan ta'e hin galu) */
export async function dependents(table: string, id: number): Promise<Dep[]> {
  const out: Dep[] = [];
  const add = (key: string, n: number, how: Dep["how"]) => { if (n) out.push({ key, n, how }); };
  switch (table) {
    case "kpi": {
      const [p, e, w] = await Promise.all([prisma.plan.count({ where: { kpiId: id } }), prisma.entry.count({ where: { kpiId: id } }), prisma.weekEntry.count({ where: { kpiId: id } })]);
      add("fdel.plans", p, "del"); add("fdel.entries", e, "del"); add("fdel.weeks", w, "del");
      break;
    }
    case "location": {
      const [p, e, w, u] = await Promise.all([prisma.plan.count({ where: { locationId: id } }), prisma.entry.count({ where: { locationId: id } }), prisma.weekEntry.count({ where: { locationId: id } }), prisma.user.count({ where: { locationId: id } })]);
      add("fdel.plans", p, "del"); add("fdel.entries", e, "del"); add("fdel.weeks", w, "del"); add("fdel.users", u, "unlink");
      break;
    }
    case "location_level":
      add("fdel.locations", await prisma.location.count({ where: { levelId: id } }), "unlink");
      break;
    case "sector": {
      const [k, [p, e, w], u] = await Promise.all([prisma.kpi.count({ where: { sectorId: id } }), kpiData({ sectorId: id }), prisma.user.count({ where: { sectorId: id } })]);
      add("fdel.kpis", k, "del"); add("fdel.plans", p, "del"); add("fdel.entries", e, "del"); add("fdel.weeks", w, "del"); add("fdel.users", u, "unlink");
      break;
    }
    case "unit": add("fdel.kpis", await prisma.kpi.count({ where: { unitId: id } }), "unlink"); break;
    case "direction": add("fdel.kpis", await prisma.kpi.count({ where: { directionId: id } }), "unlink"); break;
    case "plan_method": add("fdel.kpis", await prisma.kpi.count({ where: { planMethodId: id } }), "unlink"); break;
    case "aggregation": add("fdel.kpis", await prisma.kpi.count({ where: { aggregationId: id } }), "unlink"); break;
    case "period_type": {
      const [e, w] = await Promise.all([prisma.entry.count({ where: { periodTypeId: id } }), prisma.weekEntry.count({ where: { periodTypeId: id } })]);
      add("fdel.entries", e, "del"); add("fdel.weeks", w, "del");
      break;
    }
    case "fiscal_year": {
      const [p, e, w] = await Promise.all([prisma.plan.count({ where: { fyId: id } }), prisma.entry.count({ where: { fyId: id } }), prisma.weekEntry.count({ where: { fyId: id } })]);
      add("fdel.plans", p, "del"); add("fdel.entries", e, "del"); add("fdel.weeks", w, "del");
      break;
    }
    case "role":
      add("fdel.users", await prisma.user.count({ where: { roleId: id } }), "del");
      break;
  }
  return out;
}

/** Galmee fi waan itti hidhame hunda transaction tokko keessatti haqa. Fayyadamaa ammaa (selfId) gonkumaa hin haqu. */
export async function forceDelete(table: string, id: number, selfId: number): Promise<"ok" | "self"> {
  const kpiWipe = (where: Record<string, unknown>) => [
    prisma.weekEntry.deleteMany({ where: { kpi: where } }),
    prisma.entry.deleteMany({ where: { kpi: where } }),
    prisma.plan.deleteMany({ where: { kpi: where } }),
    prisma.dataLock.deleteMany({ where: { kpi: where } }),
    prisma.kpiLocation.deleteMany({ where: { kpi: where } }),
  ];
  switch (table) {
    case "kpi":
      await prisma.$transaction([...kpiWipe({ id }), prisma.kpi.delete({ where: { id } })]);
      break;
    case "location":
      await prisma.$transaction([
        prisma.weekEntry.deleteMany({ where: { locationId: id } }),
        prisma.entry.deleteMany({ where: { locationId: id } }),
        prisma.plan.deleteMany({ where: { locationId: id } }),
        prisma.user.updateMany({ where: { locationId: id }, data: { locationId: null } }),
        prisma.location.delete({ where: { id } }),
      ]);
      break;
    case "location_level":
      await prisma.$transaction([prisma.location.updateMany({ where: { levelId: id }, data: { levelId: null } }), prisma.locationLevel.delete({ where: { id } })]);
      break;
    case "sector":
      await prisma.$transaction([
        ...kpiWipe({ sectorId: id }),
        prisma.kpi.deleteMany({ where: { sectorId: id } }),
        prisma.user.updateMany({ where: { sectorId: id }, data: { sectorId: null } }),
        prisma.sector.delete({ where: { id } }),
      ]);
      break;
    case "unit":
      await prisma.$transaction([prisma.kpi.updateMany({ where: { unitId: id }, data: { unitId: null } }), prisma.unit.delete({ where: { id } })]);
      break;
    case "direction":
      await prisma.$transaction([prisma.kpi.updateMany({ where: { directionId: id }, data: { directionId: null } }), prisma.direction.delete({ where: { id } })]);
      break;
    case "plan_method":
      await prisma.$transaction([prisma.kpi.updateMany({ where: { planMethodId: id }, data: { planMethodId: null } }), prisma.planMethod.delete({ where: { id } })]);
      break;
    case "aggregation":
      await prisma.$transaction([prisma.kpi.updateMany({ where: { aggregationId: id }, data: { aggregationId: null } }), prisma.aggregation.delete({ where: { id } })]);
      break;
    case "period_type":
      await prisma.$transaction([
        prisma.weekEntry.deleteMany({ where: { periodTypeId: id } }),
        prisma.entry.deleteMany({ where: { periodTypeId: id } }),
        prisma.periodType.delete({ where: { id } }),
      ]);
      break;
    case "fiscal_year":
      await prisma.$transaction([
        prisma.entry.deleteMany({ where: { fyId: id } }),
        prisma.plan.deleteMany({ where: { fyId: id } }),
        prisma.fiscalYear.delete({ where: { id } }),
      ]);
      break;
    case "role":
      if (await prisma.user.count({ where: { roleId: id, id: selfId } })) return "self";
      await prisma.$transaction([prisma.user.deleteMany({ where: { roleId: id } }), prisma.role.delete({ where: { id } })]);
      break;
    default:
      throw new Error("unsupported");
  }
  return "ok";
}
