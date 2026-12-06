// Filannoo fuula galtee: aanaa fi damee daangaa fayyadamaa keessaa
import { scope, type CurrentUser } from "./auth";
import { selection, int, type SP } from "./period";
import { compute } from "./calc";
import { sectorsFor, locationsFor } from "./view";

export async function entrySelection(sp: SP, u: CurrentUser) {
  const sel = await selection(sp);
  const [locations, sectors] = await Promise.all([locationsFor(u, false), sectorsFor(u, false)]);
  let locId = int(sp, "location");
  if (!locations.some((l) => l.id === locId)) locId = locations[0]?.id ?? null;
  let sectorId = int(sp, "sector");
  if (!sectors.some((s) => s.id === sectorId)) sectorId = sectors.length === 1 ? sectors[0].id : null;
  const [sc, , kw] = scope(u);
  const load = () => (sel.fy && sel.pt && locId ? compute(sel.fy, sel.pt, sel.pno, { sectorId, locationId: locId, scopeSector: sc, scopeKpi: kw }) : Promise.resolve([]));
  return { sel, locations, sectors, locId, sectorId, load };
}
