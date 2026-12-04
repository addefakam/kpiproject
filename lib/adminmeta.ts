// Ibsa tarreewwan bulchiinsaa: gabatee fi dirree. Maqaan agarsiisaa label 'tbl.<table>' fi 'f.<field_snake>' irraa dhufa.
export type FType = "text" | "int" | "float" | "bool" | "textarea" | "pct" | "color" | "date" | `ref:${string}` | `choice:${string}`;
export type TableMeta = { model: string; fields: [string, FType][]; order: Record<string, "asc" | "desc">[] };

export const TABLES: Record<string, TableMeta> = {
  location: { model: "location", fields: [["code", "text"], ["name", "text"], ["levelId", "ref:location_level"], ["aliases", "text"], ["sort", "int"], ["active", "bool"]], order: [{ sort: "asc" }, { id: "asc" }] },
  location_level: { model: "locationLevel", fields: [["code", "text"], ["name", "text"], ["sort", "int"]], order: [{ sort: "asc" }, { id: "asc" }] },
  sector: { model: "sector", fields: [["code", "text"], ["name", "text"], ["owner", "text"], ["aliases", "text"], ["sort", "int"], ["active", "bool"]], order: [{ sort: "asc" }, { id: "asc" }] },
  unit: { model: "unit", fields: [["name", "text"], ["sort", "int"], ["active", "bool"]], order: [{ sort: "asc" }, { id: "asc" }] },
  direction: { model: "direction", fields: [["name", "text"], ["higherIsBetter", "bool"], ["sort", "int"]], order: [{ sort: "asc" }, { id: "asc" }] },
  plan_method: { model: "planMethod", fields: [["name", "text"], ["kind", "choice:prorata,annual"], ["description", "textarea"], ["sort", "int"]], order: [{ sort: "asc" }, { id: "asc" }] },
  aggregation: { model: "aggregation", fields: [["name", "text"], ["kind", "choice:sum,avg,max,min"], ["sort", "int"]], order: [{ sort: "asc" }, { id: "asc" }] },
  period_type: { model: "periodType", fields: [["name", "text"], ["periodsPerYear", "int"], ["deadlineDays", "int"], ["sort", "int"], ["active", "bool"]], order: [{ sort: "asc" }, { id: "asc" }] },
  period_name: { model: "periodName", fields: [["periodTypeId", "ref:period_type"], ["number", "int"], ["name", "text"]], order: [{ periodTypeId: "asc" }, { number: "asc" }] },
  fiscal_year: { model: "fiscalYear", fields: [["label", "text"], ["startDate", "date"], ["endDate", "date"], ["isCurrent", "bool"], ["plansLocked", "bool"], ["locked", "bool"]], order: [{ label: "desc" }] },
  rating_band: { model: "ratingBand", fields: [["name", "text"], ["minPct", "pct"], ["color", "color"], ["sort", "int"]], order: [{ minPct: "desc" }] },
  check_rule: {
    model: "checkRule",
    fields: [["code", "text"], ["kind", "choice:unknown_kpi,unknown_location,plan_missing,actual_missing,over_plan,gender_mismatch,duplicate,decreased"],
      ["name", "text"], ["advice", "textarea"], ["param", "float"], ["sort", "int"], ["active", "bool"]],
    order: [{ sort: "asc" }, { id: "asc" }],
  },
  role: { model: "role", fields: [["name", "text"], ["canAdmin", "bool"], ["canEnter", "bool"], ["canApprove", "bool"], ["canImport", "bool"], ["canViewAll", "bool"], ["sort", "int"]], order: [{ sort: "asc" }, { id: "asc" }] },
};
export const REQUIRED = new Set(["code", "name", "label", "periodsPerYear", "minPct", "kind", "number", "periodTypeId"]);
/** Dirree label adda qaban (gabatee.dirree → furtuu label): KPI maqaa isaa "Agarsiistuu" jedhama */
export const LABEL_KEYS: Record<string, string> = { "kpi.name": "kpi_name", "sector.name": "sector_name" };
export const GROUPS: [string, string[]][] = [
  ["adm.grp_org", ["location", "location_level", "sector"]],
  ["adm.grp_kpi", ["unit", "direction", "plan_method", "aggregation"]],
  ["adm.grp_time", ["fiscal_year", "period_type", "period_name"]],
  ["adm.grp_rules", ["rating_band", "check_rule"]],
  ["adm.grp_access", ["role"]],
];
export const KPI_FIELDS: [string, FType][] = [["code", "text"], ["sectorId", "ref:sector"], ["name", "textarea"], ["unitId", "ref:unit"], ["directionId", "ref:direction"],
  ["planMethodId", "ref:plan_method"], ["aggregationId", "ref:aggregation"], ["genderSplit", "bool"], ["formula", "textarea"], ["dataSource", "text"],
  ["frequency", "text"], ["owner", "text"], ["notes", "textarea"], ["sort", "int"], ["active", "bool"]];
