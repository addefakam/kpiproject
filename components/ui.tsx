// Qaamota UI waliinii (server). Barreeffamni hundi label irraa (t) dhufa.
import type { Band } from "@/lib/calc";
import type { TFn } from "@/lib/i18n";
import type { Selection } from "@/lib/period";
import type { Opt } from "@/lib/view";
import { fmtPct } from "@/lib/format";
import UserChip from "./userchip";

export function PeriodFilter({ sel, t, showStatus = true, showPeriod = true, status, statusOpts }: {
  sel: Selection; t: TFn; showStatus?: boolean; showPeriod?: boolean; status?: string; statusOpts?: [string, string][];
}) {
  return (
    <>
      <label>{t("flt.fy")}
        <select name="fy" className="autosubmit" defaultValue={sel.fy?.id}>
          {sel.fys.map((f) => <option key={f.id} value={f.id}>{f.label}{f.isCurrent ? " *" : ""}</option>)}
        </select>
      </label>
      {showPeriod && (
        <>
          <label>{t("flt.pt")}
            <select name="pt" className="autosubmit reset-pno" defaultValue={sel.pt?.id}>
              {sel.pts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>{t("flt.pno")}
            <select name="pno" className="autosubmit" defaultValue={sel.pno}>
              {sel.periodOpts.map(([n, l]) => <option key={n} value={n}>{l}</option>)}
            </select>
          </label>
        </>
      )}
      {showStatus && statusOpts && (
        <label>{t("flt.status")}
          <select name="status" className="autosubmit" defaultValue={status}>
            {statusOpts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      )}
    </>
  );
}

export function SelectF({ name, label, options, current, blank, blankValue = "" }: { name: string; label: string; options: Opt[]; current: number | string | null | undefined; blank?: string | null; blankValue?: string }) {
  return (
    <label>{label}
      <select name={name} className="autosubmit" defaultValue={current ?? blankValue}>
        {blank ? <option value={blankValue}>{blank}</option> : null}
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}

export const BandBadge = ({ b }: { b: Band | null | undefined }) =>
  b ? <span className="band" style={{ color: b.color, background: b.color + "1a", borderColor: b.color + "55" }}><i style={{ background: b.color }} />{b.name}</span> : null;

export const StatusBadge = ({ s, t }: { s: string | null | undefined; t: TFn }) =>
  s ? <span className={`st st-${s}`}>{t("status." + s)}</span> : <span className="st st-none">{t("status.none")}</span>;

export const Flags = ({ codes }: { codes: string[] }) => <>{codes.map((c) => <span key={c} className="flag" title={c}>{c}</span>)}</>;

/** Sarara raawwii. `color` yoo kenname halluu dhaabbataa (fkn. % Karoora Waggaa), yoo hin kennamne halluu sadarkaa (band). */
export function Bar({ v, bands, color }: { v: number | null | undefined; bands: Band[]; color?: string }) {
  if (v === null || v === undefined) return null;
  const b = bands.find((x) => v >= x.minPct) ?? bands[bands.length - 1];
  return <span className="bar"><span style={{ width: `${Math.min(v * 100, 100)}%`, background: color ?? (b ? b.color : "#999") }} /></span>;
}

export function PageHead({ title, sub, over, children }: { title: React.ReactNode; sub?: React.ReactNode; over?: string; children?: React.ReactNode }) {
  return (
    <>
      <div className="pagehead">
        <div>{over ? <div className="overline">{over}</div> : null}<h1>{title}</h1></div>
        <div className="noprint"><UserChip /></div>
      </div>
      {sub || children ? (
        <div className="head">
          <div>{sub ? <p className="muted">{sub}</p> : null}</div>
          {children ? <div className="actions noprint">{children}</div> : null}
        </div>
      ) : null}
    </>
  );
}

export const Pct = ({ v }: { v: number | null | undefined }) => <>{fmtPct(v)}</>;

/** Filannoo baay'ee (dropdown sanduuqa mirkaneessaa qabu). Foomii GET waliin 'name' irra deddeebi'ee ergama. */
export function MultiSelectF({ name, label, options, selected, allLabel, applyLabel, summary }: {
  name: string; label: string; options: Opt[]; selected: number[]; allLabel: string; applyLabel: string; summary: string;
}) {
  const sel = new Set(selected);
  const cls = `msel-${name}`;
  return (
    <div className={`msel ${cls}`}>
      <span className="msel-label">{label}</span>
      <details className="msel-box">
        <summary>{summary}</summary>
        <div className="msel-menu">
          <label className="msel-all"><input type="checkbox" data-checkall={`.${cls} .pickm`} defaultChecked={options.length > 0 && options.every((o) => sel.has(o.id))} /> {allLabel}</label>
          <div className="msel-list">
            {options.map((o) => (
              <label key={o.id}><input type="checkbox" className="pickm" name={name} value={o.id} defaultChecked={sel.has(o.id)} /> {o.name}</label>
            ))}
          </div>
          <button className="btn primary" type="submit">{applyLabel}</button>
        </div>
      </details>
    </div>
  );
}

/** Kolomii ibsa qabu: mata duree + ⓘ (hover/tuqa irratti ibsa "help.<furtuu>" agarsiisa) */
const HELP: Record<string, string> = { "col.annual_plan": "help.annual_plan", "col.plan_td": "help.plan_td", "col.actual": "help.actual", "col.pct_td": "help.pct_td", "col.pct_annual": "help.pct_annual", "col.month_actual": "help.month_actual", "col.prev_td": "help.prev_td", "col.expected_pct": "help.expected_pct", "col.gap": "help.gap", "col.total_achieved": "help.total_achieved" };
export function Th({ t, k, className }: { t: TFn; k: string; className?: string }) {
  const h = HELP[k];
  return <th className={className} title={h ? t(h) : undefined}>{t(k)}{h ? <span className="qi" aria-hidden="true"> ⓘ</span> : null}</th>;
}

/** Hiika kolomiiwwan karoora/raawwii/% (fuula galtee, gabaasa, mirkaneessa fi daashboordii irratti) */
export function ColumnLegend({ t, open = false }: { t: TFn; open?: boolean }) {
  return (
    <details className="card col-legend noprint" open={open}>
      <summary><b>{t("help.title")}</b> <span className="muted small">{t("help.summary")}</span></summary>
      <dl className="def">
        {["annual_plan", "plan_td", "prev_td", "month_actual", "actual", "pct_td", "pct_annual", "expected_pct"].map((k) => (
          <div key={k} style={{ display: "contents" }}><dt>{t("col." + k)}</dt><dd>{t("help." + k).replace(/^[^:]{1,40}:\s*/, "")}</dd></div>
        ))}
      </dl>
      <p className="small muted">{t("help.example")}</p>
    </details>
  );
}

/**
 * Buusii PowerPoint: haala duraanii (filannoo fuulaa) + deck Damee tokkoo fi/yookaan Aanaa / Waajjira tokkoo.
 * Filannoon daangaa fayyadamaa keessatti qofa (sectors/locations filters() irraa); server irrattis ni mirkanaa'a.
 */
export function PptMenu({ t, href, base, sectors, locations, sector, location }: {
  t: TFn; href: string; base: Record<string, string | number | null | undefined>;
  sectors: Opt[]; locations: Opt[]; sector?: number | null; location?: number | null;
}) {
  return (
    <details className="pptmenu">
      <summary className="btn">{t("btn.ppt")} ▾</summary>
      <div className="pptmenu-box">
        <a className="btn" href={href}>{t("ppt.menu_current")}</a>
        <form method="get" action="/pptx">
          <div className="pptmenu-title">{t("ppt.menu_by")}</div>
          {Object.entries(base).map(([k, v]) => (v === null || v === undefined || v === "" ? null : <input key={k} type="hidden" name={k} value={String(v)} />))}
          <label>{t("col.sector")}
            <select name="sector" defaultValue={sector ?? ""}>
              <option value="">{t("rep.all_sectors")}</option>
              {sectors.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <label>{t("col.location")}
            <select name="location" defaultValue={location ?? ""}>
              <option value="">{t("ppt.menu_all_locations")}</option>
              {locations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          <button className="btn primary" type="submit">{t("ppt.menu_generate")}</button>
        </form>
      </div>
    </details>
  );
}
