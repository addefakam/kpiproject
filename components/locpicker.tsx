// Filannoo "Aanaalee gabaasan" KPI tokkoo: sadarkaa gabaasaa (radio) + aanaalee (checkbox).
// Filannoon kun KPI kun aanaa kam irraa akka gabaafamu murteessa: Karoora Waggaa, Galtee Daataa,
// Mirkaneessa, Gabaasa fi Galchii Excel keessatti aanaalee filataman qofatu mul'ata/fudhatama.
import type { TFn } from "@/lib/i18n";
import wbMap from "@/seed/workbook_map.json";

type Loc = { id: number; name: string; active?: boolean; level: { code: string; name: string } | null };

export function LocationPicker({ t, locations, chosen, withData }: { t: TFn; locations: Loc[]; chosen: Set<number>; withData?: Set<number> }) {
  const levels = (wbMap as any).reporting_levels as Record<string, string[]> | undefined;
  const opts = Object.entries(levels ?? {}).filter(([, codes]) => locations.some((l) => l.level && codes.includes(l.level.code)));
  // radio filatame: sadarkaa filannoo amma jiruun walsimu
  const sig = (ids: number[]) => [...ids].sort((a, b) => a - b).join(",");
  const cur = sig([...chosen]);
  const match = opts.find(([, codes]) => sig(locations.filter((l) => l.active !== false && l.level && codes.includes(l.level.code)).map((l) => l.id)) === cur)?.[0];
  return (
    <fieldset className="locpick"><legend>{t("f.locations")}</legend>
      <p className="small">{t("hint.locations")}</p>
      <p className="small muted">{t("hint.locations_effect")}</p>
      {opts.length ? (
        <div className="locpick-levels">
          <b className="small">{t("loc.level_pick")}</b>
          {opts.map(([name, codes]) => (
            <label key={name} className="chk"><input type="radio" name="_level" value={name} data-pickset=".kloc" data-levels={codes.join(",")} defaultChecked={match === name} /> {name}</label>
          ))}
          <label className="chk"><input type="radio" name="_level" value="" data-pickset="" defaultChecked={!match} /> {t("loc.level_custom")}</label>
        </div>
      ) : null}
      <div className="locpick-list">
        {locations.map((l) => (
          <label key={l.id} className="chk">
            <input type="checkbox" className="kloc" name="locations" value={l.id} data-level={l.level?.code ?? ""} defaultChecked={chosen.has(l.id)} />
            {" "}{l.name} <small className="muted">({l.level?.name ?? ""})</small>
            {withData?.has(l.id) ? <small className="muted"> · {t("loc.has_data")}</small> : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
