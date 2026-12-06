import prisma from "@/lib/prisma";
import { requireUser, scope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows, compute } from "@/lib/calc";
import { selection, int, type SP } from "@/lib/period";
import { sectorsFor, locationsFor, qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import { BandBadge, Flags, PageHead, PeriodFilter, SelectF, Th, ColumnLegend } from "@/components/ui";
import { approveAction } from "@/app/actions/entry";

type Cnt = { expected: number; draft: number; submitted: number; approved: number; returned: number };

export default async function ApprovePage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canApprove");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const { fy, pt, pno } = sel;
  const [sc, sl, kw] = scope(u);
  const sectorId = int(sp, "sector"), locationId = int(sp, "location");
  const [sectors, locations] = await Promise.all([sectorsFor(u, false), locationsFor(u, false)]);
  const groups = fy && pt ? await compute(fy, pt, pno, { sectorId, locationId, scopeSector: sc, scopeLocation: sl, scopeKpi: kw }) : [];
  const all = allRows(groups);
  const rows = all.filter((r) => r.status === "submitted");
  const matrix = new Map<string, Cnt>();
  const secCols: [number, string][] = [], locRows: [number, string][] = [];
  for (const r of all) {
    const k = `${r.locationId}:${r.sectorId}`;
    const c = matrix.get(k) ?? { expected: 0, draft: 0, submitted: 0, approved: 0, returned: 0 };
    matrix.set(k, c);
    c.expected++;
    if (r.status) c[r.status as keyof Cnt]++;
    if (!secCols.some(([id]) => id === r.sectorId)) secCols.push([r.sectorId, r.sectorName]);
    if (!locRows.some(([id]) => id === r.locationId)) locRows.push([r.locationId, r.locationName]);
  }
  const perPeriod = fy && pt ? await prisma.entry.groupBy({
    by: ["periodNo"], _count: { _all: true }, orderBy: { periodNo: "asc" },
    where: { fyId: fy.id, periodTypeId: pt.id, status: "submitted", ...(sc ? { kpi: { sectorId: sc } } : {}), ...(sl ? { locationId: sl } : {}) },
  }) : [];
  const key = JSON.stringify([fy?.id, pt?.id, pno, sectorId, locationId, sp.f ?? ""]);
  return (
    <>
      <PageHead over={t("over.data")} title={t("appr.title")} sub={t("appr.help")} />
      <form className="filters" method="get" key={key}>
        <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} blank={sectors.length > 1 ? t("flt.all") : null} />
        <SelectF name="location" label={t("flt.location")} options={locations} current={locationId} blank={locations.length > 1 ? t("flt.all") : null} />
        <PeriodFilter sel={sel} t={t} showStatus={false} />
      </form>
      <ColumnLegend t={t} />
      {perPeriod.length ? (
        <p className="small">{t("appr.per_period")}{" "}
          {perPeriod.map((p) => <a key={p.periodNo} href={"/mirkaneessa" + qs({ fy: fy?.id, pt: pt?.id, pno: p.periodNo })} className={`chip ${p.periodNo === pno ? "on" : ""}`}>{pt?.name} {p.periodNo}: {p._count._all}</a>)}
        </p>
      ) : null}
      <h2>{t("appr.status_matrix")}</h2>
      <div className="tblwrap"><table className="tbl small">
        <thead><tr><th>{t("col.location")}</th>{secCols.map(([id, n]) => <th key={id}>{n}</th>)}</tr></thead>
        <tbody>{locRows.map(([lid, ln]) => (
          <tr key={lid}><td>{ln}</td>{secCols.map(([sid]) => {
            const c = matrix.get(`${lid}:${sid}`);
            return <td key={sid} className="mx">{c ? <>
              <span className="st st-approved" title={t("status.approved")}>{c.approved}</span>{" "}
              <span className="st st-submitted" title={t("status.submitted")}>{c.submitted}</span>{" "}
              <span className="st st-draft" title={t("status.draft")}>{c.draft + c.returned}</span>{" "}
              <span className="muted">/ {c.expected}</span></> : null}</td>;
          })}</tr>))}
        </tbody>
      </table></div>
      <p className="small muted">{t("appr.matrix_legend")}</p>
      <h2>{t("appr.pending")} ({rows.length})</h2>
      {rows.length ? (
        <form action={approveAction} key={"a" + key}>
          <input type="hidden" name="fy" value={fy?.id} /><input type="hidden" name="pt" value={pt?.id} /><input type="hidden" name="pno" value={pno} />
          <input type="hidden" name="sector" value={sectorId ?? ""} /><input type="hidden" name="location" value={locationId ?? ""} />
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th><input type="checkbox" data-checkall=".pick" /></th><th>{t("col.location")}</th><th>{t("col.code")}</th><th>{t("col.kpi")}</th>
              <Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><th>{t("col.male")}</th><th>{t("col.female")}</th>
              <Th t={t} k="col.pct_td" /><th>{t("col.band")}</th><th>{t("col.flags")}</th><th>{t("col.comment")}</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.entryId!}>
                <td><input type="checkbox" className="pick" name="ids" value={r.entryId!} /></td><td>{r.locationName}</td><td>{r.code}</td><td>{r.kpiName}</td>
                <td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.planTd)}</td><td className="n"><b>{fmtNum(r.actual)}</b></td>
                <td className="n">{fmtNum(r.male)}</td><td className="n">{fmtNum(r.female)}</td><td className="n">{fmtPct(r.pctTd)}</td><td><BandBadge b={r.band} /></td>
                <td><Flags codes={r.flags} /></td><td className="small">{r.comment ?? ""}</td>
              </tr>))}
            </tbody>
          </table></div>
          <div className="bar-actions">
            <button className="btn primary" name="action" value="approve">{t("btn.approve")}</button>
            <input name="reason" placeholder={t("appr.reason")} className="wide" />
            <button className="btn danger" name="action" value="return">{t("btn.return")}</button>
          </div>
        </form>
      ) : <div className="card">{t("appr.none")}</div>}
    </>
  );
}
