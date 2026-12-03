import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";

export default async function AuditLog() {
  await requireUser("canAdmin");
  const t = await getT();
  const rows = await prisma.audit.findMany({ orderBy: { id: "desc" }, take: 500 });
  const users = new Map((await prisma.user.findMany({ select: { id: true, username: true } })).map((u) => [u.id, u.username]));
  return (
    <>
      <PageHead over={t("over.admin")} title={t("adm.audit")}><a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a></PageHead>
      <div className="tblwrap"><table className="tbl small">
        <thead><tr><th>{t("aud.ts")}</th><th>{t("f.username")}</th><th>{t("aud.action")}</th><th>{t("aud.table")}</th><th>ID</th><th>{t("aud.detail")}</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}><td>{r.ts.toISOString().slice(0, 19).replace("T", " ")}</td><td>{r.userId ? users.get(r.userId) ?? "" : ""}</td><td>{t("act." + r.action)}</td>
            <td>{r.tableName ? t("tbl." + r.tableName) : ""}</td><td>{r.rowId ?? ""}</td><td className="detail">{(r.detail ?? "").slice(0, 300)}</td></tr>))}
        </tbody>
      </table></div>
    </>
  );
}
