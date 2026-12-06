import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";

export default async function Users() {
  await requireUser("canAdmin");
  const t = await getT();
  const rows = await prisma.user.findMany({ include: { role: true, sector: true, location: true } });
  rows.sort((a, b) => Number(b.active) - Number(a.active) || a.role.sort - b.role.sort || a.username.localeCompare(b.username));
  return (
    <>
      <PageHead over={t("over.admin")} title={t("tbl.user")} sub={t("tblhelp.user")}>
        <a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a>
        <a className="btn" href="/bulchiinsa/itti-gaafatamtoota">{t("own.title")}</a>
        <a className="btn primary" href="/bulchiinsa/fayyadamtoota/haaraa">{t("btn.new")}</a>
      </PageHead>
      <div className="tblwrap"><table className="tbl">
        <thead><tr><th>{t("f.username")}</th><th>{t("f.full_name")}</th><th>{t("f.role_id")}</th><th>{t("f.owner")}</th><th>{t("f.sector_id")}</th><th>{t("f.location_id")}</th><th>{t("f.active")}</th><th>{t("f.last_login")}</th><th /></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id} className={u.active ? "" : "inactive"}>
            <td>{u.username}</td><td>{u.fullName ?? ""}</td><td>{u.role.name}</td><td className="small">{u.owner ?? ""}</td><td>{u.sector?.name ?? t("flt.all")}</td><td>{u.location?.name ?? t("flt.all")}</td>
            <td>{u.active ? t("yes") : t("no")}</td><td className="small">{u.lastLogin ? u.lastLogin.toISOString().slice(0, 16).replace("T", " ") : ""}</td>
            <td><a href={`/bulchiinsa/fayyadamtoota/${u.id}`}>{t("btn.edit")}</a></td>
          </tr>))}
        </tbody>
      </table></div>
    </>
  );
}
