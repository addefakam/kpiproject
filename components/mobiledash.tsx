// Daashboordii bilbilaa (mobile): bulchaa/hogganaaf. Iskiriiniin xiqqaa (≤ 760px) yoo ta'e qofa mul'ata (CSS);
// desktop irratti Daashboordiin duraanii akkuma jirutti hafa.
// Tartiiba: haala waliigalaa (ring) → hojii eegu → Dameelee → Aanaalee → KPI gadi aanaa → buusii.
// Kaardii tokko tuquun (details) KPI/Dameelee isaa asumaan bana — fuula haaraa hin banu.
import type React from "react";
import type { Band, Group, Row, Summary } from "@/lib/calc";
import { groupTotal, summarize } from "@/lib/calc";
import type { TFn } from "@/lib/i18n";
import type { Selection } from "@/lib/period";
import { qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import { PeriodFilter } from "@/components/ui";

type Base = Record<string, string | number | null | undefined>;
const NONE = "#9aa3ad";

function Pill({ v, band }: { v: number | null; band: Band | null }) {
  return <span className="mpill" style={{ background: band?.color ?? NONE }}>{v === null ? "–" : fmtPct(v)}</span>;
}

function BandDots({ s, bands }: { s: Summary; bands: Band[] }) {
  return (
    <span className="mdots">
      {bands.map((b) => (s.bands[b.id] ? <span key={b.id}><i style={{ background: b.color }} />{s.bands[b.id]}</span> : null))}
      {s.missing ? <span className="mmiss"><i />{s.missing}</span> : null}
    </span>
  );
}

function Meter({ v, color }: { v: number | null; color?: string }) {
  return <span className="mmeter"><span style={{ width: `${Math.min(Math.max(v ?? 0, 0), 1) * 100}%`, background: color ?? NONE }} /></span>;
}

function Card({ s, bands, children, t }: { s: Summary; bands: Band[]; children: React.ReactNode; t: TFn }) {
  return (
    <details className="mcard">
      <summary>
        <span className="mcard-top">
          <b className="mname">{s.name}</b>
          <Pill v={s.avgTd} band={s.band} />
        </span>
        <Meter v={s.avgTd} color={s.band?.color} />
        <span className="mcard-sub">
          <span>{t("dash.col.reported")} {s.reported}/{s.expected}</span>
          <BandDots s={s} bands={bands} />
        </span>
      </summary>
      <div className="mcard-body">{children}</div>
    </details>
  );
}

export function MobileDash({ t, sel, base, total, bands, bySector, byLocation, rows, groups, worst, pending, returned, statusOpts, status, sub, ppt }: {
  t: TFn; sel: Selection; base: Base; total: Summary | null; bands: Band[]; bySector: Summary[]; byLocation: Summary[];
  rows: Row[]; groups: Group[]; worst: Row[]; pending: number; returned: number; statusOpts: [string, string][]; status: string; sub: string; ppt?: React.ReactNode;
}) {
  const kpiHref = (id: number) => `/kpi/${id}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno });
  const v = total?.avgTd ?? null;
  const ring = total?.band?.color ?? NONE;
  return (
    <div className="mdash">
      {/* Yeroo fi filannoo: sanduuqa cufaa (sheet) */}
      <details className="msheet">
        <summary><span className="mperiod">{sub}</span><span className="mchev" aria-hidden="true">⚙</span></summary>
        <form className="mfilters" method="get">
          <PeriodFilter sel={sel} t={t} status={status} statusOpts={statusOpts} />
        </form>
      </details>

      {total ? (
        <section className="mhero">
          <div className="mring" style={{ ["--p" as string]: `${Math.min(Math.max(v ?? 0, 0), 1) * 360}deg`, ["--c" as string]: ring }}>
            <div><b>{fmtPct(v) || "–"}</b><small>{t("dash.tile_avg_td")}</small></div>
          </div>
          <div className="mhero-side">
            {total.band ? <span className="mband" style={{ background: total.band.color }}>{total.band.name}</span> : null}
            <div className="mstat"><small>{t("dash.tile_completeness")}</small><b>{fmtPct(total.completeness)}</b><em>{total.reported}/{total.expected}</em></div>
            <div className="mstat"><small>{t("dash.tile_avg_annual")}</small><b>{fmtPct(total.avgAnnual)}</b></div>
            <div className="mstat"><small>{t("dash.tile_kpis")}</small><b>{total.kpiCount}</b></div>
          </div>
          <div className="mbands">
            {bands.map((b) => (
              <div key={b.id} style={{ borderColor: b.color }}><b style={{ color: b.color }}>{total.bands[b.id] ?? 0}</b><small>{b.name}</small></div>
            ))}
            <div className="mbands-miss"><b>{total.missing}</b><small>{t("dash.col.missing")}</small></div>
          </div>
        </section>
      ) : <div className="card">{t("dash.empty")}</div>}

      {pending || returned ? (
        <div className="malerts">
          {pending ? <a className="malert" href={"/mirkaneessa" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{t("dash.pending", { n: pending })} ›</a> : null}
          {returned ? <a className="malert" href={"/galtee" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{t("dash.returned", { n: returned })} ›</a> : null}
        </div>
      ) : null}

      {bySector.length ? (
        <section>
          <h2 className="mh">{t("dash.by_sector")}</h2>
          <div className="mgrid">
            {bySector.map((s) => {
              // KPI tokkoon tokkoon: Ida'ama (akka Gabaasa fi PowerPoint keessatti)
              const kpis = groups.filter((g) => g.sectorId === s.id).map((g) => { const tt = groupTotal(g); return { id: g.kpiId, name: g.kpiName, avgTd: tt?.pctTd ?? null, band: tt?.band ?? null }; });
              return (
                <Card key={s.id} s={s} bands={bands} t={t}>
                  <ul className="mlist">
                    {kpis.map((k) => (
                      <li key={k.id}><a href={kpiHref(k.id)}><span>{k.name}</span><Pill v={k.avgTd} band={k.band} /></a></li>
                    ))}
                  </ul>
                  <a className="mmore" href={"/gabaasa" + qs({ mode: "sector", ...base, sector: s.id })}>{t("dash.open_report")} ›</a>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {byLocation.length ? (
        <section>
          <h2 className="mh">{t("dash.by_location")}</h2>
          <div className="mgrid">
            {byLocation.map((l) => {
              const secs = summarize(rows.filter((r) => r.locationId === l.id), bands, (r) => [r.sectorId, r.sectorName, r.ssort]);
              return (
                <Card key={l.id} s={l} bands={bands} t={t}>
                  <ul className="mlist">
                    {secs.map((s) => (
                      <li key={s.id}><a href={"/gabaasa" + qs({ mode: "location", ...base, location: l.id, sector: s.id })}><span>{s.name}</span><Pill v={s.avgTd} band={s.band} /></a></li>
                    ))}
                  </ul>
                  <a className="mmore" href={"/gabaasa" + qs({ mode: "location", ...base, location: l.id })}>{t("dash.open_report")} ›</a>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}

      {worst.length ? (
        <section>
          <h2 className="mh">{t("dash.worst")}</h2>
          <ul className="mworst">
            {worst.map((r) => (
              <li key={r.kpiId + "-" + r.locationId}>
                <a href={kpiHref(r.kpiId)}>
                  <span><b>{r.kpiName}</b><small>{r.locationName} · {fmtNum(r.actual) || "–"} / {fmtNum(r.planTd) || "–"}</small></span>
                  <Pill v={r.pctTd} band={r.band} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mactions">
        {ppt ?? <a className="btn" href={"/pptx" + qs(base)}>{t("btn.ppt")}</a>}
        <a className="btn" href={"/xlsx/dashboard" + qs(base)}>{t("btn.excel")}</a>
      </div>
    </div>
  );
}
