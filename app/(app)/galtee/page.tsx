import { Fragment } from "react";
import { requireUser, can } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { allRows } from "@/lib/calc";
import { entrySelection } from "@/lib/entrysel";
import { periodDue, type SP } from "@/lib/period";
import { qs } from "@/lib/view";
import { fmtNum, fmtPct, fmtRaw } from "@/lib/format";
import { settingNum } from "@/lib/settings";
import { editable, planEditable, requiredCommentCodes } from "@/lib/workflow";
import { Flags, PageHead, PeriodFilter, SelectF, StatusBadge, Th, ColumnLegend } from "@/components/ui";
import { saveEntryAction } from "@/app/actions/entry";
import { entryLockAction, unlockAction } from "@/app/actions/locks";
import { loadLocks, entryLock, periodLock, planLock } from "@/lib/locks";

const dmy = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;

export default async function EntryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canEnter");
  const t = await getT();
  const sp = await searchParams;
  const { sel, locations, sectors, locId, sectorId, load } = await entrySelection(sp, u);
  const { fy, pt, pno } = sel;
  const key = JSON.stringify([fy?.id, pt?.id, pno, locId, sectorId]);
  const filtersForm = (
    <form className="filters" method="get" key={key}>
      <SelectF name="location" label={t("flt.location")} options={locations} current={locId} />
      <SelectF name="sector" label={t("flt.sector")} options={sectors} current={sectorId} blank={sectors.length > 1 ? t("flt.all") : null} />
      <PeriodFilter sel={sel} t={t} showStatus={false} />
    </form>
  );
  if (!fy || !pt || !locId) {
    return (<><PageHead over={t("over.data")} title={t("entry.title")} sub={t("entry.help")} />{filtersForm}<div className="flash warning">{t("entry.no_setup")}</div></>);
  }
  const groups = await load();
  const admin = !!u.role.canAdmin;
  // Cufaa bulchaa: Bara + Yeroo (Damee/Aanaa filannoo) galtee; Damee/KPI karoora. Bulchaan ni darba.
  const locks = await loadLocks(fy.id);
  const eLock = new Map<number, boolean>(), pLock = new Map<number, boolean>();
  for (const r of allRows(groups)) { eLock.set(r.kpiId, !!entryLock(locks, pt.id, pno, r.sectorId, r.locationId)); pLock.set(r.kpiId, !!planLock(locks, { id: r.kpiId, sectorId: r.sectorId })); }
  const nLocked = [...eLock.values()].filter(Boolean).length;
  const pLockNow = periodLock(locks, pt.id, pno);
  const edit = new Map<string, boolean>();
  for (const r of allRows(groups)) edit.set(`${r.kpiId}`, (admin || !eLock.get(r.kpiId)) && (await editable(u, r.entryId ? r.status : null, fy)));
  const planOk = planEditable(u, fy);
  const anyEdit = [...edit.values()].some(Boolean) || (planOk && [...pLock.values()].some((v) => admin || !v));
  const here = "/galtee" + qs({ fy: fy.id, pt: pt.id, pno, location: locId, sector: sectorId });
  const pname = sel.periodOpts.find(([n]) => n === pno)?.[1] ?? String(pno);
  const due = periodDue(fy, pt, pno);
  const need = await requiredCommentCodes();
  const tol = await settingNum("gender_tolerance", 0.5);
  let lastSector: string | null = null;
  return (
    <>
      <PageHead over={t("over.data")} title={t("entry.title")} sub={<>{t("entry.help")}{due ? <> <b>{t("entry.due", { date: dmy(due) })}</b></> : null}</>}>
        <a className="btn" href={"/xlsx/template" + qs({ fy: fy.id, pt: pt.id, pno, location: locId, sector: sectorId })}>{t("btn.template")}</a>
        {can(u, "canImport") ? <a className="btn primary" href={"/galchii" + qs({ fy: fy.id, pt: pt.id, pno, location: locId, sector: sectorId })}>{t("btn.bulk_import")}</a> : null}
      </PageHead>
      {filtersForm}
      <ColumnLegend t={t} />
      {fy.locked ? <div className="flash warning">{t("entry.fy_locked")}</div> : null}
      {nLocked || admin ? (
        <div className={`lock-bar noprint ${nLocked ? "on" : ""}`}>
          <span className="lock-ico" aria-hidden>{nLocked ? "🔒" : "🔓"}</span>
          <span>
            {nLocked
              ? <><b>{t(nLocked === groups.length ? "lock.entry_all_locked" : "lock.entry_some_locked", { n: nLocked, period: `${pname} ${fy.label}` })}</b> {admin ? <span className="small">{t("lock.admin_can_edit")}</span> : <span className="small">{t("lock.ask_admin")}</span>}</>
              : t("lock.entry_open", { period: `${pname} ${fy.label}` })}
          </span>
          {admin ? (pLockNow ? (
            <form action={unlockAction}><input type="hidden" name="id" value={pLockNow.id} /><input type="hidden" name="back" value={here} />
              <button className="btn" data-confirm={t("lock.unlock_period_confirm", { period: `${pname} ${fy.label}` })}>🔓 {t("lock.unlock_period")}</button></form>
          ) : (
            <form action={entryLockAction}><input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="pt" value={pt.id} /><input type="hidden" name="pno" value={pno} /><input type="hidden" name="back" value={here} />
              <button className="btn warn" data-confirm={t("lock.lock_period_confirm", { period: `${pname} ${fy.label}` })}>🔒 {t("lock.lock_period")}</button></form>
          )) : null}
          {admin ? <a className="small" href={"/bulchiinsa/cufaa" + qs({ fy: fy.id })}>{t("lock.manage_link")}</a> : null}
        </div>
      ) : null}
      {need.length ? <p className="small muted">{t("entry.comment_rule", { codes: need.join(", ") })}</p> : null}
      {groups.length ? (
        <form action={saveEntryAction} id="entryform" data-dirty="" key={"f" + key + String(sp.f ?? "")}>
          <input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="pt" value={pt.id} />
          <input type="hidden" name="pno" value={pno} /><input type="hidden" name="location" value={locId} />
          <input type="hidden" name="sector" value={sectorId ?? ""} />
          <div className="tblwrap"><table className="tbl entry">
            <thead><tr><th>{t("col.code")}</th><th>{t("col.kpi")}</th><th>{t("col.unit")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.plan_td" />
              <Th t={t} k="col.actual" /><th>{t("col.male")}</th><th>{t("col.female")}</th><Th t={t} k="col.pct_td" />
              <th>{t("col.flags")}</th><th>{t("col.comment")}</th><th>{t("col.status")}</th></tr></thead>
            <tbody>
              {groups.map((g) => {
                const r = g.rows[0], k = g.kpiId, ed = edit.get(`${k}`);
                const head = g.sectorName !== lastSector ? (lastSector = g.sectorName, <tr className="grp"><td colSpan={12}>{g.sectorName}</td></tr>) : null;
                return (
                  <Fragment key={k}>
                    {head}
                    <tr id={`k${k}`} className={`calc ${ed ? "" : "ro"} ${eLock.get(k) ? "locked" : ""}`} data-kind={r.planKind} data-n={pt.periodsPerYear} data-pno={pno} data-hib={g.higherIsBetter ? 1 : 0} data-tol={tol}>
                      <td><a href={`/kpi/${k}`} target="_blank">{g.code}</a></td>
                      <td>{g.kpiName}{r.returnReason && r.status === "returned" ? <div className="ret">↩ {r.returnReason}</div> : null}</td>
                      <td className="small">{g.unit ?? ""}</td>
                      <td>{planOk && (admin || !pLock.get(k)) ? <input className="num plan" name={`p_${k}`} defaultValue={fmtRaw(r.annualPlan)} /> : <span className="plan" data-v={r.annualPlan ?? ""}>{fmtNum(r.annualPlan)}</span>}</td>
                      {ed ? (
                        <>
                          <td><input className="num ovr" name={`o_${k}`} defaultValue={fmtRaw(r.planOverride)} placeholder={fmtNum(r.planTd)} title={t("entry.override_hint")} /></td>
                          <td><input className="num act" name={`a_${k}`} defaultValue={fmtRaw(r.actual)} /></td>
                          <td>{g.genderSplit ? <input className="num m" name={`m_${k}`} defaultValue={fmtRaw(r.male)} /> : null}</td>
                          <td>{g.genderSplit ? <input className="num f" name={`f_${k}`} defaultValue={fmtRaw(r.female)} /> : null}</td>
                        </>
                      ) : (
                        <>
                          <td className="n">{fmtNum(r.planTd)}</td><td className="n"><b>{fmtNum(r.actual)}</b></td><td className="n">{fmtNum(r.male)}</td><td className="n">{fmtNum(r.female)}</td>
                        </>
                      )}
                      <td className="n pct">{fmtPct(r.pctTd)}</td>
                      <td><Flags codes={r.flags} /></td>
                      <td>{ed ? <input className="cmt" name={`c_${k}`} defaultValue={r.comment ?? ""} /> : <span className="small">{r.comment ?? ""}</span>}</td>
                      <td className="nowrap"><StatusBadge s={r.status} t={t} />{eLock.get(k) ? <> <span className="st st-locked" title={t("lock.entry_row_hint")}>🔒 {t("lock.locked")}</span></> : null}</td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table></div>
          {anyEdit ? <div className="bar-actions">
            <button className="btn" name="action" value="save">{t("btn.save_draft")}</button>
            <button className="btn primary" name="action" value="submit" data-confirm={t("entry.confirm_submit")}>{t("btn.save_submit")}</button>
          </div> : null}
        </form>
      ) : <div className="card">{t("entry.no_kpis")}</div>}
    </>
  );
}
