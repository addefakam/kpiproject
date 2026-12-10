import type { TFn } from "@/lib/i18n";
import type { Dep } from "@/lib/forcedelete";

/** Galmeen bakka biraatti itti fayyadamaa yoo jiraate: waan haqamu/kutamu agarsiisee mirkaneessa gaafata.
 *  Formii mataa isaa qaba (action + hidden fields), "delete=force" erga. */
export function ForceDeleteCard({ t, deps, action, hidden, name }: { t: TFn; deps: Dep[]; action: (fd: FormData) => Promise<void>; hidden: Record<string, string | number>; name: string }) {
  const del = deps.filter((d) => d.how === "del"), unl = deps.filter((d) => d.how === "unlink");
  const line = (d: Dep) => <li key={d.key}><b>{d.n.toLocaleString()}</b> {t(d.key)}</li>;
  const summary = deps.map((d) => `${d.n} ${t(d.key)}`).join(", ");
  return (
    <form action={action} className="card" id="fdel" style={{ borderColor: "#f3c4c4", background: "var(--red-bg)" }}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <h3 style={{ marginTop: 0, color: "var(--red)" }}>⚠ {t("fdel.title", { name })}</h3>
      {deps.length ? (
        <>
          {del.length ? <><p>{t("fdel.will_delete")}</p><ul>{del.map(line)}</ul></> : null}
          {unl.length ? <><p>{t("fdel.will_unlink")}</p><ul>{unl.map(line)}</ul></> : null}
          <p><b>{t("fdel.irreversible")}</b> {t("fdel.alt")}</p>
        </>
      ) : <p>{t("fdel.none")}</p>}
      <div className="bar-actions">
        <button className="btn danger" name="delete" value="force" data-confirm={t("fdel.confirm", { name, list: summary || "-" })}>🗑 {t("fdel.btn")}</button>
        <a className="btn" href="?">{t("fdel.cancel")}</a>
      </div>
    </form>
  );
}
