// Cufaa Daataa: bulchaan Galtee Daataa (Bara + Yeroo, Damee/Aanaa filannoo) fi Karoora Waggaa (Damee/KPI) cufa/bana.
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, periodLabel, type SP, type PT } from "@/lib/period";
import { sectorsFor, locationsFor, qs } from "@/lib/view";
import { loadLocks } from "@/lib/locks";
import { PageHead, PeriodFilter } from "@/components/ui";
import { entryLockAction, unlockAction } from "@/app/actions/locks";

const ts = (d: Date) => d.toISOString().slice(0, 16).replace("T", " ");

export default async function LocksPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canAdmin");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const { fy, pt } = sel;
  const [sectors, locations, locks, kpis, users, ptsAll, log] = await Promise.all([
    sectorsFor(u, false), locationsFor(u, false), loadLocks(fy?.id),
    prisma.kpi.findMany({ select: { id: true, code: true, name: true } }),
    prisma.user.findMany({ select: { id: true, username: true } }),
    prisma.periodType.findMany({ include: { names: { select: { number: true, name: true } } } }) as Promise<PT[]>,
    prisma.audit.findMany({ where: { tableName: "data_lock" }, orderBy: { id: "desc" }, take: 40 }),
  ]);
  const sName = new Map(sectors.map((s) => [s.id, s.name])), lName = new Map(locations.map((l) => [l.id, l.name]));
  const kMap = new Map(kpis.map((k) => [k.id, k])), uName = new Map(users.map((x) => [x.id, x.username])), ptMap = new Map(ptsAll.map((p) => [p.id, p]));
  const here = "/bulchiinsa/cufaa" + qs({ fy: fy?.id, pt: pt?.id });
  const all = t("flt.all");
  const periodText = (ptId: number | null, pno: number | null) => {
    if (!ptId) return t("lock.whole_year");
    const p = ptMap.get(ptId);
    return pno ? periodLabel(p ?? null, pno) : `${p?.name ?? ""} – ${t("lock.all_periods")}`;
  };
  const UnlockBtn = ({ id, what }: { id: number; what: string }) => (
    <form action={unlockAction}><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={here} />
      <button className="linkbtn" data-confirm={t("lock.unlock_confirm", { what })}>🔓 {t("lock.unlock")}</button></form>
  );
  return (
    <>
      <PageHead over={t("over.admin")} title={t("lock.title")} sub={t("lock.help")}><a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a></PageHead>
      <form className="filters" method="get" key={`${fy?.id}-${pt?.id}`}>
        <PeriodFilter sel={sel} t={t} showStatus={false} showPeriod={false} />
        <label>{t("flt.pt")}
          <select name="pt" className="autosubmit" defaultValue={pt?.id}>{sel.pts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </label>
      </form>

      {fy && pt ? (
        <section className="card noprint" style={{ marginTop: 12 }}>
          <b>🔒 {t("lock.add_entry")}</b>
          <form action={entryLockAction} className="filters" style={{ marginTop: 10, alignItems: "end" }}>
            <input type="hidden" name="fy" value={fy.id} /><input type="hidden" name="pt" value={pt.id} /><input type="hidden" name="back" value={here} />
            <label>{t("flt.fy")}<input value={fy.label} readOnly disabled style={{ width: 90 }} /></label>
            <label>{t("flt.pno")}
              <select name="pno" defaultValue={sel.pno}>
                <option value="">{t("lock.all_periods")}</option>
                {sel.periodOpts.map(([n, l]) => <option key={n} value={n}>{l}</option>)}
              </select>
            </label>
            <label>{t("flt.sector")}<select name="sector" defaultValue=""><option value="">{all}</option>{sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label>{t("flt.location")}<select name="location" defaultValue=""><option value="">{all}</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label>{t("lock.note")}<input name="note" autoComplete="off" maxLength={300} placeholder={t("lock.note_ph")} /></label>
            <button className="btn warn" type="submit">🔒 {t("lock.lock")}</button>
          </form>
          <p className="small muted">{t("lock.add_entry_help")}</p>
        </section>
      ) : null}

      <h3 style={{ marginTop: 22 }}>{t("lock.entry_list", { fy: fy?.label ?? "" })}</h3>
      {locks.entry.length ? (
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("flt.pno")}</th><th>{t("flt.sector")}</th><th>{t("flt.location")}</th><th>{t("lock.note")}</th><th>{t("lock.locked_by")}</th><th>{t("lock.locked_at")}</th><th className="noprint" /></tr></thead>
          <tbody>{locks.entry.map((l) => {
            const what = [fy?.label, periodText(l.periodTypeId, l.periodNo), l.sectorId ? sName.get(l.sectorId) : null, l.locationId ? lName.get(l.locationId) : null].filter(Boolean).join(" · ");
            return (
              <tr key={l.id} className="locked"><td>🔒 {periodText(l.periodTypeId, l.periodNo)}</td><td>{l.sectorId ? sName.get(l.sectorId) ?? l.sectorId : <span className="muted">{all}</span>}</td>
                <td>{l.locationId ? lName.get(l.locationId) ?? l.locationId : <span className="muted">{all}</span>}</td><td className="small">{l.note ?? ""}</td>
                <td>{uName.get(l.createdBy ?? 0) ?? ""}</td><td className="small">{ts(l.createdAt)}</td><td className="noprint nowrap"><UnlockBtn id={l.id} what={what} /></td></tr>
            );
          })}</tbody>
        </table></div>
      ) : <p className="muted">{t("lock.none")}</p>}

      <h3 style={{ marginTop: 22 }}>{t("lock.plan_list", { fy: fy?.label ?? "" })}</h3>
      {locks.plan.length ? (
        <div className="tblwrap"><table className="tbl">
          <thead><tr><th>{t("lock.level")}</th><th>{t("flt.sector")}</th><th>{t("col.kpi")}</th><th>{t("lock.locked_by")}</th><th>{t("lock.locked_at")}</th><th className="noprint" /></tr></thead>
          <tbody>{locks.plan.map((l) => {
            const k = l.kpiId ? kMap.get(l.kpiId) : null;
            const what = [fy?.label, k ? k.code : sName.get(l.sectorId ?? 0)].filter(Boolean).join(" · ");
            return (
              <tr key={l.id} className="locked"><td>🔒 {t(l.kpiId ? "lock.level_kpi" : "lock.level_sector")}</td><td><a href={"/karoora" + qs({ fy: fy?.id, sector: l.sectorId })}>{sName.get(l.sectorId ?? 0) ?? ""}</a></td>
                <td>{k ? <>{k.code} <span className="small muted">{k.name}</span></> : <span className="muted">{t("lock.all_kpis")}</span>}</td>
                <td>{uName.get(l.createdBy ?? 0) ?? ""}</td><td className="small">{ts(l.createdAt)}</td><td className="noprint nowrap"><UnlockBtn id={l.id} what={what} /></td></tr>
            );
          })}</tbody>
        </table></div>
      ) : <p className="muted">{t("lock.none")}</p>}
      <p className="small muted">{t("lock.plan_help")}</p>

      <h3 style={{ marginTop: 22 }}>{t("lock.log")}</h3>
      {log.length ? (
        <div className="tblwrap"><table className="tbl small">
          <thead><tr><th>{t("aud.ts")}</th><th>{t("f.username")}</th><th>{t("aud.action")}</th><th>{t("aud.detail")}</th></tr></thead>
          <tbody>{log.map((r) => {
            let d: Record<string, string> = {};
            try { d = JSON.parse(r.detail ?? "{}"); } catch { /* */ }
            return (
              <tr key={r.id}><td>{ts(r.ts)}</td><td>{uName.get(r.userId ?? 0) ?? ""}</td><td>{r.action === "lock" ? "🔒 " : "🔓 "}{t("act." + r.action)}</td>
                <td>{t(d.kind === "plan" ? "nav.plans" : "nav.entry")}: {[d.fy, d.period, d.kpi, d.sector, d.location].filter(Boolean).join(" · ")}{d.note ? ` – ${d.note}` : ""}</td></tr>
            );
          })}</tbody>
        </table></div>
      ) : <p className="muted">{t("lock.none")}</p>}
    </>
  );
}
