// Cuunfaa raawwii (tiles) fi gabatee Dameedhaan / Aanaadhaan: Daashboordii fi Gabaasa lamaanuu kana fayyadamu,
// akka lakkoofsi isaanii (summarize() lib/calc.ts irraa) yeroo hunda walsimuuf.
import { Fragment } from "react";
import type { Band, Summary } from "@/lib/calc";
import type { TFn } from "@/lib/i18n";
import { qs } from "@/lib/view";
import { fmtPct } from "@/lib/format";
import { BandBadge, Bar } from "@/components/ui";
import { Ring } from "@/components/icons";
import { moveSectorAction } from "@/app/actions/order";

const Meter = ({ v, color }: { v: number | null; color?: string }) =>
  v === null ? null : <span className="bar"><span style={{ width: `${Math.min(v * 100, 100)}%`, background: color ?? "#1f8a4c" }} /></span>;

export function SummaryTiles({ t, total, bands }: { t: TFn; total: Summary; bands: Band[] }) {
  return (
    <>
      <div className="tiles">
        <div className="tile"><span>{t("dash.tile_kpis")}</span><b>{total.kpiCount}</b></div>
        <div className="tile"><span>{t("dash.tile_completeness")}</span><b>{fmtPct(total.completeness)}</b><small>{total.reported} / {total.expected}</small><Meter v={total.completeness} color="#1f8a4c" /></div>
        <div className="tile"><span>{t("dash.tile_avg_td")}</span><b>{fmtPct(total.avgTd)}</b><BandBadge b={total.band} /><Meter v={total.avgTd} color={total.band?.color} /></div>
        <div className="tile"><span>{t("dash.tile_avg_annual")}</span><b>{fmtPct(total.avgAnnual)}</b><Meter v={total.avgAnnual} color="#1f8a4c" />{total.avgExpected != null ? <small>{t("entry.expected_short")} {fmtPct(total.avgExpected)}</small> : null}</div>
        {bands.map((b) => <div key={b.id} className="tile"><span><i style={{ background: b.color }} />{b.name}</span><b>{total.bands[b.id] ?? 0}</b></div>)}
        <div className="tile"><span>{t("dash.col.flagged")}</span><b>{total.flagged}</b></div>
      </div>
      <p className="muted small">{t("dash.legend")} {bands.map((b) => <span key={b.id}><BandBadge b={b} /> ≥ {fmtPct(b.minPct)} </span>)}</p>
    </>
  );
}

/** Raawwii waliigalaa Kutaa Magaalaa: Dameelee hunda walitti (filannoo daashboordii ammaa keessatti).
 *  Lakkoofsi `total` (summarize() sarara KPI×Aanaa hundaa irratti) — tiles gubbaa fi sarara "Waliigala" gabatee Dameedhaan wajjin tokko. */
export function SubCityProgress({ t, total, sectors, bands }: { t: TFn; total: Summary; sectors: number; bands: Band[] }) {
  const seg = bands.map((b) => ({ b, n: total.bands[b.id] ?? 0 })).filter((x) => x.n);
  const unbanded = Math.max(total.reported - seg.reduce((a, x) => a + x.n, 0), 0);
  const all = total.expected || 1;
  const Row = ({ label, v, color, badge }: { label: string; v: number | null; color?: string; badge?: boolean }) => (
    <div className="scrow">
      <span className="sclabel">{label}</span>
      <span className="scbar"><span style={{ width: `${Math.min(Math.max(v ?? 0, 0), 1) * 100}%`, background: color ?? "#9aa3ad" }} /></span>
      <b className="scval">{fmtPct(v) || "–"}</b>
      {badge ? <BandBadge b={total.band} /> : <span />}
    </div>
  );
  return (
    <section className="subcity">
      <div className="schead">
        <h2>{t("dash.subcity")}</h2>
        <span className="muted small">{t("dash.subcity_meta", { d: sectors, k: total.kpiCount, r: total.reported, e: total.expected })}</span>
      </div>
      <Row label={t("dash.col.avg_td")} v={total.avgTd} color={total.band?.color} badge />
      <Row label={t("dash.col.avg_annual")} v={total.avgAnnual} color="#1f8a4c" />
      <Row label={t("dash.tile_completeness")} v={total.completeness} color="#1d5fa8" />
      <div className="scdist">
        <span className="sclabel">{t("dash.subcity_dist")}</span>
        <span className="scstack" role="img" aria-label={t("dash.subcity_dist")}>
          {seg.map(({ b, n }) => <span key={b.id} title={`${b.name}: ${n}`} style={{ width: `${(n / all) * 100}%`, background: b.color }} />)}
          {unbanded ? <span title={`${t("dash.subcity_noband")}: ${unbanded}`} style={{ width: `${(unbanded / all) * 100}%`, background: "#c9cfd6" }} /> : null}
          {total.missing ? <span className="scmiss" title={`${t("dash.col.missing")}: ${total.missing}`} style={{ width: `${(total.missing / all) * 100}%` }} /> : null}
        </span>
        <span className="sclegend">
          {bands.map((b) => <span key={b.id}><i style={{ background: b.color }} />{b.name} <b>{total.bands[b.id] ?? 0}</b></span>)}
          {unbanded ? <span><i style={{ background: "#c9cfd6" }} />{t("dash.subcity_noband")} <b>{unbanded}</b></span> : null}
          <span><i className="scmiss" />{t("dash.col.missing")} <b>{total.missing}</b></span>
        </span>
      </div>
      <p className="muted small">{t("dash.subcity_note")}</p>
    </section>
  );
}

type Base = Record<string, string | number | null | undefined | boolean | (string | number)[]>;

/** Gabatee Dameedhaan (link="sector") yookaan Aanaadhaan (link="location").
 *  Maqaa tuquun Gabaasni sanaa (fuula haaraa osoo hin banin) sarara sana jalatti asumaan banama; deebisanii tuquun cufama. */
export function SummaryTable({ t, caption, data, bands, link, base, reorder = false, total = null }: { t: TFn; caption: string; data: Summary[]; bands: Band[]; link: "sector" | "location"; base: Base; reorder?: boolean; total?: Summary | null }) {
  const ids = data.map((s) => s.id).join(",");
  return (
    <div>
      <h2>{caption}</h2>
      <p className="muted small noprint">{t("dash.expand_hint")}</p>
      <div className="tblwrap"><table className="tbl">
        <thead><tr>{reorder ? <th className="noprint">{t("dash.col.order")}</th> : null}<th>{t("dash.col.name")}</th><th>{t("dash.col.kpis")}</th><th>{t("dash.col.reported")}</th><th>{t("dash.col.avg_td")}</th><th>{t("dash.col.avg_annual")}</th>
          {bands.map((b) => <th key={b.id}>{b.name}</th>)}<th>{t("dash.col.missing")}</th><th>{t("dash.col.flagged")}</th></tr></thead>
        <tbody>
          {data.map((s, i) => {
            const f = { ...base, [link]: s.id };
            const href = "/gabaasa" + qs({ mode: link, ...f });
            const xid = `x-${link}-${s.id}`;
            return (
              <Fragment key={s.id}>
              <tr>
                {reorder ? (
                  <td className="noprint ordcell">
                    <form action={moveSectorAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="ids" value={ids} />
                      <button type="submit" name="dir" value="up" className="ordbtn" disabled={i === 0} title={t("dash.move_up")} aria-label={`${t("dash.move_up")}: ${s.name}`}>▲</button>
                      <button type="submit" name="dir" value="down" className="ordbtn" disabled={i === data.length - 1} title={t("dash.move_down")} aria-label={`${t("dash.move_down")}: ${s.name}`}>▼</button>
                    </form>
                  </td>
                ) : null}
                <td><span className="namecell"><Ring v={s.avgTd} color={s.band?.color} /><a href={href} className="xbtn" role="button" data-expand={xid} aria-expanded="false" aria-controls={xid}>{s.name}</a></span></td>
                <td className="n">{s.kpiCount}</td>
                <td className="n">{s.reported} / {s.expected}</td>
                <td><Bar v={s.avgTd} bands={bands} /> {fmtPct(s.avgTd) || "–"}</td>
                <td><Bar v={s.avgAnnual} bands={bands} color="#1f8a4c" /> {fmtPct(s.avgAnnual) || "–"}</td>
                {bands.map((b) => <td key={b.id} className="n">{s.bands[b.id] ?? 0}</td>)}
                <td className="n">{s.missing ? <a href={"/qulqullina" + qs(f) + "#missing"}>{s.missing}</a> : 0}</td>
                <td className="n">{s.flagged ? <a href={"/qulqullina" + qs(f)}>{s.flagged}</a> : 0}</td>
              </tr>
              <tr id={xid} className="xrow" hidden>
                <td colSpan={7 + bands.length + (reorder ? 1 : 0)}><div className="xbody" data-src={href} data-open={t("dash.open_report")}><p className="muted small">{t("dash.loading")}</p></div></td>
              </tr>
              </Fragment>
            );
          })}
        </tbody>
        {total && data.length > 1 ? (
          <tfoot>
            <tr className="total">
              {reorder ? <td className="noprint" /> : null}
              <td><span className="namecell"><Ring v={total.avgTd} color={total.band?.color} />{t("dash.total_row")}</span></td>
              <td className="n">{total.kpiCount}</td>
              <td className="n">{total.reported} / {total.expected}</td>
              <td><Bar v={total.avgTd} bands={bands} /> {fmtPct(total.avgTd) || "–"}</td>
              <td><Bar v={total.avgAnnual} bands={bands} color="#1f8a4c" /> {fmtPct(total.avgAnnual) || "–"}</td>
              {bands.map((b) => <td key={b.id} className="n">{total.bands[b.id] ?? 0}</td>)}
              <td className="n">{total.missing}</td>
              <td className="n">{total.flagged}</td>
            </tr>
          </tfoot>
        ) : null}
      </table></div>
    </div>
  );
}
