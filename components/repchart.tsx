// Chaartii gabaasaa: sarara (bar) tokkoon tokkoon KPI/aanaaf, halluun 'Haala' (band) kuusdeeta irraa dhufa.
import type { Band } from "@/lib/calc";
import { fmtPct } from "@/lib/format";

export type BarItem = { key: string | number; label: string; sub?: string; value: number | null; band: Band | null; href?: string; tip: [string, string][] };

export function RepChart({ title, items, bands, max, target, noData, targetLabel }: {
  title: string; items: BarItem[]; bands: Band[]; max: number; target: number; noData: string; targetLabel: string;
}) {
  const top = Math.max(max, target * 1.05);
  const w = (v: number | null) => (v === null ? 0 : Math.max(0, Math.min(v, top)) / top) * 100;
  return (
    <section className="chart card">
      <div className="chart-head">
        <h3>{title}</h3>
        <ul className="legend">
          {bands.map((b) => <li key={b.id}><i style={{ background: b.color }} />{b.name} <span className="muted">≥ {fmtPct(b.minPct)}</span></li>)}
          <li><i className="tline" />{targetLabel} {fmtPct(target)}</li>
        </ul>
      </div>
      <div className="hbars" role="list" style={{ ["--target" as string]: w(target) + "%" }}>
        {items.map((it) => {
          const label = it.href ? <a href={it.href}>{it.label}</a> : it.label;
          return (
            <div className="hbar" role="listitem" key={it.key} tabIndex={0}>
              <div className="hb-label">{label}{it.sub ? <small>{it.sub}</small> : null}</div>
              <div className="hb-track">
                {it.value === null ? <span className="hb-none">{noData}</span> : (
                  <span className={"hb-fill" + (it.value > top ? " over" : "")} style={{ width: w(it.value) + "%", background: it.band?.color ?? "#9aa3ad" }} />
                )}
              </div>
              <div className="hb-val">{it.value === null ? "–" : fmtPct(it.value)}</div>
              <div className="hb-tip" role="tooltip">
                <b>{it.label}</b>
                {it.tip.map(([k, v]) => <div key={k}><span>{k}</span><span>{v}</span></div>)}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
