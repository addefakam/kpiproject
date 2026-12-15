import { Fragment } from "react";
import { requireUser, can } from "@/lib/auth";
import { getT, type TFn } from "@/lib/i18n";
import { allRows, activeRules, type Row } from "@/lib/calc";
import { entrySelection, ALL_LOC } from "@/lib/entrysel";
import { periodDue, type SP } from "@/lib/period";
import { qs } from "@/lib/view";
import { fmtNum, fmtPct, fmtRaw } from "@/lib/format";
import { settingNum } from "@/lib/settings";
import { editable, requiredCommentCodes } from "@/lib/workflow";
import { Flags, PageHead, PeriodFilter, StatusBadge, Th, ColumnLegend } from "@/components/ui";
import EntryGrid from "@/components/entrygrid";
import { saveEntryAction } from "@/app/actions/entry";
import { entryLockAction, unlockAction, weekVisibleAction } from "@/app/actions/locks";
import { loadLocks, entryLock, periodLock } from "@/lib/locks";
import { int } from "@/lib/period";
import { weeksFor, loadWeeks, prevToDate, defaultWeek } from "@/lib/weekly";
import { weekMode, monthOnly, type WeekVal, type WV } from "@/lib/weekcalc";

const dmy = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
const cid = (r: Row) => `${r.kpiId}_${r.locationId}`;
/** Mirkaneessa galtee irratti qofa ilaalamu (C1, C2, C7 galchii Excel qofaaf) */
const LIVE_KINDS = ["plan_missing", "actual_missing", "over_plan", "gender_mismatch", "decreased"];

/** Seelii galtee tokko (KPI × Aanaa): data-* herrega browser'f */
function cellData(r: Row, tol: number) {
  return {
    "data-plan": r.annualPlan ?? "", "data-ptd": r.planTd ?? "", "data-prev": r.prevActual ?? "",
    "data-exp": r.expectedPct ?? "", "data-hib": r.higherIsBetter ? 1 : 0, "data-base": r.baseline ?? "", "data-btd": r.baseTd ?? "", "data-split": r.genderSplit ? 1 : 0, "data-tol": tol,
    ...(r.inc ? { "data-inc": 1, "data-pm": r.prevMale ?? "", "data-pf": r.prevFemale ?? "" } : {}),
  };
}

type WMap = Map<string, WeekVal[]>;
const wkey = (r: Row) => `${r.kpiId}:${r.locationId}`;
const modeOf = (r: Row) => weekMode({ unit: r.unit, higherIsBetter: r.higherIsBetter, aggKind: r.aggKind });
const jv = (v: WV | null | undefined) => (v ? { a: v.actual, m: v.male, f: v.female } : null);

/** Galtee torbanaa: data-* herrega browser'f (torbanoota hunda, hanga ji'a darbee, gatii ji'aa duraanii) */
function weekData(r: Row, wMap: WMap, prev: Map<string, WV>) {
  const ws = wMap.get(wkey(r)) ?? [];
  return {
    "data-wmode": modeOf(r), "data-had": ws.length ? 1 : 0,
    "data-weeks": JSON.stringify(Object.fromEntries(ws.map((w) => [w.week, jv(w)]))),
    "data-wprev": JSON.stringify(jv(prev.get(wkey(r)))), "data-cur": JSON.stringify(jv(r)),
  };
}

/** Seelii torban tokkoo: Raawwii (fi Dhiira/Dubartii) */
function WeekInputs({ r, w, ed, t, wMap }: { r: Row; w: number; ed: boolean; t: TFn; wMap: WMap }) {
  const id = cid(r), v = (wMap.get(wkey(r)) ?? []).find((x) => x.week === w);
  if (!ed) return <div className="n">{fmtNum(v?.actual ?? null)}{r.genderSplit && v ? <div className="small muted">{fmtNum(v.male)} / {fmtNum(v.female)}</div> : null}</div>;
  return (
    <>
      <input className="num wk wa" data-w={w} name={`w${w}a_${id}`} defaultValue={fmtRaw(v?.actual ?? null)} inputMode="decimal" autoComplete="off" aria-label={`${r.code} ${r.locationName} ${t("week.n", { n: w })}`} />
      {r.genderSplit ? (
        <div className="mf">
          <input className="num wk wm" data-w={w} name={`w${w}m_${id}`} defaultValue={fmtRaw(v?.male ?? null)} placeholder={t("entry.male_short")} title={t("col.male")} inputMode="decimal" autoComplete="off" />
          <input className="num wk wf" data-w={w} name={`w${w}f_${id}`} defaultValue={fmtRaw(v?.female ?? null)} placeholder={t("entry.female_short")} title={t("col.female")} inputMode="decimal" autoComplete="off" />
        </div>
      ) : null}
    </>
  );
}

/** Raawwii Hanga Ammaa torbanoota irraa (dubbisuuf qofa; browser keessatti yeroo barreeffamu haaromfama) */
function ToDate({ r, ed, t, wMap }: { r: Row; ed: boolean; t: TFn; wMap: WMap }) {
  const ws = wMap.get(wkey(r)) ?? [];
  const mo = monthOnly(modeOf(r), ws);
  const legacy = !r.weekly && r.actual !== null;
  return (
    <>
      {ed ? <input className="num act calc" readOnly tabIndex={-1} defaultValue={fmtRaw(r.actual)} aria-label={t("week.to_date")} /> : <b>{fmtNum(r.actual)}</b>}
      {r.genderSplit ? (ed
        ? <div className="mf"><input className="num m calc" readOnly tabIndex={-1} defaultValue={fmtRaw(r.male)} title={t("col.male")} /><input className="num f calc" readOnly tabIndex={-1} defaultValue={fmtRaw(r.female)} title={t("col.female")} /></div>
        : <div className="small muted">{fmtNum(r.male)} / {fmtNum(r.female)}</div>) : null}
      {ws.length || !legacy ? <div className="small muted wsum">{t("week.month_only")}: <span className="wmo">{fmtNum(mo)}</span></div> : null}
      {legacy ? <div className="small wold" title={t("week.legacy_hint")}>{t("week.legacy", { v: fmtNum(r.actual) })}</div> : null}
    </>
  );
}

/** Galtee Raawwii (galtee ji'aa): Raawwii HANGA AMMAA (ida'ama jalqaba bara baajataa irraa) yeroo hunda kallattiin galfama (a/m/f) */
function MonthInput({ r, f, t }: { r: Row; f: "a" | "m" | "f"; t: TFn }) {
  const id = cid(r);
  const v = f === "a" ? r.actual : f === "m" ? r.male : r.female;
  const cls = { a: "act", m: "m", f: "f" }[f];
  const extra = f === "a" ? { "aria-label": `${r.code} ${r.locationName} ${t("col.actual")}` } : { placeholder: t(f === "m" ? "entry.male_short" : "entry.female_short"), title: t(f === "m" ? "col.male" : "col.female") };
  return <input className={`num ${cls}`} name={`${f}_${id}`} defaultValue={fmtRaw(v)} inputMode="decimal" autoComplete="off" {...extra} />;
}

/** Raawwii Ji'a Kanaa (KPI baay'inaa): Hanga Ammaa galfame − Hanga Ji'a Darbee; browser keessatti yeroo barreeffamu haaromfama.
 *  Hanga Ammaa haaraan kan ji'a darbee gadi yoo ta'e ni fudhatama, garuu akeekkachiisni ni mul'ata. */
function MonthCalc({ r, t }: { r: Row; t: TFn }) {
  if (!r.inc) return <span className="muted">—</span>;
  const drop = r.monthActual !== null && r.monthActual < 0;
  return (
    <span className="mocalc">
      <b className={`moval ${drop ? "bad-text" : ""}`} title={t("help.month_actual")}>{fmtNum(r.monthActual)}</b>
      {r.genderSplit ? <span className="small muted mog">{r.monthMale !== null || r.monthFemale !== null ? `${fmtNum(r.monthMale)} / ${fmtNum(r.monthFemale)}` : ""}</span> : null}
      <span className="small bad-text modrop" hidden={!drop}>⚠ {t("entry.month_drop")}</span>
    </span>
  );
}

/** % Karoora Waggaa − % Eegamu: dursa (+) / duubatti (−); browser keessatti yeroo barreeffamu haaromfama */
function Gap({ r, t }: { r: Pick<Row, "pctAnnual" | "expectedPct">; t: TFn }) {
  const g = r.pctAnnual === null || r.expectedPct === null ? null : r.pctAnnual - r.expectedPct;
  return <div className={`small gap ${g === null ? "" : g >= 0 ? "good-text" : "bad-text"}`} title={t("help.gap")}>{g === null ? "" : `${g >= 0 ? "▲ +" : "▼ "}${(g * 100).toFixed(1)} · ${t(g >= 0 ? "kpi.ahead" : "kpi.behind")}`}</div>;
}

export default async function EntryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sp = await searchParams;
  const { sel, locations, sectors, locId, allLoc, sectorId, load, loadAllSectors, cfg, weekly } = await entrySelection(sp, u);
  const { fy, pt, pno } = sel;
  const locParam = allLoc ? ALL_LOC : locId;
  const key = JSON.stringify([fy?.id, pt?.id, pno, locParam, sectorId]);
  const filtersForm = (
    <form className="filters" method="get" key={key}>
      <label>{t("flt.sector")}
        <select name="sector" className="autosubmit" defaultValue={sectorId ?? ""}>
          {sectors.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <label>{t("flt.location")}
        <select name="location" className="autosubmit" defaultValue={locParam ?? ""}>
          {locations.length > 1 ? <option value={ALL_LOC}>{t("entry.all_locations")}</option> : null}
          {locations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <PeriodFilter sel={sel} t={t} showStatus={false} />
    </form>
  );
  if (!fy || !pt || !(locId || allLoc) || !sectorId) {
    return (<><PageHead over={t("over.data")} title={t("entry.title")} sub={t("entry.help")} />{filtersForm}<div className="flash warning">{t("entry.no_setup")}</div></>);
  }
  const [groups, everySector, rules, need, tol, locks] = await Promise.all([
    load(), loadAllSectors(), activeRules(), requiredCommentCodes(), settingNum("gender_tolerance", 0.5), loadLocks(fy.id),
  ]);
  const admin = !!u.role.canAdmin;
  const rows = allRows(groups);
  // Galtee torbanaa (Ji'a): torbanoota fayyadamaan arguu danda'u; matrix keessatti torban tokko (wk)
  const userWeeks = weekly ? weeksFor(cfg, admin) : [];
  const [wMap, prevMap]: [WMap, Map<string, WV>] = weekly
    ? await Promise.all([loadWeeks(fy.id, pt.id, pno, allLoc ? null : locId), prevToDate(fy.id, pt.id, pno, allLoc ? null : locId)])
    : [new Map(), new Map()];
  const wkReq = int(sp, "wk");
  const wk = weekly ? (wkReq && userWeeks.includes(wkReq) ? wkReq : defaultWeek(fy, pno, userWeeks, cfg.count)) : null;
  const showWeeks = allLoc ? (wk ? [wk] : []) : userWeeks;
  const wd = (r: Row) => (weekly ? weekData(r, wMap, prevMap) : {});
  // Cufaa bulchaa (Bara + Yeroo, Damee/Aanaa): fayyadamaa bulchaa hin taaneef sararri cufame dubbisuuf qofa
  const eLock = new Map<string, boolean>(), edit = new Map<string, boolean>();
  for (const r of rows) {
    const lk = !!entryLock(locks, pt.id, pno, r.sectorId, r.locationId);
    eLock.set(cid(r), lk);
    edit.set(cid(r), (admin || !lk) && (await editable(u, r.entryId ? r.status : null, fy)));
  }
  const nLocked = [...eLock.values()].filter(Boolean).length;
  const anyEdit = [...edit.values()].some(Boolean);
  const pLockNow = periodLock(locks, pt.id, pno);
  const here = "/galtee" + qs({ fy: fy.id, pt: pt.id, pno, location: locParam, sector: sectorId, wk: allLoc ? wk : null });
  // Ji'a cufuu: booda ji'a banaa itti aanutti darbi (pno malee)
  const afterClose = "/galtee" + qs({ fy: fy.id, pt: pt.id, location: locParam, sector: sectorId });
  const pname = sel.periodOpts.find(([n]) => n === pno)?.[1] ?? String(pno);
  const due = periodDue(fy, pt, pno);
  const sectorName = sectors.find((s) => s.id === sectorId)?.name ?? "";
  const locName = allLoc ? t("entry.all_locations") : locations.find((l) => l.id === locId)?.name ?? "";
  const liveRules = rules.filter((r) => LIVE_KINDS.includes(r.kind)).map((r) => ({ code: r.code, kind: r.kind, param: r.param }));
  // Damee hundaaf: Raawwii guutame / sarara eegamu (Aanaa filatame keessatti)
  const prog = new Map<number, { done: number; total: number; returned: number }>();
  for (const r of allRows(everySector)) {
    const p = prog.get(r.sectorId) ?? { done: 0, total: 0, returned: 0 };
    p.total++; if (r.actual !== null) p.done++; if (r.status === "returned") p.returned++;
    prog.set(r.sectorId, p);
  }
  const tab = (id: number) => "/galtee" + qs({ fy: fy.id, pt: pt.id, pno, location: locParam, sector: id, wk: allLoc ? wk : null });
  const matrixLocs = allLoc ? locations.filter((l) => rows.some((r) => r.locationId === l.id)) : [];
  const anySplit = groups.some((g) => g.genderSplit);

  return (
    <>
      <PageHead over={t("over.data")} title={t("entry.title")} sub={<>{t("entry.help_damee")}{due ? <> <b>{t("entry.due", { date: dmy(due) })}</b></> : null}</>}>
        <a className="btn" href={"/xlsx/template" + qs({ fy: fy.id, pt: pt.id, pno, location: locId, sector: sectorId })}>{t("btn.template")}</a>
        {can(u, "canImport") ? <a className="btn primary" href={"/galchii" + qs({ fy: fy.id, pt: pt.id, pno, location: locId, sector: sectorId })}>{t("btn.bulk_import")}</a> : null}
      </PageHead>
      {filtersForm}
      {sectors.length > 1 ? (
        <nav className="damee-tabs noprint" aria-label={t("flt.sector")}>
          {sectors.map((s) => {
            const p = prog.get(s.id);
            if (!p && s.id !== sectorId) return null;
            const full = p && p.total && p.done === p.total;
            return (
              <a key={s.id} href={tab(s.id)} className={`dtab ${s.id === sectorId ? "on" : ""} ${full ? "full" : ""}`} aria-current={s.id === sectorId ? "page" : undefined}>
                <span>{s.name}</span>
                <small>{p ? `${p.done}/${p.total}` : "0/0"}{full ? " ✓" : ""}</small>
                {p?.returned ? <i className="dot" title={t("status.returned")} /> : null}
              </a>
            );
          })}
        </nav>
      ) : null}
      <ColumnLegend t={t} />
      {fy.locked ? <div className="flash warning">{t("entry.fy_locked")}</div> : null}
      {nLocked || admin ? (
        <div className={`lock-bar noprint ${nLocked ? "on" : ""}`}>
          <span className="lock-ico" aria-hidden>{nLocked ? "🔒" : "🔓"}</span>
          <span>
            {weekly && pLockNow ? <><b>{t("week.month_closed", { period: `${pname} ${fy.label}` })}</b> {admin ? <span className="small">{t("lock.admin_can_edit")}</span> : null}</>
              : nLocked
              ? <><b>{t(nLocked === rows.length ? "lock.entry_all_locked" : "lock.entry_some_locked", { n: nLocked, period: `${pname} ${fy.label}` })}</b> {admin ? <span className="small">{t("lock.admin_can_edit")}</span> : <span className="small">{t("lock.ask_admin")}</span>}</>
              : t(weekly ? "week.month_open" : "lock.entry_open", { period: `${pname} ${fy.label}` })}
          </span>
          {admin ? (pLockNow ? (
            <form action={unlockAction}><input type="hidden" name="id" value={pLockNow.id} /><input type="hidden" name="back" value={here} />
              <button className="btn" data-confirm={t(weekly ? "week.reopen_confirm" : "lock.unlock_period_confirm", { period: `${pname} ${fy.label}` })}>🔓 {t(weekly ? "week.reopen_month" : "lock.unlock_period")}</button></form>
          ) : (
            <form action={entryLockAction}><input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="pt" value={pt.id} /><input type="hidden" name="pno" value={pno} /><input type="hidden" name="back" value={weekly ? afterClose : here} />
              <button className="btn warn" data-confirm={t(weekly ? "week.close_confirm" : "lock.lock_period_confirm", { period: `${pname} ${fy.label}` })}>🔒 {t(weekly ? "week.close_month" : "lock.lock_period")}</button></form>
          )) : null}
          {admin ? <a className="small" href={"/bulchiinsa/cufaa" + qs({ fy: fy.id })}>{t("lock.manage_link")}</a> : null}
        </div>
      ) : null}
      {weekly ? (
        <div className="week-bar noprint">
          <span className="small muted">{t("week.help")}</span>
          {admin ? (
            <div className="week-vis">
              <span className="small">{t("week.visibility")}</span>
              {Array.from({ length: cfg.count }, (_, i) => i + 1).map((w) => (
                <form key={w} action={weekVisibleAction}><input type="hidden" name="week" value={w} /><input type="hidden" name="back" value={here} />
                  <button className={`chip ${cfg.visible.includes(w) ? "on" : "off"}`} title={cfg.visible.includes(w) ? t("week.shown", { week: t("week.n", { n: w }) }) : t("week.hidden", { week: t("week.n", { n: w }) })}>
                    {cfg.visible.includes(w) ? "👁" : "🚫"} {t("week.n", { n: w })}</button></form>
              ))}
            </div>
          ) : null}
          {!userWeeks.length ? <div className="flash warning">{t("week.none_visible")}</div> : null}
          {allLoc && userWeeks.length ? (
            <nav className="damee-tabs week-tabs" aria-label={t("week.n", { n: "" })}>
              {userWeeks.map((w) => (
                <a key={w} href={"/galtee" + qs({ fy: fy.id, pt: pt.id, pno, location: locParam, sector: sectorId, wk: w })} className={`dtab ${w === wk ? "on" : ""}`} aria-current={w === wk ? "page" : undefined}>
                  <span>{t("week.n", { n: w })}</span>{!cfg.visible.includes(w) ? <small>{t("week.hidden_tag")}</small> : null}
                </a>
              ))}
            </nav>
          ) : null}
        </div>
      ) : null}
      {!weekly && rows.some((r) => r.inc) ? <p className="small"><b>ℹ {t("entry.inc_help")}</b></p> : null}
      {need.length ? <p className="small muted">{t("entry.comment_rule", { codes: need.join(", ") })}</p> : null}
      {groups.length ? (
        <form action={saveEntryAction} id="entryform" data-dirty="" data-ahead={t("kpi.ahead")} data-behind={t("kpi.behind")} data-rules={JSON.stringify(liveRules)} key={"f" + key + String(sp.f ?? "")}>
          <input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="pt" value={pt.id} />
          <input type="hidden" name="pno" value={pno} /><input type="hidden" name="location" value={locParam ?? ""} />
          <input type="hidden" name="sector" value={sectorId} />
          {allLoc && wk ? <input type="hidden" name="wk" value={wk} /> : null}
          <div className="entry-head">
            <div><b>{sectorName}</b> · {locName} · {pname} {fy.label}{allLoc && wk ? <> · <b>{t("week.n", { n: wk })}</b></> : null}</div>
            <a className="small" href={"/karoora" + qs({ fy: fy.id, sector: sectorId })}>{t("entry.plan_link")} →</a>
          </div>
          <div className="tblwrap"><table className={`tbl entry ${allLoc ? "matrix" : ""}`}>
            {allLoc ? (
              <>
                <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th>
                  {matrixLocs.map((l) => <th key={l.id} className="mloc">{l.name}<div className="small muted">{weekly && wk ? t("week.n", { n: wk }) : t("col.actual")}</div></th>)}</tr></thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.kpiId} id={`k${g.kpiId}`}>
                      <td><a href={`/kpi/${g.kpiId}`} target="_blank">{g.code}</a></td>
                      <td>{g.kpiName}{g.genderSplit ? <div className="small muted">{t("col.male")} / {t("col.female")}</div> : null}</td>
                      <td className="small">{g.unit ?? ""}</td>
                      {matrixLocs.map((l) => {
                        const r = g.rows.find((x) => x.locationId === l.id);
                        if (!r) return <td key={l.id} className="na" title={t("entry.not_applicable")}>—</td>;
                        return <MatrixCell key={l.id} r={r} t={t} tol={tol} ed={!!edit.get(cid(r))} locked={!!eLock.get(cid(r))} week={weekly ? { w: wk, wMap, data: wd(r) } : null} />;
                      })}
                    </tr>
                  ))}
                </tbody>
              </>
            ) : (
              <>
                <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" />
                  {weekly ? <><th>{t("week.prev_td")}</th>{showWeeks.map((w) => <th key={w} className="wkh">{t("week.n", { n: w })}{!cfg.visible.includes(w) ? <div className="small muted">{t("week.hidden_tag")}</div> : null}</th>)}<Th t={t} k="col.actual" /></>
                    : <><Th t={t} k="col.prev_td" /><Th t={t} k="col.actual" />{anySplit ? <><th>{t("col.male")}</th><th>{t("col.female")}</th></> : null}<Th t={t} k="col.month_actual" /></>}<Th t={t} k="col.pct_td" />
                  {weekly ? null : <><Th t={t} k="col.pct_annual" /><Th t={t} k="col.expected_pct" /></>}
                  <th>{t("col.flags")}</th><th>{t("col.comment")}</th><th>{t("col.status")}</th></tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const ed = edit.get(cid(r)), id = cid(r);
                    return (
                      <tr key={id} id={`k${r.kpiId}`} className={`ecell ${ed ? "" : "ro"} ${eLock.get(id) ? "locked" : ""}`} {...cellData(r, tol)} {...wd(r)}>
                        <td><a href={`/kpi/${r.kpiId}`} target="_blank">{r.code}</a></td>
                        <td>{r.kpiName}{weekly ? <div className="small muted">{t(modeOf(r) === "sum" ? "week.mode_sum" : "week.mode_last")}</div> : null}{r.returnReason && r.status === "returned" ? <div className="ret">↩ {r.returnReason}</div> : null}</td>
                        <td className="small">{r.unit ?? ""}</td>
                        <td className="n">{fmtNum(r.annualPlan)}</td>
                        <td className="n">{fmtNum(r.planTd)}</td>
                        {weekly ? (
                          <>
                            <td className="n muted">{modeOf(r) === "sum" ? fmtNum(prevMap.get(wkey(r))?.actual ?? null) : "—"}</td>
                            {showWeeks.map((w) => <td key={w} className="wkc"><WeekInputs r={r} w={w} ed={!!ed} t={t} wMap={wMap} /></td>)}
                            <td className="n"><ToDate r={r} ed={!!ed} t={t} wMap={wMap} /></td>
                          </>
                        ) : (
                          <>
                            <td className="n muted">{r.inc ? fmtNum(r.prevActual) : "—"}</td>
                            {ed ? (
                              <>
                                <td><MonthInput r={r} f="a" t={t} /></td>
                                {anySplit ? <>
                                  <td>{r.genderSplit ? <MonthInput r={r} f="m" t={t} /> : <span className="muted">—</span>}</td>
                                  <td>{r.genderSplit ? <MonthInput r={r} f="f" t={t} /> : <span className="muted">—</span>}</td>
                                </> : null}
                              </>
                            ) : (
                              <>
                                <td className="n"><b>{fmtNum(r.actual)}</b></td>
                                {anySplit ? <><td className="n">{r.genderSplit ? fmtNum(r.male) : "—"}</td><td className="n">{r.genderSplit ? fmtNum(r.female) : "—"}</td></> : null}
                              </>
                            )}
                            <td className="n"><MonthCalc r={r} t={t} /></td>
                          </>
                        )}
                        <td className="n pct">{fmtPct(r.pctTd)}</td>
                        {weekly ? null : <><td className="n pan">{fmtPct(r.pctAnnual)}</td><td className="n exp">{fmtPct(r.expectedPct)}<Gap r={r} t={t} /></td></>}
                        <td className="flg">{ed ? null : <Flags codes={r.flags} />}</td>
                        <td>{ed ? <input className="cmt" name={`c_${id}`} defaultValue={r.comment ?? ""} autoComplete="off" /> : <span className="small">{r.comment ?? ""}</span>}</td>
                        <td className="nowrap"><StatusBadge s={r.status} t={t} />{eLock.get(id) ? <> <span className="st st-locked" title={t("lock.entry_row_hint")}>🔒 {t("lock.locked")}</span></> : null}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            )}
          </table></div>
          <div className="save-bar">
            <div className="save-sum">
              <div className="fillbar" aria-hidden><i /></div>
              <span>{t("entry.sum_filled")}: <b data-sum="filled">0</b> / <b data-sum="total">0</b></span>
              <span data-sum-show hidden> · <a href="#" data-goto-empty className="warn-link">{t("entry.sum_empty")}: <b data-sum="empty">0</b></a></span>
              <span data-sum-show hidden> · {t("entry.sum_flagged")}: <b data-sum="flagged">0</b></span>
              <span data-sum-show hidden> · <span className="bad-text">{t("entry.sum_bad")}: <b data-sum="bad">0</b></span></span>
            </div>
            {anyEdit ? <div className="bar-actions">
              <button className="btn primary" name="action" value="save" data-confirm-tpl={t("entry.confirm_save_all", { sector: sectorName, location: locName })}>{t("entry.save_all")}</button>
              <button className="btn" name="action" value="submit" data-confirm-tpl={t("entry.confirm_save_submit", { sector: sectorName, location: locName })}>{t("btn.save_submit")}</button>
            </div> : null}
          </div>
          <EntryGrid formId="entryform" />
        </form>
      ) : <div className="card">{t("entry.no_kpis")}</div>}
    </>
  );
}

/** Seelii matrix: Raawwii (fi Dhiira/Dubartii KPI saalaan qoodamuuf), karoora hanga fi % xiqqaa */
function MatrixCell({ r, t, tol, ed, locked, week }: { r: Row; t: TFn; tol: number; ed: boolean; locked: boolean; week: { w: number | null; wMap: WMap; data: Record<string, unknown> } | null }) {
  const id = cid(r);
  const tip = `${r.baseline !== null ? `${t("col.baseline")}: ${fmtNum(r.baseline)} · ` : ""}${t("col.annual_plan")}: ${fmtNum(r.annualPlan)} · ${t("col.plan_td")}: ${fmtNum(r.planTd)}`;
  return (
    <td className={`ecell mcell ${ed ? "" : "ro"} ${locked ? "locked" : ""} ${r.status === "returned" ? "ret-cell" : ""}`} {...cellData(r, tol)} {...(week?.data ?? {})}>
      {week ? (
        <>
          {week.w ? <WeekInputs r={r} w={week.w} ed={ed} t={t} wMap={week.wMap} /> : null}
          <div className="mtd"><span className="small muted">{t("week.to_date")}:</span> <ToDate r={r} ed={ed} t={t} wMap={week.wMap} />{locked ? " 🔒" : ""}</div>
        </>
      ) : ed ? (
        <>
          <MonthInput r={r} f="a" t={t} />
          {r.genderSplit ? (
            <div className="mf">
              <MonthInput r={r} f="m" t={t} />
              <MonthInput r={r} f="f" t={t} />
            </div>
          ) : null}
        </>
      ) : (
        <div className="n"><b>{fmtNum(r.actual)}</b>{r.genderSplit ? <div className="small muted">{fmtNum(r.male)} / {fmtNum(r.female)}</div> : null}{locked ? " 🔒" : ""}</div>
      )}
      {!week && r.inc ? <div className="small"><span className="muted">{t("week.prev_td")} {fmtNum(r.prevActual)} · {t("col.month_actual")}:</span> <MonthCalc r={r} t={t} /></div> : null}
      <div className="msub" title={tip}>{r.planTd !== null ? <span className="muted">{t("entry.plan_short")} {fmtNum(r.planTd)}</span> : null} <span className="pct">{fmtPct(r.pctTd)}</span></div>
      {!week ? <div className="msub small"><span className="pan">{fmtPct(r.pctAnnual)}</span> <span className="muted">/ {t("entry.expected_short")} {fmtPct(r.expectedPct)}</span></div> : null}
      <div className="flg">{ed ? null : <Flags codes={r.flags} />}</div>
    </td>
  );
}
