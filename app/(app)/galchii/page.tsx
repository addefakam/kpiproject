import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { selection, one, int, type SP } from "@/lib/period";
import { sectorsFor, locationsFor } from "@/lib/view";
import { setting } from "@/lib/settings";
import { fmtNum } from "@/lib/format";
import { peekPending, validateImport } from "@/lib/importer";
import { Flags, PageHead, PeriodFilter, Th } from "@/components/ui";
import { checkImportAction, confirmImportAction } from "@/app/actions/import";

export default async function ImportPage({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await requireUser("canImport");
  const t = await getT();
  const sp = await searchParams;
  const sel = await selection(sp);
  const [sectors, locations] = await Promise.all([sectorsFor(u, false), locationsFor(u, false)]);
  const token = one(sp, "token") ?? "";
  const pending = /^[0-9a-f-]{36}$/i.test(token) ? await peekPending(token) : null;
  const preview = pending && pending.userId === u.id ? await validateImport(u, pending.recs, t) : null;
  const conflictDefault = await setting("import_conflict_default", "skip");
  // Galtee Daataa irraa yoo dhufe: aanaa fi damee filatame unka irratti eegi
  const locDef = int(sp, "location"), secDef = int(sp, "sector");
  return (
    <>
      <PageHead over={t("over.data")} title={t("imp.title")} sub={t("imp.help")} />
      <div className="grid2">
        <div className="card">
          <h3>{t("imp.step1")}</h3>
          <form method="get" action="/xlsx/template" className="filters">
            <label>{t("flt.location")}<select name="location" defaultValue={locDef ?? ""}><option value="">{t("flt.all")}</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <label>{t("flt.sector")}<select name="sector" defaultValue={secDef ?? ""}><option value="">{t("flt.all")}</option>{sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <PeriodFilter sel={sel} t={t} showStatus={false} />
            <button className="btn">{t("btn.template")}</button>
          </form>
        </div>
        <div className="card">
          <h3>{t("imp.step2")}</h3>
          <form action={checkImportAction} className="stack">
            <input type="file" name="file" accept=".xlsx,.xlsm,.csv" required />
            <label className="chk"><input type="checkbox" name="submit" value="1" defaultChecked={!!pending?.submit} /> {t("imp.submit_too")}</label>
            <button className="btn primary">{t("imp.check")}</button>
          </form>
          <p className="small muted">{t("imp.columns_note")}</p>
        </div>
      </div>
      {token && !preview ? <div className="flash danger">{t("imp.expired")}</div> : null}
      {preview ? (() => {
        const [ok, errs] = preview;
        const conflicts = ok.filter((r) => r.conflict);
        const flagged = ok.filter((r) => r.flags.length);
        const needCmt = ok.filter((r) => r.needComment).length;
        return (
          <>
            <h2>{t("imp.preview", { total: pending!.recs.length, ok: ok.length, bad: errs.length })}</h2>
            {errs.length ? (
              <div className="tblwrap"><table className="tbl">
                <thead><tr><th>{t("imp.line")}</th><th>{t("col.code")}</th><th>{t("col.location")}</th><th>{t("imp.problems")}</th></tr></thead>
                <tbody>{errs.map((e, i) => <tr key={i} className="bad"><td>{e.line}</td><td>{String(e.code ?? "")}</td><td>{String(e.location ?? "")}</td><td>{e.problems.join("; ")}</td></tr>)}</tbody>
              </table></div>
            ) : null}
            {ok.length ? (
              <>
                {flagged.length ? <div className="flash warning">{t("imp.flagged_note", { n: flagged.length })}{needCmt && pending!.submit ? <> {t("imp.need_comment_note", { n: needCmt })}</> : null}</div> : null}
                <details open={flagged.length > 0 && ok.length <= 200}><summary>{t("imp.ok_rows", { n: ok.length })}</summary>
                  <div className="tblwrap"><table className="tbl small">
                    <thead><tr><th>{t("imp.line")}</th><th>{t("flt.fy")}</th><th>{t("flt.pno")}</th><th>{t("col.location")}</th><th>{t("col.code")}</th><Th t={t} k="col.annual_plan" /><Th t={t} k="col.actual" /><th>{t("col.male")}</th><th>{t("col.female")}</th><th>{t("col.flags")}</th><th>{t("col.comment")}</th></tr></thead>
                    <tbody>{ok.map((r, i) => <tr key={i} className={r.needComment ? "bad" : r.flags.length ? "sel" : undefined}><td>{r.line}</td><td>{r.fy}</td><td>{r.pt} {r.pno}</td><td>{r.location}</td><td>{r.code}</td>
                      <td className="n">{fmtNum(r.annualPlan)}</td><td className="n">{fmtNum(r.actual)}</td><td className="n">{fmtNum(r.male)}</td><td className="n">{fmtNum(r.female)}</td><td><Flags codes={r.flags} /></td><td className="small">{r.comment ?? ""}</td></tr>)}</tbody>
                  </table></div>
                </details>
                {conflicts.length ? (
                  <>
                    <h3>{t("imp.conflicts_title", { n: conflicts.length })}</h3>
                    <p className="small muted">{t("imp.conflicts_help")}</p>
                    <div className="tblwrap"><table className="tbl small">
                      <thead><tr><th>{t("imp.line")}</th><th>{t("col.location")}</th><th>{t("col.code")}</th><th>{t("imp.server_value")}</th><th>{t("imp.file_value")}</th><th>{t("imp.server_changed")}</th></tr></thead>
                      <tbody>{conflicts.map((r, i) => <tr key={i} className="sel"><td>{r.line}</td><td>{r.location}</td><td>{r.code}</td>
                        <td className="n">{fmtNum(r.conflict!.serverActual)}</td><td className="n">{fmtNum(r.actual)}</td><td className="small">{r.conflict!.serverAt ?? ""} {r.conflict!.serverBy}</td></tr>)}</tbody>
                    </table></div>
                  </>
                ) : null}
                <form action={confirmImportAction} className="bar-actions">
                  <input type="hidden" name="token" value={token} />
                  {conflicts.length ? (
                    <>
                      <label className="chk"><input type="radio" name="conflict" value="skip" defaultChecked={conflictDefault !== "overwrite"} /> {t("imp.conflict_skip")}</label>
                      <label className="chk"><input type="radio" name="conflict" value="overwrite" defaultChecked={conflictDefault === "overwrite"} /> {t("imp.conflict_overwrite")}</label>
                    </>
                  ) : null}
                  <button className="btn primary" data-confirm={t("imp.confirm_q", { n: ok.length, bad: errs.length })}>{t("imp.confirm", { n: ok.length })}</button>
                  {errs.length ? <span className="small muted">{t("imp.errors_skipped")}</span> : null}
                </form>
              </>
            ) : null}
          </>
        );
      })() : null}
    </>
  );
}
