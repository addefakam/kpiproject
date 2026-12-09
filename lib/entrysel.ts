// Filannoo fuula galtee: Damee tokko (dirqama), Aanaa tokko yookaan "Aanaalee hunda" (matrix), Bara + Yeroo.
import { scope, type CurrentUser } from "./auth";
import { selection, int, one, type SP } from "./period";
import { loadLocks } from "./locks";
import { weekCfg, weeklyFor, openMonth } from "./weekly";
import { compute } from "./calc";
import { sectorsFor, locationsFor } from "./view";

/** Gatii URL "Aanaalee hunda" (KPI × Aanaa matrix) */
export const ALL_LOC = "all";

export async function entrySelection(sp: SP, u: CurrentUser) {
  const sel = await selection(sp);
  // Galtee torbanaa: yeroon URL irratti hin filatamne yoo ta'e ji'a banaa (ji'a cufame dhumaa booda) agarsiisi
  const cfg = await weekCfg();
  const weekly = weeklyFor(cfg, sel.pt);
  if (weekly && sel.fy && sel.pt && !one(sp, "pno")) {
    const om = openMonth(await loadLocks(sel.fy.id), sel.pt);
    if (om) sel.pno = om;
  }
  const [locations, sectors] = await Promise.all([locationsFor(u, false), sectorsFor(u, false)]);
  // Aanaalee hunda: aanaan lamaa ol yoo daangaa fayyadamaa keessa jiraate qofa
  const allLoc = locations.length > 1 && sp.location === ALL_LOC;
  let locId = allLoc ? null : int(sp, "location");
  if (!allLoc && !locations.some((l) => l.id === locId)) locId = locations[0]?.id ?? null;
  // Damee tokko yeroo hunda filatama (galtee Damee tokkoon al tokkoon guutama)
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors[0]?.id ?? null;
  const [sc, sl, kw] = scope(u);
  const ready = !!(sel.fy && sel.pt && (locId || allLoc) && sectorId);
  const opts = { locationId: locId, scopeLocation: sl, scopeSector: sc, scopeKpi: kw };
  const load = () => (ready ? compute(sel.fy!, sel.pt!, sel.pno, { ...opts, sectorId }) : Promise.resolve([]));
  /** Damee hunda (filannoo Damee irratti lakkoofsa guutamee agarsiisuuf) */
  const loadAllSectors = () => (ready ? compute(sel.fy!, sel.pt!, sel.pno, opts) : Promise.resolve([]));
  return { sel, locations, sectors, locId, allLoc, sectorId, load, loadAllSectors, cfg, weekly };
}
