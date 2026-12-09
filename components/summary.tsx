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
        <div className="tile"><span>{t("dash.tile_avg_annual")}</span><b>{fmtPct(total.avgAnnual)}</b><Meter v={total.avgAnnual} color="#1f8a4c" /></div>
        {bands.map((b) => <div key={b.id} className="tile"><span><i style={{ background: b.color }} />{b.name}</span><b>{total.bands[b.id] ?? 0}</b></div>)}
        <div className="tile"><span>{t("dash.col.flagged")}</span><b>{total.flagged}</b></div>
      </div>
      <p className="muted small">{t("dash.legend")} {bands.map((b) => <span key={b.id}><BandBadge b={b} /> ≥ {fmtPct(b.minPct)} </span>)}</p>
    </>
  );
}

type Base = Record<string, string | number | null | undefined | boolean | (string | number)[]>;

/** Gabatee Dameedhaan (link="sector") yookaan Aanaadhaan (link="location").
 *  Maqaa tuquun Gabaasni sanaa (fuula haaraa osoo hin banin) sarara sana jalatti asumaan banama; deebisanii tuquun cufama. */
export function SummaryTable({ t, caption, data, bands, link, base, reorder = false }: { t: TFn; caption: string; data: Summary[]; bands: Band[]; link: "sector" | "location"; base: Base; reorder?: boolean }) {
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
                <td><Bar v={s.avgTd} bands={bands} /> {fmtPct(s.avgTd)}</td>
                <td><Bar v={s.avgAnnual} bands={bands} color="#1f8a4c" /> {fmtPct(s.avgAnnual)}</td>
                {bands.map((b) => <td key={b.id} className="n">{s.bands[b.id] ?? ""}</td>)}
                <td className="n">{s.missing ? <a href={"/qulqullina" + qs(f) + "#missing"}>{s.missing}</a> : null}</td>
                <td className="n">{s.flagged ? <a href={"/qulqullina" + qs(f)}>{s.flagged}</a> : null}</td>
              </tr>
              <tr id={xid} className="xrow" hidden>
                <td colSpan={7 + bands.length + (reorder ? 1 : 0)}><div className="xbody" data-src={href} data-open={t("dash.open_report")}><p className="muted small">{t("dash.loading")}</p></div></td>
              </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table></div>
    </div>
  );
}
