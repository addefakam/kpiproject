import { Fragment } from "react";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows, getBands, summarize } from "@/lib/calc";
import { reportData } from "@/lib/reports";
import { qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import type { SP } from "@/lib/period";
import { BandBadge, Flags, PageHead, PeriodFilter, SelectF, StatusBadge } from "@/components/ui";

export default async function Report({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sp = await searchParams;
  const { sel, mode, groups, title, sub } = await reportData(sp, u, t);
  const bands = await getBands();
  const summary = groups.length ? summarize(allRows(groups), bands, () => [0, "", 0])[0] : null;
  const base = { mode, fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status, sector: sel.sectorId, location: mode === "location" ? sel.locationId : null };
  let lastSector: string | null = null;
  return (
    <>
      <PageHead over={t("over.reports")} title={title} sub={sub}>
        <a className="btn" href={"/xlsx/report" + qs(base)}>{t("btn.excel")}</a>
        <a className="btn" href={"/xlsx/data" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, sector: mode === "sector" ? sel.sectorId : null, location: mode === "location" ? sel.locationId : null, all_periods: 1 })}>{t("btn.export_data")}</a>
        <button className="btn" type="button" data-print="">{t("btn.print")}</button>
      </PageHead>
      <form className="filters noprint" method="get" key={JSON.stringify(base)}>
        <label>{t("rep.mode")}
          <select name="mode" className="autosubmit" defaultValue={mode}>
            <option value="sector">{t("rep.mode_sector")}</option>
            <option value="location">{t("rep.mode_location")}</option>
          </select>
        </label>
        {mode === "sector" ? <SelectF name="sector" label={t("flt.sector")} options={sel.sectors} current={sel.sectorId} /> : (
          <>
            <SelectF name="location" label={t("flt.location")} options={sel.locations} current={sel.locationId} />
            <SelectF name="sector" label={t("flt.sector")} options={sel.sectors} current={sel.sectorId} blank={t("flt.all")} />
          </>
        )}
        <PeriodFilter sel={sel} t={t} status={sel.status} statusOpts={sel.statusOpts} />
      </form>
      {summary ? (
        <p className="summary">
          {t("rep.summary", { reported: summary.reported, expected: summary.expected })} · {t("dash.col.avg_td")}: <b>{fmtPct(summary.avgTd)}</b> <BandBadge b={summary.band} /> ·{" "}
          {bands.map((b) => <span key={b.id}>{b.name}: <b>{summary.bands[b.id] ?? 0}</b> · </span>)}
          {t("dash.col.flagged")}: <b>{summary.flagged}</b>
        </p>
      ) : null}
      {!groups.length ? <div className="card">{t("rep.empty")}</div> : null}
      <div className="tblwrap"><table className="tbl report">
        <thead><tr>
          <th>{t("col.no")}</th><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th>
          {mode === "sector" ? <th>{t("col.location")}</th> : null}
          <th>{t("col.annual_plan")}</th><th>{t("col.plan_td")}</th><th>{t("col.actual")}</th><th>{t("col.male")}</th><th>{t("col.female")}</th>
          <th>{t("col.pct_td")}</th><th>{t("col.pct_annual")}</th><th>{t("col.rank")}</th><th>{t("col.band")}</th>
          <th className="noprint">{t("col.flags")}</th><th className="noprint">{t("col.status")}</th>
        </tr></thead>
        <tbody>
          {groups.map((g, gi) => {
            const head = mode === "location" && g.sectorName !== lastSector ? (lastSector = g.sectorName, <tr className="grp"><td colSpan={15}>{g.sectorName}</td></tr>) : null;
            const showTotal = !!g.total && mode === "sector";
            const span = mode === "sector" ? g.rows.length + (showTotal ? 1 : 0) : 1;
            return (
              <Fragment key={g.kpiId}>
                {head}
                {g.rows.map((r, i) => (
                  <tr key={r.locationId} className={`${i === 0 ? "first" : ""} ${r.reported ? "" : "missing"}`}>
                    {i === 0 ? (
                      <>
                        <td rowSpan={span} className="n">{gi + 1}</td>
                        <td rowSpan={span}><a href={`/kpi/${g.kpiId}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status })}>{g.code}</a></td>
                        <td rowSpan={span}>{g.kpiName}</td>
                        <td rowSpan={span}>{g.unit ?? ""}</td>
                      </>
                    ) : null}
                    {mode === "sector" ? <td>{r.locationName}</td> : null}
                    <td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.planTd)}</td><td className="n"><b>{fmtNum(r.actual)}</b></td>
                    <td className="n">{fmtNum(r.male)}</td><td className="n">{fmtNum(r.female)}</td>
                    <td className="n">{fmtPct(r.pctTd)}</td><td className="n">{fmtPct(r.pctAnnual)}</td>
                    <td className="n">{r.rank ?? ""}</td><td><BandBadge b={r.band} /></td>
                    <td className="noprint"><Flags codes={r.flags} />{r.comment ? <span className="cm" title={r.comment}> 💬</span> : null}</td>
                    <td className="noprint"><StatusBadge s={r.status} t={t} /></td>
                  </tr>
                ))}
                {showTotal ? (
                  <tr className="total">
                    <td>{t("rep.total")}</td>
                    <td className="n">{fmtNum(g.total!.annualPlan)}</td><td className="n">{fmtNum(g.total!.planTd)}</td><td className="n">{fmtNum(g.total!.actual)}</td>
                    <td className="n">{fmtNum(g.total!.male)}</td><td className="n">{fmtNum(g.total!.female)}</td>
                    <td className="n">{fmtPct(g.total!.pctTd)}</td><td className="n">{fmtPct(g.total!.pctAnnual)}</td><td>–</td><td><BandBadge b={g.total!.band} /></td>
                    <td className="noprint small muted">{g.total!.reported}/{g.total!.expected}</td><td className="noprint" />
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table></div>
      <p className="muted small">{t("rep.footnote")}</p>
    </>
  );
}
