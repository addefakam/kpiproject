import { Fragment } from "react";
import type React from "react";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows, getBands, summarize } from "@/lib/calc";
import { reportData } from "@/lib/reports";
import { qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import type { SP } from "@/lib/period";
import { LEAD, REPORT_COLUMNS, colCookie, reportColumns, type ColKey } from "@/lib/repcols";
import { BandBadge, Flags, PageHead, PeriodFilter, SelectF, StatusBadge } from "@/components/ui";

const NOPRINT = new Set<string>(["flags", "status"]);

export default async function Report({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sp = await searchParams;
  const { sel, mode, groups, title, sub } = await reportData(sp, u, t);
  const bands = await getBands();
  const summary = groups.length ? summarize(allRows(groups), bands, () => [0, "", 0])[0] : null;
  const all = REPORT_COLUMNS.filter((k) => mode === "sector" || k !== "location");
  const base = { mode, fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status, sector: sel.sectorId, location: mode === "location" ? sel.locationId : null };
  const { cols, custom } = await reportColumns(sp, u.id, mode);
  const lead = LEAD.filter((k) => cols.includes(k));
  const mid = cols.filter((k) => !LEAD.includes(k));
  const ncols = 1 + cols.length;
  const colsParam = cols.join(",");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cell = (k: ColKey, r: any, total: boolean): React.ReactNode => {
    const np = NOPRINT.has(k) ? "noprint" : undefined;
    switch (k) {
      case "location": return <td key={k}>{r.locationName}</td>;
      case "annual_plan": return <td key={k} className="n">{fmtNum(r.annualPlan)}</td>;
      case "plan_td": return <td key={k} className="n">{fmtNum(r.planTd)}</td>;
      case "actual": return <td key={k} className="n"><b>{fmtNum(r.actual)}</b></td>;
      case "male": return <td key={k} className="n">{fmtNum(r.male)}</td>;
      case "female": return <td key={k} className="n">{fmtNum(r.female)}</td>;
      case "pct_td": return <td key={k} className="n">{fmtPct(r.pctTd)}</td>;
      case "pct_annual": return <td key={k} className="n">{fmtPct(r.pctAnnual)}</td>;
      case "rank": return <td key={k} className="n">{total ? "–" : r.rank ?? ""}</td>;
      case "band": return <td key={k}><BandBadge b={r.band} /></td>;
      case "flags": return <td key={k} className={np}>{total ? <span className="small muted">{r.reported}/{r.expected}</span> : <><Flags codes={r.flags} />{r.comment && !cols.includes("comment") ? <span className="cm" title={r.comment}> 💬</span> : null}</>}</td>;
      case "status": return <td key={k} className={np}>{total ? null : <StatusBadge s={r.status} t={t} />}</td>;
      case "comment": return <td key={k} className="small">{total ? null : r.comment ?? ""}</td>;
      default: return <td key={k} />;
    }
  };
  let lastSector: string | null = null;
  return (
    <>
      <PageHead over={t("over.reports")} title={title} sub={sub}>
        <a className="btn" href={"/xlsx/report" + qs({ ...base, cols: colsParam })}>{t("btn.excel")}</a>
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
      <details className="colpick noprint">
        <summary>{t("rep.cols")} <span className="muted small">({cols.length}/{all.length}{custom ? " · " + t("rep.cols_custom") : ""})</span></summary>
        <form method="get" data-colpick={colCookie(u.id)}>
          {Object.entries(base).map(([k, v]) => (v === null || v === undefined || v === "" ? null : <input key={k} type="hidden" name={k} value={String(v)} />))}
          <input type="hidden" name="colset" value="1" />
          <p className="muted small">{t("rep.cols_hint")}</p>
          <label className="colall"><input type="checkbox" data-checkall=".colpick .pickc" defaultChecked={cols.length === all.length} /> {t("rep.cols_all")}</label>
          <div className="colgrid">
            {all.map((k) => (
              <label key={k}><input type="checkbox" className={k === "kpi" ? undefined : "pickc"} name="c" value={k} defaultChecked={cols.includes(k)} disabled={k === "kpi"} /> {t("col." + k)}</label>
            ))}
            <input type="hidden" name="c" value="kpi" />
          </div>
          <div className="actions">
            <button className="btn primary" type="submit">{t("rep.cols_apply")}</button>
            <button className="btn" type="submit" name="colreset" value="1">{t("rep.cols_reset")}</button>
          </div>
        </form>
      </details>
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
          <th>{t("col.no")}</th>
          {lead.map((k) => <th key={k}>{t("col." + k)}</th>)}
          {mid.map((k) => <th key={k} className={NOPRINT.has(k) ? "noprint" : undefined}>{t("col." + k)}</th>)}
        </tr></thead>
        <tbody>
          {groups.map((g, gi) => {
            const head = mode === "location" && g.sectorName !== lastSector ? (lastSector = g.sectorName, <tr className="grp"><td colSpan={ncols}>{g.sectorName}</td></tr>) : null;
            const showTotal = !!g.total && mode === "sector";
            const span = mode === "sector" ? g.rows.length : 1;
            const leadCell: Record<string, React.ReactNode> = {
              code: <a href={`/kpi/${g.kpiId}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status })}>{g.code}</a>,
              kpi: g.kpiName, unit: g.unit ?? "",
            };
            return (
              <Fragment key={g.kpiId}>
                {head}
                {g.rows.map((r, i) => (
                  <tr key={r.locationId} className={`${i === 0 ? "first" : ""} ${r.reported ? "" : "missing"}`}>
                    {i === 0 ? (
                      <>
                        <td rowSpan={span} className="n">{gi + 1}</td>
                        {lead.map((k) => <td key={k} rowSpan={span}>{leadCell[k]}</td>)}
                      </>
                    ) : null}
                    {mid.map((k) => cell(k, r, false))}
                  </tr>
                ))}
                {showTotal ? (
                  <tr className="total">
                    <td colSpan={1 + lead.length + (mid[0] === "location" ? 1 : 0)}>{t("rep.total")}</td>
                    {mid.filter((k) => k !== "location").map((k) => cell(k, g.total!, true))}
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
