import { requireUser, can, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import prisma from "@/lib/prisma";
import { allRows, getBands, summarize } from "@/lib/calc";
import { filters, subtitle, computeF, qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import type { SP } from "@/lib/period";
import { BandBadge, Bar, PageHead, PeriodFilter, Th, ColumnLegend } from "@/components/ui";
import { Ring } from "@/components/icons";

const Meter = ({ v, color }: { v: number | null; color?: string }) =>
  v === null ? null : <span className="bar"><span style={{ width: `${Math.min(v * 100, 100)}%`, background: color ?? "#1f8a4c" }} /></span>;

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sel = await filters(await searchParams, u, t);
  const [groups, bands] = await Promise.all([computeF(sel), getBands()]);
  const rows = allRows(groups);
  const bySector = summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort]);
  const byLocation = summarize(rows, bands, (r) => [r.locationId, r.locationName, r.lsort]);
  const total = summarize(rows, bands, () => [0, "", 0])[0] ?? null;
  let pending = 0, returned = 0;
  if (sel.fy) {
    const [sc, sl, kw] = scope(u);
    const kpiW = { ...(sc ? { sectorId: sc } : {}), ...(kw ? { AND: [kw] } : {}) };
    const where = (status: string) => ({ fyId: sel.fy!.id, status, ...(sc || kw ? { kpi: kpiW } : {}), ...(sl ? { locationId: sl } : {}) });
    if (can(u, "canApprove")) pending = await prisma.entry.count({ where: where("submitted") });
    if (can(u, "canEnter")) returned = await prisma.entry.count({ where: where("returned") });
  }
  const worst = rows.filter((r) => r.pctTd !== null).sort((a, b) => a.pctTd! - b.pctTd!).slice(0, 10);
  const base = { fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status };
  const sub = await subtitle(sel, t);
  return (
    <>
      <PageHead over={t("over.monitor")} title={t("dash.title")} sub={sub}>
        <a className="btn" href={"/xlsx/dashboard" + qs(base)}>{t("btn.excel")}</a>
        <a className="btn" href={"/pptx" + qs(base)}>{t("btn.ppt")}</a>
        <button className="btn" type="button" data-print="">{t("btn.print")}</button>
      </PageHead>
      <form className="filters" method="get" key={JSON.stringify(base)}>
        <PeriodFilter sel={sel} t={t} status={sel.status} statusOpts={sel.statusOpts} />
      </form>
      <ColumnLegend t={t} />
      {pending || returned ? (
        <div className="notice">
          {pending ? <a href={"/mirkaneessa" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{t("dash.pending", { n: pending })}</a> : null}
          {returned ? <a href={"/galtee" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{t("dash.returned", { n: returned })}</a> : null}
        </div>
      ) : null}
      {total ? (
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
      ) : <div className="card">{t("dash.empty")}</div>}
      {([[t("dash.by_sector"), bySector, "sector"], [t("dash.by_location"), byLocation, "location"]] as const).map(([caption, data, link]) => (
        <div key={link}>
          <h2>{caption}</h2>
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th>{t("dash.col.name")}</th><th>{t("dash.col.kpis")}</th><th>{t("dash.col.reported")}</th><th>{t("dash.col.avg_td")}</th><th>{t("dash.col.avg_annual")}</th>
              {bands.map((b) => <th key={b.id}>{b.name}</th>)}<th>{t("dash.col.missing")}</th><th>{t("dash.col.flagged")}</th></tr></thead>
            <tbody>
              {data.map((s) => {
                const f = { ...base, [link]: s.id };
                return (
                  <tr key={s.id}>
                    <td><span className="namecell"><Ring v={s.avgTd} color={s.band?.color} /><a href={"/gabaasa" + qs({ mode: link, ...f })}>{s.name}</a></span></td>
                    <td className="n">{s.kpiCount}</td>
                    <td className="n">{s.reported} / {s.expected}</td>
                    <td><Bar v={s.avgTd} bands={bands} /> {fmtPct(s.avgTd)}</td>
                    <td className="n">{fmtPct(s.avgAnnual)}</td>
                    {bands.map((b) => <td key={b.id} className="n">{s.bands[b.id] ?? ""}</td>)}
                    <td className="n">{s.missing ? <a href={"/qulqullina" + qs(f) + "#missing"}>{s.missing}</a> : null}</td>
                    <td className="n">{s.flagged ? <a href={"/qulqullina" + qs(f)}>{s.flagged}</a> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </div>
      ))}
      {worst.length ? (
        <>
          <h2>{t("dash.worst")}</h2>
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.location")}</th><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><th>{t("col.band")}</th></tr></thead>
            <tbody>{worst.map((r) => (
              <tr key={r.kpiId + "-" + r.locationId}>
                <td><a href={`/kpi/${r.kpiId}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{r.code}</a></td><td>{r.kpiName}</td><td>{r.locationName}</td>
                <td className="n">{fmtNum(r.planTd)}</td><td className="n">{fmtNum(r.actual)}</td><td className="n">{fmtPct(r.pctTd)}</td><td><BandBadge b={r.band} /></td>
              </tr>))}
            </tbody>
          </table></div>
        </>
      ) : null}
    </>
  );
}
