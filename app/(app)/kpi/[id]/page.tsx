import { Fragment } from "react";
import { notFound, forbidden } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser, can, kpiInScope } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { getBands, groupTotal, aggregate, expectedOf, type Row, type Total } from "@/lib/calc";
import { filters, computeF } from "@/lib/view";
import { periodLabel, type SP } from "@/lib/period";
import { fmtNum, fmtPct } from "@/lib/format";
import { Bar, PageHead, PeriodFilter, Th } from "@/components/ui";
import { score } from "@/lib/score";

export default async function KpiDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const k = await prisma.kpi.findUnique({ where: { id }, include: { sector: true, unit: true, direction: true, planMethod: true, aggregation: true } });
  if (!k) notFound();
  if (!kpiInScope(u, k, null, true)) forbidden();
  const sel = await filters(await searchParams, u, t);
  const bands = await getBands();
  const trend: { pno: number; label: string; rows: Map<number, Row>; total: Total | null }[] = [];
  let locs: [number, string][] = [];
  // Hordoffii waggaa: yeroo 1 hanga dhuma waggaa (ji'oonni hin dhufne % eegamu qofa); gabatee aanaalee hanga yeroo filatameetti
  // planTd/expected: aanaalee hundaaf (gabaasuu baatanis), akka ji'oonni dhufan illee karoora eegamu agarsiisan
  const year: { pno: number; label: string; total: Total | null; annual: number | null; baseline: number | null; expected: number | null }[] = [];
  if (sel.fy && sel.pt) {
    const all = await Promise.all(Array.from({ length: sel.pno }, (_, i) => computeF(sel, { kpiId: id }, i + 1)));
    all.forEach((gs, i) => {
      if (!gs.length) return;
      const g = gs[0];
      const planTd = aggregate(g.rows.map((r) => r.planTd), g.aggKind), annual = aggregate(g.rows.map((r) => r.annualPlan), g.aggKind);
      year.push({ pno: i + 1, label: periodLabel(sel.pt, i + 1), total: groupTotal(g), annual, baseline: aggregate(g.rows.map((r) => r.baseline), g.aggKind), expected: expectedOf(planTd, annual, g.higherIsBetter) });
      if (!locs.length) locs = g.rows.map((r) => [r.locationId, r.locationName]);
      trend.push({ pno: i + 1, label: periodLabel(sel.pt, i + 1), rows: new Map(g.rows.map((r) => [r.locationId, r])), total: groupTotal(g) });
    });
  }
  const dl: [string, React.ReactNode][] = [
    [t("col.unit"), k.unit?.name ?? ""], [t("f.direction_id"), k.direction?.name ?? ""],
    [t("f.plan_method_id"), <>{k.planMethod?.name ?? ""}{k.planMethod?.description ? <small className="muted"> ({k.planMethod.description})</small> : null}</>],
    [t("f.aggregation_id"), k.aggregation?.name ?? ""], [t("f.gender_split"), k.genderSplit ? t("yes") : t("no")],
    [t("f.formula"), k.formula ?? ""], [t("f.data_source"), k.dataSource ?? ""], [t("f.frequency"), k.frequency ?? ""],
    [t("f.owner"), k.owner ?? ""], [t("f.notes"), k.notes ?? ""],
  ];
  return (
    <>
      <PageHead over={t("over.reports")} title={`${k.code} – ${k.name}`} sub={k.sector.name}>
        {can(u, "canAdmin") ? <a className="btn" href={`/bulchiinsa/kpi/${k.id}`}>{t("btn.edit")}</a> : null}
      </PageHead>
      <div className="card"><dl className="def">{dl.map(([a, b], i) => <Fragment key={i}><dt>{a}</dt><dd>{b}</dd></Fragment>)}</dl></div>
      <form className="filters" method="get" key={`${sel.fy?.id}-${sel.pt?.id}-${sel.pno}-${sel.status}`}>
        <PeriodFilter sel={sel} t={t} status={sel.status} statusOpts={sel.statusOpts} />
      </form>
      {year.length ? (() => {
        // Raawwiin ji'a kamiyyuu karoora waggaa (karoora ijoo) irratti herregama: Raawwii waliigalaa hanga ammaa ÷ Karoora Waggaa
        const last = [...year].reverse().find((y) => y.total && y.total.actual !== null) ?? null;
        const cur = year[year.length - 1];
        const done = last?.total?.actual ?? null, annual = cur.annual;
        const hib = k.direction ? k.direction.higherIsBetter : true;
        const pct = score(done, annual, hib, cur.baseline);
        const left = hib && done !== null && annual !== null ? Math.max(0, annual - done) : null;
        const gap = pct !== null && cur.expected !== null ? pct - cur.expected : null;
        return (
          <>
            <h2>{t("kpi.year_track")}</h2>
            <div className="tiles">
              <div className="tile"><span>{t("col.annual_plan")}</span><b>{fmtNum(annual)}</b></div>
              <div className="tile"><span>{t("col.total_achieved")}</span><b>{fmtNum(done)}</b><small>{last ? t("kpi.through", { period: last.label }) : ""}</small></div>
              <div className="tile"><span>{t("col.pct_annual")}</span><b>{fmtPct(pct)}</b>{pct !== null ? <span className="bar"><span style={{ width: `${Math.min(pct * 100, 100)}%`, background: "#1f8a4c" }} /></span> : null}</div>
              {left !== null ? <div className="tile"><span>{t("col.remaining")}</span><b>{fmtNum(left)}</b></div> : null}
              <div className="tile" title={t("help.expected_pct")}><span>{t("col.expected_pct")}</span><b>{fmtPct(cur.expected)}</b>
                {gap !== null ? <small className={gap >= 0 ? "good-text" : "bad-text"}>{gap >= 0 ? "▲ +" : "▼ "}{(gap * 100).toFixed(1)} {t(gap >= 0 ? "kpi.ahead" : "kpi.behind")}</small> : null}</div>
            </div>
            <p className="small muted">{t("kpi.year_track_help")}</p>
            <div className="tblwrap"><table className="tbl">
              <thead><tr><th>{t("flt.pno")}</th><Th t={t} k="col.month_actual" /><Th t={t} k="col.total_achieved" /></tr></thead>
              <tbody>
                {year.map(({ pno, label, total: x }) => (
                  <tr key={pno} className={x && x.actual !== null ? "" : "muted"}>
                    <td>{label}</td>
                    <td className="n">{x && x.actual !== null ? fmtNum(x.monthActual) : ""}</td>
                    <td className="n"><b>{x && x.actual !== null ? fmtNum(x.actual) : ""}</b></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </>
        );
      })() : null}
      <h2>{t("kpi.trend")}</h2>
      <div className="tblwrap"><table className="tbl">
        <thead>
          <tr><th>{t("flt.pno")}</th>{locs.map(([lid, n]) => <th key={lid} colSpan={2}>{n}</th>)}<th colSpan={4}>{t("rep.total")}</th></tr>
          <tr><th />{locs.map(([lid]) => [<Th key={lid + "a"} t={t} k="col.actual" />, <Th key={lid + "p"} t={t} k="col.pct_td" />])}<Th t={t} k="col.annual_plan" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><Th t={t} k="col.pct_annual" /></tr>
        </thead>
        <tbody>
          {trend.map((p) => (
            <tr key={p.pno}><td>{p.label}</td>
              {locs.map(([lid]) => {
                const r = p.rows.get(lid);
                return [<td key={lid + "a"} className="n">{r ? fmtNum(r.actual) : ""}</td>,
                  <td key={lid + "p"}>{r && r.pctTd !== null ? <><Bar v={r.pctTd} bands={bands} /> {fmtPct(r.pctTd)}</> : null}</td>];
              })}
              <td className="n">{p.total ? fmtNum(p.total.annualPlan) : ""}</td>
              <td className="n">{p.total ? fmtNum(p.total.actual) : ""}</td>
              <td>{p.total && p.total.pctTd !== null ? <><Bar v={p.total.pctTd} bands={bands} /> {fmtPct(p.total.pctTd)}</> : null}</td>
              <td className="n">{p.total ? fmtPct(p.total.pctAnnual) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </>
  );
}

