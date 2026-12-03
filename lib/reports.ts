// Gabaasa damee/aanaa: fuula fi Excel lamaanuu kana fayyadamu.
import type { CurrentUser } from "./auth";
import type { TFn } from "./i18n";
import { one, type SP } from "./period";
import { filters, computeF, subtitle, type Filters } from "./view";
import type { Group } from "./calc";

export async function reportData(sp: SP, u: CurrentUser, t: TFn) {
  const sel: Filters = await filters(sp, u, t);
  const mode = one(sp, "mode") === "location" ? "location" : "sector";
  let groups: Group[] = [], title = t("rep.title");
  if (mode === "sector") {
    if (!sel.sectorId && sel.sectors.length) sel.sectorId = sel.sectors[0].id;
    groups = await computeF(sel, { sectorId: sel.sectorId });
    title = t("rep.title_sector", { name: sel.sectors.find((s) => s.id === sel.sectorId)?.name ?? "" });
  } else {
    if (!sel.locationId && sel.locations.length) sel.locationId = sel.locations[0].id;
    // sadarkaa aanaalee hunda keessatti herregachuuf
    groups = (await computeF(sel, { sectorId: sel.sectorId }))
      .map((g) => ({ ...g, rows: g.rows.filter((r) => r.locationId === sel.locationId) }))
      .filter((g) => g.rows.length);
    title = t("rep.title_location", { name: sel.locations.find((l) => l.id === sel.locationId)?.name ?? "" });
  }
  return { sel, mode: mode as "sector" | "location", groups, title, sub: await subtitle(sel, t) };
}
