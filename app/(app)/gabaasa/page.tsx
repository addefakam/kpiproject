import { Fragment } from "react";
import type React from "react";
import { requireUser, can } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows, bandFor, groupTotal, getBands, summarize, type Group } from "@/lib/calc";
import { setting, settingNum } from "@/lib/settings";
import { RepChart, type BarItem } from "@/components/repchart";
import { GroupedBarChart, type GroupedSeries } from "@/components/groupedchart";
import { reportData } from "@/lib/reports";
import { computeF, qs } from "@/lib/view";
import { fmtNum, fmtPct } from "@/lib/format";
import type { SP } from "@/lib/period";
import { LEAD, REPORT_COLUMNS, colCookie, reportColumns, type ColKey, ALWAYS } from "@/lib/repcols";
import { SummaryTable } from "@/components/summary";
import { BandBadge, Flags, MultiSelectF, PageHead, PeriodFilter, SelectF, StatusBadge, Th, ColumnLegend } from "@/components/ui";

const NOPRINT = new Set<string>(["flags", "status"]);

export default async function Report({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser();
  const t = await getT();
  const sp = await searchParams;
  const { sel, mode, sectorIds, groups, title, sub } = await reportData(sp, u, t);
  const multi = mode === "sector" && sectorIds.length > 1;
  const bands = await getBands();
  const all = REPORT_COLUMNS.filter((k) => mode === "sector" || k !== "location");
  const base = { mode, fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status, sector: mode === "sector" ? sectorIds : sel.sectorId, location: mode === "location" ? sel.locationId : null };
  // gabatee cuunfaa: link damee/aanaa filannoo yeroo/haala eeggata (akkuma Daashboordii)
  const tblBase = { fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status };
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
  // Chaartii: qindaa'ina irraa (safartuu, sarara karooraa, gatii olaanaa)
  const measure = (await setting("report_chart_measure", "pct_td")) === "pct_annual" ? "pctAnnual" : "pctTd";
  const mLabel = t(measure === "pctAnnual" ? "col.pct_annual" : "col.pct_td");
  const target = await settingNum("report_chart_target", 1);
  const cmax = await settingNum("report_chart_max", 1.5);
  const kpiHref = (id: number) => `/kpi/${id}` + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status });
  const stat = (k: string, v: React.ReactNode, h?: string) => <div key={k} title={h ? t(h) : undefined}><span>{k}{h ? <span className="qi"> ⓘ</span> : null}</span><b>{v}</b></div>;
  const buildKpiBars = (gs: Group[]): BarItem[] => gs.map((g) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const src: any = mode === "sector" ? groupTotal(g) : g.rows[0];
    const v: number | null = src ? src[measure] ?? null : null;
    const r0 = g.rows[0];
    const detail = (
      <>
        <div className="vstats">
          {stat(t("col.annual_plan"), fmtNum(src?.annualPlan ?? null) || "–", "help.annual_plan")}
          {stat(t("col.plan_td"), fmtNum(src?.planTd ?? null) || "–", "help.plan_td")}
          {stat(t("col.actual"), fmtNum(src?.actual ?? null) || "–", "help.actual")}
          {g.genderSplit ? stat(`${t("col.male")} / ${t("col.female")}`, `${fmtNum(src?.male ?? null) || "–"} / ${fmtNum(src?.female ?? null) || "–"}`) : null}
          {stat(t("col.pct_td"), <>{fmtPct(src?.pctTd ?? null) || "–"} <BandBadge b={bandFor(bands, src?.pctTd ?? null)} /></>, "help.pct_td")}
          {stat(t("col.pct_annual"), fmtPct(src?.pctAnnual ?? null) || "–", "help.pct_annual")}
          {mode === "sector" && src ? stat(t("rep.tip_reported"), `${src.reported}/${src.expected}`) : null}
          {mode === "location" && r0 ? stat(t("col.rank"), r0.rank ?? "–") : null}
          {mode === "location" && r0 ? stat(t("col.status"), <StatusBadge s={r0.status} t={t} />) : null}
        </div>
        {mode === "sector" ? (
          <div className="tblwrap"><table className="tbl">
            <thead><tr><th>{t("col.location")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><Th t={t} k="col.pct_annual" /><th>{t("col.rank")}</th><th>{t("col.band")}</th><th>{t("col.flags")}</th><th>{t("col.status")}</th></tr></thead>
            <tbody>
              {[...g.rows].sort((x, y) => (x.rank ?? 1e9) - (y.rank ?? 1e9)).map((r) => (
                <tr key={r.locationId} className={r.reported ? "" : "missing"}>
                  <td>{r.locationName}</td><td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.planTd)}</td><td className="n"><b>{fmtNum(r.actual)}</b></td>
                  <td className="n">{fmtPct(r.pctTd)}</td><td className="n">{fmtPct(r.pctAnnual)}</td><td className="n">{r.rank ?? ""}</td><td><BandBadge b={r.band} /></td>
                  <td><Flags codes={r.flags} /></td><td><StatusBadge s={r.status} t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : r0 ? (
          <>
            {r0.flags.length ? <p className="small">{t("col.flags")}: <Flags codes={r0.flags} /></p> : null}
            {r0.comment ? <p className="small">{t("col.comment")}: {r0.comment}</p> : null}
          </>
        ) : null}
        <div className="links">
          <a className="btn" href={kpiHref(g.kpiId)}>{t("rep.detail_kpi_page")}</a>
          <a className="btn" href="#" data-show-row={`tr[data-k="${g.kpiId}"]`}>{t("rep.show_in_table")}</a>
        </div>
      </>
    );
    // % hin herregamne yoo ta'e: sababa isaa (Karoora hin jiru / hin gabaafamne) column irratti agarsiisi
    const act: number | null = src?.actual ?? null;
    const plan: number | null = measure === "pctAnnual" ? src?.annualPlan ?? null : src?.planTd ?? null;
    const empty = v !== null ? undefined
      : act === null ? t("dash.col.missing")
      : !plan ? `${t("col.actual")}: ${fmtNum(act)} · ${t("rep.no_plan")}` : undefined;
    return {
      empty,
      key: g.kpiId, label: `${g.code} · ${g.kpiName}`, short: g.kpiName, sub: mode === "location" ? g.sectorName : g.unit ?? undefined, value: v, band: bandFor(bands, v), detail,
      tip: [[t("col.annual_plan"), fmtNum(src?.annualPlan ?? null)], [t("col.plan_td"), fmtNum(src?.planTd ?? null)], [t("col.actual"), fmtNum(src?.actual ?? null)], [t("col.pct_td"), fmtPct(src?.pctTd ?? null)], [t("col.pct_annual"), fmtPct(src?.pctAnnual ?? null)],
        ...(mode === "sector" && src ? [[t("rep.tip_reported"), `${src.reported}/${src.expected}`] as [string, string]] : [])],
    };
  });
  const locBars: BarItem[] = mode === "sector" && groups.length
    ? summarize(allRows(groups), bands, (r) => [r.locationId, r.locationName, r.lsort]).map((s) => {
        const v = measure === "pctAnnual" ? s.avgAnnual : s.avgTd;
        const detail = (
          <>
            <div className="vstats">
              {stat(t("dash.col.avg_td"), <>{fmtPct(s.avgTd) || "–"} <BandBadge b={s.band} /></>)}
              {stat(t("dash.col.avg_annual"), fmtPct(s.avgAnnual) || "–")}
              {stat(t("rep.tip_reported"), `${s.reported}/${s.expected}`)}
              {stat(t("dash.col.flagged"), s.flagged)}
            </div>
            <div className="tblwrap"><table className="tbl">
              <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><th>{t("col.rank")}</th><th>{t("col.band")}</th><th>{t("col.status")}</th></tr></thead>
              <tbody>
                {groups.map((g) => {
                  const r = g.rows.find((x) => x.locationId === s.id);
                  return r ? (
                    <tr key={g.kpiId} className={r.reported ? "" : "missing"}>
                      <td><a href={kpiHref(g.kpiId)}>{g.code}</a></td><td>{g.kpiName}</td><td className="n">{fmtNum(r.planTd)}</td><td className="n"><b>{fmtNum(r.actual)}</b></td>
                      <td className="n">{fmtPct(r.pctTd)}</td><td className="n">{r.rank ?? ""}</td><td><BandBadge b={r.band} /></td><td><StatusBadge s={r.status} t={t} /></td>
                    </tr>
                  ) : null;
                })}
              </tbody>
            </table></div>
            <div className="links">
              <a className="btn" href={"/gabaasa" + qs({ mode: "location", location: s.id, sector: sel.sectorId, fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status })}>{t("rep.detail_location_page")}</a>
              <a className="btn" href="#" data-show-row={`tr[data-l="${s.id}"]`}>{t("rep.show_in_table")}</a>
            </div>
          </>
        );
        return { key: s.id, label: s.name, short: s.name, value: v, band: bandFor(bands, v), detail,
          tip: [[t("dash.col.avg_td"), fmtPct(s.avgTd)], [t("dash.col.avg_annual"), fmtPct(s.avgAnnual)], [t("rep.tip_reported"), `${s.reported}/${s.expected}`], [t("dash.col.flagged"), String(s.flagged)]] as [string, string][] };
      }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
    : [];
  // mode=aanaa, damee hin filatamne: raawwii aanaa sanaa dameedhaan (sector tokkoon tokkoon) walitti buusuu.
  const secBars: BarItem[] = mode === "location" && groups.length
    ? summarize(allRows(groups), bands, (r) => [r.sectorId, r.sectorName, r.ssort]).map((s) => {
        const v = measure === "pctAnnual" ? s.avgAnnual : s.avgTd;
        const sectorHref = "/gabaasa" + qs({ mode: "location", location: sel.locationId, sector: s.id, fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status });
        return {
          key: s.id, label: s.name, short: s.name, value: v, band: bandFor(bands, v), detail: null, href: sectorHref,
          tip: [[t("dash.col.avg_td"), fmtPct(s.avgTd)], [t("dash.col.avg_annual"), fmtPct(s.avgAnnual)], [t("rep.tip_reported"), `${s.reported}/${s.expected}`], [t("dash.col.flagged"), String(s.flagged)]] as [string, string][],
        };
      }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
    : [];
  const aanaaVsDamee = mode === "location" && !sel.sectorId && secBars.length > 0;
  // Chaartii: damee tokkoon tokkoo raawwiin isaa aanaa hunda keessatti (matrix damee × aanaa).
  const showDameeByAanaa = mode === "location" && !sel.sectorId;
  const dameeRows = showDameeByAanaa ? allRows(await computeF(sel, {})) : [];
  const dameeMatrix = new Map<number, Map<number, number | null>>();
  for (const s of sel.sectors) {
    const locSum = summarize(dameeRows.filter((r) => r.sectorId === s.id), bands, (r) => [r.locationId, r.locationName, r.lsort]);
    const inner = new Map<number, number | null>();
    for (const ls of locSum) inner.set(ls.id, measure === "pctAnnual" ? ls.avgAnnual : ls.avgTd);
    dameeMatrix.set(s.id, inner);
  }
  const SERIES_PALETTE = ["#1f8a4c", "#2f6fb0", "#c77708", "#8e44ad", "#c0392b", "#16a085", "#b9770e", "#0b6e7a", "#7a4f8d", "#5a6b7a"];
  // X=Damee (categories), barruun Aanaadhaan adda baasi (series=halluu aanaa).
  const sectorCats = sel.sectors.filter((s) => { const inner = dameeMatrix.get(s.id); return !!inner && [...inner.values()].some((v) => v !== null); });
  const aanaaSeries: GroupedSeries[] = sel.locations
    .filter((l) => sel.sectors.some((s) => { const v = dameeMatrix.get(s.id)?.get(l.id); return v !== null && v !== undefined; }))
    .map((l, i) => ({ id: l.id, name: l.name, color: SERIES_PALETTE[i % SERIES_PALETTE.length] }));
  // Chaartii Agarsiistuu × Aanaa (Damee tokkoon tokkoon): X = Agarsiistuu (KPI), bar = Aanaa/Waajjira hunda.
  // Chaartii tuquun gabatee Damee sanaa (Agarsiistuu hunda) jalatti bana.
  const kpiGroupsAll: Group[] = mode === "sector" ? groups
    : showDameeByAanaa ? await computeF(sel, {}) : await computeF(sel, { sectorId: sel.sectorId });
  const kpiLocs = sel.locations.filter((l) => kpiGroupsAll.some((g) => g.rows.some((r) => r.locationId === l.id)));
  // Bar: raawwii Aanaa / Waajjira tokkoon tokkoon qofa (halluu adda addaa); Ida'amni gabatee keessatti qofa.
  const kpiSeries: GroupedSeries[] = kpiLocs.map((l, i) => ({ id: l.id, name: l.name, color: SERIES_PALETTE[i % SERIES_PALETTE.length] }));
  const kpiSectors = sel.sectors
    .filter((s) => mode !== "sector" || sectorIds.includes(s.id))
    .map((s) => ({ s, gs: kpiGroupsAll.filter((g) => g.sectorId === s.id) }))
    .filter((x) => x.gs.length);
  // Column % hin qabne: Raawwii jiraatee Karoorri yoo hin jirre ibsa
  const kpiNote = (g: Group | undefined) => {
    if (!g) return undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const src: any = groupTotal(g) ?? g.rows[0];
    const act: number | null = src?.actual ?? null;
    const plan: number | null = measure === "pctAnnual" ? src?.annualPlan ?? null : src?.planTd ?? null;
    return act === null ? t("dash.col.missing") : !plan ? `${t("col.actual")}: ${fmtNum(act)} · ${t("rep.no_plan")}` : undefined;
  };
  const kpiCell = (g: Group, locId: number) => {
    const src = g.rows.find((r) => r.locationId === locId);
    return src ? ((src as unknown as Record<string, number | null>)[measure] ?? null) : null;
  };
  const kpiTable = (gs: Group[]) => (
    <div className="tblwrap"><table className="tbl gtbl">
      <thead>
        <tr><th rowSpan={2}>{t("col.kpi")}</th><th rowSpan={2}>{t("col.unit")}</th>
          {kpiLocs.map((l) => <th key={l.id} colSpan={2}>{l.name}</th>)}
          <th colSpan={5} className="gtot">{t("rep.total")}</th></tr>
        <tr>{kpiLocs.map((l) => [<Th key={l.id + "a"} t={t} k="col.actual" />, <Th key={l.id + "p"} t={t} k="col.pct_td" />])}
          <Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" /><Th t={t} k="col.actual" /><Th t={t} k="col.pct_td" /><Th t={t} k="col.pct_annual" /></tr>
      </thead>
      <tbody>
        {gs.map((g) => (
          <tr key={g.kpiId}>
            <td><a href={kpiHref(g.kpiId)}>{g.kpiName}</a> <span className="muted small">{g.code}</span></td><td>{g.unit ?? ""}</td>
            {kpiLocs.map((l) => {
              const r = g.rows.find((x) => x.locationId === l.id);
              return [<td key={l.id + "a"} className="n">{r ? fmtNum(r.actual) : ""}</td>,
                <td key={l.id + "p"} className="n">{r && r.pctTd !== null ? <span style={{ color: r.band?.color }}>{fmtPct(r.pctTd)}</span> : ""}</td>];
            })}
            <td className="n gtot">{fmtNum(groupTotal(g)?.annualPlan ?? null)}</td><td className="n">{fmtNum(groupTotal(g)?.planTd ?? null)}</td>
            <td className="n"><b>{fmtNum(groupTotal(g)?.actual ?? null)}</b></td><td className="n">{fmtPct(groupTotal(g)?.pctTd ?? null)} <BandBadge b={groupTotal(g)?.band ?? null} /></td>
            <td className="n">{fmtPct(groupTotal(g)?.pctAnnual ?? null)}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
  // Cuunfaa Dameedhaan/Aanaadhaan: mode aanaa irratti aanaalee hunda (damee filatame keessatti) akka Daashboordii agarsiisi
  const locScopeRows = mode === "location" ? (showDameeByAanaa ? dameeRows : allRows(await computeF(sel, { sectorId: sel.sectorId }))) : allRows(groups);
  const bySector = summarize(allRows(groups), bands, (r) => [r.sectorId, r.sectorName, r.ssort]);
  const byLocation = summarize(locScopeRows, bands, (r) => [r.locationId, r.locationName, r.lsort]);
  const detailsOpen = (await setting("report_details_open", "0")) === "1" || !!sp.colset || !!sp.colreset;
  let lastSector: string | null = null;
  return (
    <>
      <PageHead over={t("over.reports")} title={title} sub={sub}>
        <a className="btn" href={"/xlsx/report" + qs({ ...base, cols: colsParam })}>{t("btn.excel")}</a>
        <a className="btn" href={"/xlsx/data" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, sector: mode === "sector" && !multi ? sel.sectorId : null, location: mode === "location" ? sel.locationId : null, all_periods: 1 })}>{t("btn.export_data")}</a>
        <a className="btn" href={"/pptx" + qs({ fy: sel.fy?.id, pt: sel.pt?.id, pno: sel.pno, status: sel.status, sector: mode === "sector" ? sectorIds : [] })}>{t("btn.ppt")}</a>
        <button className="btn" type="button" data-print="">{t("btn.print")}</button>
      </PageHead>
      <form className="filters noprint" method="get" key={JSON.stringify(base)}>
        <label>{t("rep.mode")}
          <select name="mode" className="autosubmit" defaultValue={mode}>
            <option value="sector">{t("rep.mode_sector")}</option>
            <option value="location">{t("rep.mode_location")}</option>
          </select>
        </label>
        {mode === "sector" ? (sel.sectors.length > 1 ? (
          <MultiSelectF name="sector" label={t("flt.sector")} options={sel.sectors} selected={sectorIds} allLabel={t("rep.all_sectors")} applyLabel={t("rep.cols_apply")}
            summary={sectorIds.length === sel.sectors.length ? t("rep.all_sectors") : sectorIds.length === 1 ? sel.sectors.find((x) => x.id === sectorIds[0])?.name ?? "" : t("rep.n_sectors", { n: sectorIds.length })} />
        ) : <SelectF name="sector" label={t("flt.sector")} options={sel.sectors} current={sel.sectorId} />) : (
          <>
            <SelectF name="location" label={t("flt.location")} options={sel.locations} current={sel.locationId} />
            <SelectF name="sector" label={t("flt.sector")} options={sel.sectors} current={sel.sectorId} blank={t("flt.all")} />
          </>
        )}
        <PeriodFilter sel={sel} t={t} status={sel.status} statusOpts={sel.statusOpts} />
      </form>
      <ColumnLegend t={t} />
      {/* Cuunfaan (tiles) Daashboordii qofa irratti; Gabaasni gabatee fi chaartii qofa */}
      {bySector.length ? <SummaryTable t={t} caption={t("dash.by_sector")} data={bySector} bands={bands} link="sector" base={tblBase} reorder={can(u, "canAdmin")} /> : null}
      {byLocation.length ? <SummaryTable t={t} caption={t("dash.by_location")} data={byLocation} bands={bands} link="location" base={tblBase} /> : null}
      {kpiSectors.length && kpiLocs.length ? (
        <div className="kpiaanaa">
          {kpiSectors.map(({ s, gs }) => (
            <GroupedBarChart key={s.id} id={`ka-${s.id}`} title={`${s.name} · ${t("rep.chart_kpi_by_aanaa")} · ${mLabel}`} hint={t("rep.chart_kpi_by_aanaa_hint")}
              categories={gs.map((g) => ({ id: g.kpiId, name: g.kpiName }))} series={kpiSeries}
              value={(locId, kpiId) => { const g = gs.find((x) => x.kpiId === kpiId); return g ? kpiCell(g, locId) : null; }}
              max={cmax} target={target} targetLabel={t("rep.target")} noData={t("rep.no_data")}
              table={kpiTable(gs)} tableLabel={t("rep.show_table")} catNote={(kpiId) => kpiNote(gs.find((x) => x.kpiId === kpiId))} />
          ))}
        </div>
      ) : null}
      <div data-report-body="">
      {!groups.length ? <div className="card">{t("rep.empty")}</div> : (
        <>
          {multi ? (
            // Dameewwan baay'ee filataman: chaartii tokko tokkoonfuula qajeelcha (vertical), mit-mitii mitirraa hin qabatin.
            sel.sectors.filter((s) => sectorIds.includes(s.id)).map((s) => {
              const gs = groups.filter((g) => g.sectorId === s.id);
              if (!gs.length) return null;
              return <RepChart key={`ck-${s.id}`} id={`ck-${s.id}`} title={`${s.name} · ${mLabel}`} items={buildKpiBars(gs)} bands={bands} max={cmax} target={target} noData={t("rep.no_data")} targetLabel={t("rep.target")} hint={t("rep.chart_hint")} closeLabel={t("rep.detail_close")} />;
            })
          ) : aanaaVsDamee ? (
            <>
              <form className="filters noprint" method="get" style={{ marginTop: 12 }}>
                <input type="hidden" name="mode" value="location" />
                {sel.fy?.id != null ? <input type="hidden" name="fy" value={sel.fy.id} /> : null}
                {sel.pt?.id != null ? <input type="hidden" name="pt" value={sel.pt.id} /> : null}
                {sel.pno ? <input type="hidden" name="pno" value={sel.pno} /> : null}
                {sel.status ? <input type="hidden" name="status" value={sel.status} /> : null}
                <SelectF name="location" label={t("flt.location")} options={sel.locations} current={sel.locationId} />
              </form>
              <RepChart id="ck" title={`${t("rep.chart_aanaa_vs_damee")} · ${mLabel}`} items={secBars} bands={bands} max={cmax} target={target} noData={t("rep.no_data")} targetLabel={t("rep.target")} hint={t("rep.chart_hint")} closeLabel={t("rep.detail_close")} />
              {aanaaSeries.length > 0 && sectorCats.length > 0 ? (
                <GroupedBarChart id="cg" title={`${t("rep.chart_damee_by_aanaa")} · ${mLabel}`} hint={t("rep.chart_damee_by_aanaa_hint")} categories={sectorCats} series={aanaaSeries} value={(aanaaId, sectorId) => dameeMatrix.get(sectorId)?.get(aanaaId) ?? null} max={cmax} target={target} targetLabel={t("rep.target")} noData={t("rep.no_data")} />
              ) : null}
            </>
          ) : (
            <RepChart id="ck" title={`${t("rep.chart_kpi")} · ${mLabel}`} items={buildKpiBars(groups)} bands={bands} max={cmax} target={target} noData={t("rep.no_data")} targetLabel={t("rep.target")} hint={t("rep.chart_hint")} closeLabel={t("rep.detail_close")} />
          )}
          {locBars.length > 1 ? <RepChart id="cl" title={`${t("rep.chart_location")} · ${mLabel}`} items={locBars} bands={bands} max={cmax} target={target} noData={t("rep.no_data")} targetLabel={t("rep.target")} hint={t("rep.chart_hint")} closeLabel={t("rep.detail_close")} /> : null}
        </>
      )}
      <details className="repdetail" open={detailsOpen}>
        <summary>{t("rep.details")} <span className="muted small">· {t("rep.details_hint")}</span></summary>
        <div className="inner">
      <details className="colpick noprint">
        <summary>{t("rep.cols")} <span className="muted small">({cols.length}/{all.length}{custom ? " · " + t("rep.cols_custom") : ""})</span></summary>
        <form method="get" data-colpick={colCookie(u.id)}>
          {Object.entries(base).map(([k, v]) => (v === null || v === undefined || v === "" ? null : <input key={k} type="hidden" name={k} value={String(v)} />))}
          <input type="hidden" name="colset" value="1" />
          <p className="muted small">{t("rep.cols_hint")}</p>
          <label className="colall"><input type="checkbox" data-checkall=".colpick .pickc" defaultChecked={cols.length === all.length} /> {t("rep.cols_all")}</label>
          <div className="colgrid">
            {all.map((k) => (
              <label key={k}><input type="checkbox" className={ALWAYS.has(k) ? undefined : "pickc"} name="c" value={k} defaultChecked={cols.includes(k)} disabled={ALWAYS.has(k)} /> {t("col." + k)}</label>
            ))}
            {[...ALWAYS].map((k) => <input key={k} type="hidden" name="c" value={k} />)}
          </div>
          <div className="actions">
            <button className="btn primary" type="submit">{t("rep.cols_apply")}</button>
            <button className="btn" type="submit" name="colreset" value="1">{t("rep.cols_reset")}</button>
          </div>
        </form>
      </details>
      <div className="tblwrap"><table className="tbl report">
        <thead><tr>
          <th>{t("col.no")}</th>
          {lead.map((k) => <th key={k}>{t("col." + k)}</th>)}
          {mid.map((k) => <th key={k} className={NOPRINT.has(k) ? "noprint" : undefined}>{t("col." + k)}</th>)}
        </tr></thead>
        <tbody>
          {groups.map((g, gi) => {
            const head = (mode === "location" || multi) && g.sectorName !== lastSector ? (lastSector = g.sectorName, <tr className="grp"><td colSpan={ncols}>{g.sectorName}</td></tr>) : null;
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
                  <tr key={r.locationId} data-k={g.kpiId} data-l={r.locationId} className={`${i === 0 ? "first" : ""} ${r.reported ? "" : "missing"}`}>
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
        </div>
      </details>
      <p className="muted small">{t("rep.footnote")}</p>
      </div>
    </>
  );
}
