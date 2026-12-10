import { requireUser, can, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import prisma from "@/lib/prisma";
import { allRows, getBands, summarize, withAll } from "@/lib/calc";
import { filters, subtitle, computeF, qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import type { SP } from "@/lib/period";
import { BandBadge, PageHead, PeriodFilter, PptMenu, Th, ColumnLegend } from "@/components/ui";
import { SummaryTiles, SummaryTable, SubCityProgress } from "@/components/summary";
import { MobileDash } from "@/components/mobiledash";

export default async function Dashboard({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sel = await filters(await searchParams, u, t);
  const [groups, bands] = await Promise.all([computeF(sel), getBands()]);
  const rows = allRows(groups);
  // Dameelee hunda (filannoo/daangaa fayyadamaa keessatti) agarsiisi, kanneen daataa hin qabne illee
  const bySector = withAll(summarize(rows, bands, (r) => [r.sectorId, r.sectorName, r.ssort]), sel.sectors);
  const byLocation = summarize(rows, bands, (r) => [r.locationId, r.locationName, r.lsort]);
  const total = summarize(rows, bands, () => [0, "", 0])[0] ?? null;
  let pending = 0, returned = 0;
  if (sel.fy) {
    const [sc, sl, kw] = scope(u);
    const kpiW = { ...(sc ? { sectorId: sc } : {}), ...(kw ? { AND: [kw] } : {}) };
    const where = (status: string) => ({ fyId: sel.fy!.id, status, ...(sc || kw ? { kpi: kpiW } : {}), ...(sl ? { locationId: sl } : {}) });
    if (can(u, "canAdmin")) pending = await prisma.entry.count({ where: where("submitted") });
    if (can(u, "canEnter")) returned = await prisma.entry.count({ where: where("returned") });
  }
  const worst = rows.filter((r) => r.pctTd !== null).sort((a, b) => a.pctTd! - b.pctTd!).slice(0, 10);
  const base = { fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status };
  const sub = await subtitle(sel, t);
  return (
    <div className="dashpage">
      <PageHead over={t("over.monitor")} title={t("dash.title")} sub={sub}>
        <a className="btn" href={"/xlsx/dashboard" + qs(base)}>{t("btn.excel")}</a>
        <PptMenu t={t} href={"/pptx" + qs(base)} base={base} sectors={sel.sectors} locations={sel.locations} />
        <button className="btn" type="button" data-print="">{t("btn.print")}</button>
      </PageHead>
      {/* Bilbila (≤ 760px): Daashboordii bilbilaa; desktop: kan duraanii */}
      <MobileDash t={t} ppt={<PptMenu t={t} href={"/pptx" + qs(base)} base={base} sectors={sel.sectors} locations={sel.locations} />} sel={sel} base={base} total={total} bands={bands} bySector={bySector} byLocation={byLocation} rows={rows} groups={groups} worst={worst}
        pending={pending} returned={returned} statusOpts={sel.statusOpts} status={sel.status} sub={sub} />
      <div className="ddesk">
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
      {total ? <SummaryTiles t={t} total={total} bands={bands} /> : <div className="card">{t("dash.empty")}</div>}
      {total && bySector.length > 1 ? <SubCityProgress t={t} total={total} sectors={bySector.length} bands={bands} /> : null}
      <SummaryTable t={t} caption={t("dash.by_sector")} data={bySector} bands={bands} link="sector" base={base} reorder={can(u, "canAdmin")} total={total} />
      <SummaryTable t={t} caption={t("dash.by_location")} data={byLocation} bands={bands} link="location" base={base} total={total} />
      {worst.length ? (
        <>
          <h2>{t("dash.worst")}</h2>
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.location")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><Th t={t} k="col.pct_annual" /><th>{t("col.band")}</th></tr></thead>
            <tbody>{worst.map((r) => (
              <tr key={r.kpiId + "-" + r.locationId}>
                <td><a href={`/kpi/${r.kpiId}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno })}>{r.code}</a></td><td>{r.kpiName}</td><td>{r.locationName}</td>
                <td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.planTd)}</td><td className="n">{fmtNum(r.actual)}</td><td className="n">{fmtPct(r.pctTd)}</td><td className="n">{fmtPct(r.pctAnnual)}</td><td><BandBadge b={r.band} /></td>
              </tr>))}
            </tbody>
          </table></div>
        </>
      ) : null}
      </div>
    </div>
  );
}
