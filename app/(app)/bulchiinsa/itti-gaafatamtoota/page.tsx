import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { listOwners, ownerUsername, ownerRoleId } from "@/lib/owners";
import { settingNum } from "@/lib/settings";
import { PageHead } from "@/components/ui";
import { createOwnerUsersAction } from "@/app/actions/admin";

// Bulchiinsa: Itti gaafatamaa hundaaf fayyadamaa uumuu. Fayyadamaan kun KPI itti gaafatamummaa isaa (Hiika KPI → Itti gaafatamaa,
// yoo duwwaa ta'e abbaa damee) qofa: karoora, galtee, mirkaneessa, galchii fi gabaasa keessatti server irratti daangeffama.
export default async function Owners() {
  await requireUser("canAdmin");
  const t = await getT();
  const [owners, roles, defRole, minlen] = await Promise.all([listOwners(), prisma.role.findMany({ orderBy: { sort: "asc" } }), ownerRoleId(), settingNum("min_password_length", 6)]);
  const taken = new Set((await prisma.user.findMany({ select: { username: true } })).map((u) => u.username.toLowerCase()));
  const sugg = new Map<string, string>();
  for (const o of owners) if (!o.users.length) { const n = await ownerUsername(o.name, taken); taken.add(n); sugg.set(o.name, n); }
  const missing = owners.filter((o) => !o.users.length).length;
  const roleSel = <select name="roleId" defaultValue={defRole ?? undefined}>{roles.filter((r) => !r.canAdmin).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>;
  return (
    <>
      <PageHead over={t("over.admin")} title={t("own.title")} sub={t("own.help")}>
        <a className="btn" href="/bulchiinsa/fayyadamtoota">{t("tbl.user")}</a>
      </PageHead>
      {missing ? (
        <form action={createOwnerUsersAction} className="card filters" style={{ alignItems: "end" }} autoComplete="off">
          <b style={{ alignSelf: "center" }}>{t("own.create_all", { n: missing })}</b>
          <label>{t("f.role_id")}{roleSel}</label>
          <label>{t("own.initial_pw")}<input name="password" type="password" minLength={minlen} required autoComplete="new-password" /></label>
          <button className="btn primary" data-confirm={t("own.create_all_confirm", { n: missing })}>{t("own.create_all_btn")}</button>
          <p className="small muted" style={{ flexBasis: "100%" }}>{t("own.pw_note")}</p>
        </form>
      ) : <div className="flash success">{t("own.all_have_users")}</div>}
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("f.owner")}</th><th>{t("col.sector")}</th><th>{t("own.kpis")}</th><th>{t("tbl.user")}</th><th /></tr></thead>
        <tbody>{owners.map((o) => (
          <tr key={o.name}>
            <td><b>{o.name}</b></td>
            <td className="small">{o.sectors.join(", ")}</td>
            <td className="n">{o.kpiCount}</td>
            <td className="small">{o.users.length ? o.users.map((u, i) => <span key={u.id}>{i ? ", " : ""}<a href={`/bulchiinsa/fayyadamtoota/${u.id}`} className={u.active ? "" : "muted"}>{u.username}</a></span>) : <span className="muted">{t("own.no_user")}</span>}</td>
            <td>
              <details className="own-add">
                <summary className="btn">{o.users.length ? t("own.add_another") : t("own.create_one")}</summary>
                <form action={createOwnerUsersAction} className="form" autoComplete="off" style={{ marginTop: 8, minWidth: 280 }}>
                  <input type="hidden" name="owner" value={o.name} />
                  <label>{t("f.username")}<input name="username" defaultValue={sugg.get(o.name) ?? ""} placeholder={t("code.auto")} /></label>
                  <label>{t("f.full_name")}<input name="fullName" placeholder={o.name} /></label>
                  <label>{t("f.role_id")}{roleSel}</label>
                  <label>{t("f.password")}<input name="password" type="password" minLength={minlen} required autoComplete="new-password" /></label>
                  <button className="btn primary">{t("btn.new")}</button>
                </form>
              </details>
            </td>
          </tr>))}
        </tbody>
      </table></div>
      <p className="small muted">{t("own.scope_note")}</p>
    </>
  );
}
