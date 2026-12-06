// Chaartii gabaasaa (column, gara olii): halluun 'Haala' (band) kuusdeeta irraa dhufa.
// Column tokko tuquun (click/Enter) odeeffannoo bal'aa isaa chaartii jalatti bana.
import type { ReactNode } from "react";
import type { Band } from "@/lib/calc";
import { fmtPct } from "@/lib/format";

export type BarItem = {
  key: string | number; label: string; short: string; sub?: string; value: number | null; band: Band | null;
  tip: [string, string][]; detail: ReactNode; href?: string;
  /** Gatiin hin jirre yoo ta'e sababa isaa (fkn. Karoora hin galmoofne) */
  empty?: string;
};

export function RepChart({ id, title, items, bands, max, target, noData, targetLabel, hint, closeLabel }: {
  id: string; title: string; items: BarItem[]; bands: Band[]; max: number; target: number; noData: string; targetLabel: string; hint: string; closeLabel: string;
}) {
  const top = Math.max(max, target * 1.05);
  // Maqaa dheeraa (fkn. Agarsiistuu KPI): column bal'aa fi bakka maqaaf baay'ee
  const long = items.some((it) => it.short.length > 14);
  // Column baay'een yoo jiraate (sarara dheeraa), chaartii sarara lama (ykn caalaa) qixxeetti qoodi
  const perRow = long ? 12 : 24;
  const nRows = Math.max(1, Math.ceil(items.length / perRow));
  const size = Math.ceil(items.length / nRows);
  const rows = Array.from({ length: nRows }, (_, i) => items.slice(i * size, (i + 1) * size)).filter((r) => r.length);
  const h = (v: number | null) => (v === null ? 0 : (Math.max(0, Math.min(v, top)) / top) * 100);
  const step = top > 2 ? 0.5 : 0.25;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return (
    <section className="chart card" data-chart={id}>
      <div className="chart-head">
        <div>
          <h3>{title}</h3>
          <p className="muted small noprint">{hint}</p>
        </div>
        <ul className="legend">
          {bands.map((b) => <li key={b.id}><i style={{ background: b.color }} />{b.name} <span className="muted">≥ {fmtPct(b.minPct)}</span></li>)}
          <li><i className="tline" />{targetLabel} {fmtPct(target)}</li>
        </ul>
      </div>
      {rows.map((row, ri) => (
        <div className="vrow" key={ri}>
          <div className={"vchart" + (long ? " long" : "") + (rows.length > 1 ? " split" : "")}>
            <div className="vaxis" aria-hidden="true">
              {ticks.map((v) => <span key={v} style={{ bottom: h(v) + "%" }}>{Math.round(v * 100)}%</span>)}
            </div>
            <div className="vscroll">
              <div className="vplot" style={{ ["--n" as string]: size }}>
                <div className="varea">
                  {ticks.map((v) => <i key={v} className="vgrid" style={{ bottom: h(v) + "%" }} />)}
                  <i className="vtarget" style={{ bottom: h(target) + "%" }} />
                  {row.map((it) => {
                    const inner = <>
                      {it.value === null ? <span className="vnone" /> : (
                        <span className={"vbar" + (it.value > top ? " over" : "")} style={{ height: h(it.value) + "%", background: it.band?.color ?? "#9aa3ad" }} />
                      )}
                      <span className="vval" style={{ bottom: `calc(${h(it.value)}% + 3px)` }}>{it.value === null ? "–" : fmtPct(it.value)}</span>
                      {it.value === null && it.empty ? <span className="vempty">{it.empty}</span> : null}
                      <span className="vlab" title={it.label}>{it.short}</span>
                      <span className="hb-tip" role="tooltip">
                        <b>{it.label}</b>
                        {it.sub ? <em>{it.sub}</em> : null}
                        {it.tip.map(([k, v]) => <span className="row" key={k}><span>{k}</span><span>{v}</span></span>)}
                      </span>
                    </>;
                    return it.href ? (
                      <a key={it.key} className="vcol" href={it.href} aria-label={`${it.label}: ${it.value === null ? noData : fmtPct(it.value)}`}>{inner}</a>
                    ) : (
                      <button type="button" className="vcol" key={it.key} data-detail={`${id}-${it.key}`} aria-expanded="false" aria-label={`${it.label}: ${it.value === null ? noData : fmtPct(it.value)}`}>{inner}</button>
                    );
                  })}
                  {/* Sarara dhumaa: bakka duwwaa itti dabaluun column hundi sarara hunda keessatti bal'ina tokko qabaatu */}
                  {Array.from({ length: size - row.length }, (_, i) => <span key={`pad-${i}`} className="vcol vpad" aria-hidden="true" />)}
                </div>
              </div>
            </div>
          </div>
          <div className="vdetails">
            {row.filter((it) => !it.href).map((it) => (
              <div className="vdetail" id={`${id}-${it.key}`} key={it.key} hidden>
                <div className="vdetail-head">
                  <div>
                    <h4>{it.label}</h4>
                    {it.sub ? <span className="muted small">{it.sub}</span> : null}
                  </div>
                  <button type="button" className="btn" data-detail-close="">{closeLabel}</button>
                </div>
                {it.detail}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
