// Gabaasa damee/aanaa: fuula fi Excel lamaanuu kana fayyadamu.
import type { CurrentUser } from "./auth";
import type { TFn } from "./i18n";
import { many, one, type SP } from "./period";
import { filters, computeF, subtitle, type Filters } from "./view";
import type { Group } from "./calc";

export async function reportData(sp: SP, u: CurrentUser, t: TFn) {
  const sel: Filters = await filters(sp, u, t);
  // Durtiin: Aanaadhaan, Damee hunda (mode=sector yoo ifatti filatame qofa Dameedhaan)
  const mode = one(sp, "mode") === "sector" ? "sector" : "location";
  let groups: Group[] = [], title = t("rep.title");
  // Dameelee filataman (filannoo baay'ee): daangaa fayyadamaa keessatti qofa
  const allowed = new Set(sel.sectors.map((x) => x.id));
  const raw = many(sp, "sector");
  let sectorIds = raw.includes("all") ? [...allowed] : [...new Set(raw.map(Number).filter((n) => allowed.has(n)))];
  if (mode === "sector") {
    // Durtii: damee hunda (akkuma Daashboordii), akka cuunfaan lamaan walsimuuf
    if (!sectorIds.length) sectorIds = [...allowed];
    const pick = new Set(sectorIds);
    sel.sectorId = sectorIds.length === 1 ? sectorIds[0] : null;
    groups = sectorIds.length === 1 ? await computeF(sel, { sectorId: sectorIds[0] }) : (await computeF(sel, {})).filter((g) => pick.has(g.sectorId));
    const names = sel.sectors.filter((x) => pick.has(x.id)).map((x) => x.name);
    const label = sectorIds.length > 1 && sectorIds.length === allowed.size ? t("rep.all_sectors")
      : names.length <= 3 ? names.join(", ") : t("rep.n_sectors", { n: names.length });
    title = t("rep.title_sector", { name: label });
  } else {
    if (!sel.locationId && sel.locations.length) sel.locationId = sel.locations[0].id;
    // sadarkaa aanaalee hunda keessatti herregachuuf
    groups = (await computeF(sel, { sectorId: sel.sectorId }))
      .map((g) => ({ ...g, rows: g.rows.filter((r) => r.locationId === sel.locationId) }))
      .filter((g) => g.rows.length);
    title = t("rep.title_location", { name: sel.locations.find((l) => l.id === sel.locationId)?.name ?? "" });
  }
  return { sel, mode: mode as "sector" | "location", sectorIds, groups, title, sub: await subtitle(sel, t) };
}
