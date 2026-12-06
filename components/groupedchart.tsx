// Chaartii gabaasaa (grouped column): damee tokkoon tokkoo raawwiin isaa aanaa hunda keessatti.
// Category tokko (aanaa) keessatti damee hunda bar adda addaa; halluun damee (series) adda baasi.
import type { ReactNode } from "react";
import { fmtPct } from "@/lib/format";

export type GroupedSeries = { id: number; name: string; color: string };

export function GroupedBarChart({ id, title, hint, categories, series, value, max, target, targetLabel, noData, table, tableLabel, catNote }: {
  id: string; title: string; hint: string;
  /** Yoo kenname: chaartii tuquun gabatee kana chaartii jalatti banaa/cufa. */
  table?: ReactNode; tableLabel?: string;
  /** Gatiin tokkollee hin jirre yoo ta'e sababa isaa (fkn. Karoora hin galmoofne) */
  catNote?: (catId: number) => string | undefined;
  categories: { id: number; name: string }[];
  series: GroupedSeries[];
  value: (seriesId: number, catId: number) => number | null;
  max: number; target: number; targetLabel: string; noData: string;
}) {
  const top = Math.max(max, target * 1.05);
  const h = (v: number | null) => (v === null ? 0 : (Math.max(0, Math.min(v, top)) / top) * 100);
  const step = top > 2 ? 0.5 : 0.25;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  const long = categories.some((c) => c.name.length > 14);
  const tid = `${id}-tbl`;
  return (
    <section className="chart card" data-chart={id}>
      <div className="chart-head">
        <div>
          <h3>{title}</h3>
          <p className="muted small noprint">{hint}</p>
        </div>
        <ul className="legend">
          {series.map((s) => <li key={s.id}><i style={{ background: s.color }} />{s.name}</li>)}
          <li><i className="tline" />{targetLabel} {fmtPct(target)}</li>
        </ul>
        {table ? <button type="button" className="btn small noprint" data-gtoggle={tid} aria-expanded="false" aria-controls={tid}>{tableLabel} ▾</button> : null}
      </div>
      <div className={"vchart" + (long ? " long" : "") + (table ? " gclick" : "")} data-gtoggle={table ? tid : undefined}>
        <div className="vaxis" aria-hidden="true">
          {ticks.map((v) => <span key={v} style={{ bottom: h(v) + "%" }}>{Math.round(v * 100)}%</span>)}
        </div>
        <div className="vscroll">
          <div className="vplot" style={{ ["--n" as string]: categories.length }}>
            <div className="varea">
              {ticks.map((v) => <i key={v} className="vgrid" style={{ bottom: h(v) + "%" }} />)}
              <i className="vtarget" style={{ bottom: h(target) + "%" }} />
              {categories.map((cat) => (
                <div className="vgrp" key={cat.id}>
                  {series.map((s) => {
                    const v = value(s.id, cat.id);
                    return v === null ? (
                      <span className="vgnone" key={s.id} title={`${s.name} · ${cat.name}: ${noData}`} />
                    ) : (
                      <span className={"vgbar" + (v > top ? " over" : "")} key={s.id}
                        style={{ height: h(v) + "%", background: s.color }}
                        title={`${s.name} · ${cat.name}: ${fmtPct(v)}`}><span className="vgval">{fmtPct(v)}</span></span>
                    );
                  })}
                  {catNote && series.every((s) => value(s.id, cat.id) === null) ? (() => { const n = catNote(cat.id); return n ? <span className="vempty">{n}</span> : null; })() : null}
                  <span className="vlab" title={cat.name}>{cat.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {table ? <div id={tid} className="gtable" hidden>{table}</div> : null}
    </section>
  );
}
