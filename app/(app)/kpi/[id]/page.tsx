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
  const year: { pno: number; label: string; total: Total | null; planTd: number | null; expected: number | null }[] = [];
  if (sel.fy && sel.pt) {
    const all = await Promise.all(Array.from({ length: sel.pt.periodsPerYear }, (_, i) => computeF(sel, { kpiId: id }, i + 1)));
    all.forEach((gs, i) => {
      if (!gs.length) return;
      const g = gs[0];
      const planTd = aggregate(g.rows.map((r) => r.planTd), g.aggKind), annual = aggregate(g.rows.map((r) => r.annualPlan), g.aggKind);
      year.push({ pno: i + 1, label: periodLabel(sel.pt, i + 1), total: groupTotal(g), planTd, expected: expectedOf(planTd, annual, g.higherIsBetter) });
      if (i + 1 > sel.pno) return;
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
      {year.length ? (
        <>
          <h2>{t("kpi.year_track")}</h2>
          <p className="small muted">{t("kpi.year_track_help")}</p>
          <YearChart year={year} t={t} cur={sel.pno} />
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th>{t("flt.pno")}</th><Th t={t} k="col.month_actual" /><Th t={t} k="col.actual" /><Th t={t} k="col.plan_td" /><Th t={t} k="col.pct_annual" /><Th t={t} k="col.expected_pct" /><Th t={t} k="col.gap" /><Th t={t} k="col.pct_td" /></tr></thead>
            <tbody>
              {year.map(({ pno, label, total: x, planTd, expected }) => {
                const has = !!x && x.actual !== null;
                const g = has && x!.pctAnnual !== null && expected !== null ? x!.pctAnnual! - expected : null;
                return (
                  <tr key={pno} className={`${pno === sel.pno ? "cur" : ""} ${has ? "" : "muted"}`}>
                    <td>{label}</td>
                    <td className="n">{has ? fmtNum(x!.monthActual) : ""}</td>
                    <td className="n"><b>{has ? fmtNum(x!.actual) : ""}</b></td>
                    <td className="n">{fmtNum(planTd)}</td>
                    <td className="n"><b>{has ? fmtPct(x!.pctAnnual) : ""}</b></td>
                    <td className="n">{fmtPct(expected)}</td>
                    <td className={`n ${g === null ? "" : g >= 0 ? "good-text" : "bad-text"}`}>{g === null ? "" : `${g >= 0 ? "▲ +" : "▼ "}${(g * 100).toFixed(1)} ${t(g >= 0 ? "kpi.ahead" : "kpi.behind")}`}</td>
                    <td>{has && x!.pctTd !== null ? <><Bar v={x!.pctTd} bands={bands} /> {fmtPct(x!.pctTd)}</> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </>
      ) : null}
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

/** Sarara lama: % Karoora Waggaa (raawwii, ji'oota gabaafaman) fi % Eegamu (karoora, waggaa guutuu). Y tokko (0–100%+). */
function YearChart({ year, t, cur }: { year: { pno: number; label: string; total: Total | null; expected: number | null }[]; t: (k: string) => string; cur: number }) {
  const W = 760, H = 260, L = 44, R = 16, T = 16, B = 34;
  const n = year.length;
  const act = year.map((y) => (y.total && y.total.actual !== null ? y.total.pctAnnual : null));
  const exp = year.map((y) => y.expected);
  const vals = [...act, ...exp].filter((v): v is number => v !== null);
  if (!vals.length) return null;
  const max = Math.max(1, Math.ceil(Math.max(...vals) * 4) / 4);
  const x = (i: number) => L + (n > 1 ? (i * (W - L - R)) / (n - 1) : 0);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = (a: (number | null)[]) => a.map((v, i) => (v === null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(" ");
  const ticks = Array.from({ length: Math.round(max / 0.25) + 1 }, (_, i) => i * 0.25);
  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const lastA = act.reduce<number>((p, v, i) => (v !== null ? i : p), -1);
  return (
    <div className="card yearchart">
      <div className="small legend-row">
        <span><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#1f8a4c" strokeWidth="2.5" /></svg> {t("kpi.chart_actual")}</span>{" "}
        <span><svg width="22" height="8"><line x1="0" y1="4" x2="22" y2="4" stroke="#8a8f98" strokeWidth="2" strokeDasharray="5 4" /></svg> {t("kpi.chart_expected")}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={t("kpi.year_track")}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e6e8eb" strokeWidth="1" /><text x={L - 6} y={y(v) + 4} fontSize="11" textAnchor="end" fill="#6b7280">{Math.round(v * 100)}%</text></g>)}
        {year.map((p, i) => <text key={p.pno} x={x(i)} y={H - 12} fontSize="11" textAnchor="middle" fill={p.pno === cur ? "#111827" : "#6b7280"} fontWeight={p.pno === cur ? 700 : 400}>{p.pno}</text>)}
        <polyline points={path(exp)} fill="none" stroke="#8a8f98" strokeWidth="2" strokeDasharray="5 4" />
        <polyline points={path(act)} fill="none" stroke="#1f8a4c" strokeWidth="2.5" strokeLinejoin="round" />
        {year.map((p, i) => (
          <g key={p.pno}>
            <rect x={x(i) - (W - L - R) / Math.max(1, n - 1) / 2} y={T} width={(W - L - R) / Math.max(1, n - 1)} height={H - T - B} fill="transparent">
              <title>{`${p.label}\n${t("kpi.chart_actual")}: ${act[i] === null ? "–" : pct(act[i]!)}\n${t("kpi.chart_expected")}: ${exp[i] === null ? "–" : pct(exp[i]!)}`}</title>
            </rect>
            {act[i] !== null ? <circle cx={x(i)} cy={y(act[i]!)} r="4" fill="#1f8a4c" stroke="#fff" strokeWidth="2" pointerEvents="none" /> : null}
          </g>
        ))}
        {lastA >= 0 ? <text x={x(lastA)} y={y(act[lastA]!) - 10} fontSize="12" fontWeight="700" textAnchor="middle" fill="#111827">{pct(act[lastA]!)}</text> : null}
      </svg>
    </div>
  );
}
