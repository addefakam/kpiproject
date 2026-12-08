import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { GROUPS, TABLES } from "@/lib/adminmeta";
import { delegate } from "@/lib/admin";
import { PageHead } from "@/components/ui";

export default async function AdminIndex() {
  await requireUser("canAdmin");
  const t = await getT();
  const counts: Record<string, number> = {};
  for (const [tb, m] of Object.entries(TABLES)) counts[tb] = await delegate(m.model).count();
  const [kpi, user, label, setting] = await Promise.all([prisma.kpi.count(), prisma.user.count(), prisma.label.count(), prisma.setting.count()]);
  return (
    <>
      <PageHead over={t("over.admin")} title={t("adm.title")} sub={t("adm.help")} />
      <div className="grid3">
        <div className="card"><h3>{t("adm.grp_main")}</h3><ul className="links">
          <li><a href="/kpi">{t("tbl.kpi")}</a> <span className="muted">({kpi})</span></li>
          <li><a href="/bulchiinsa/itti-gaafatamtoota">{t("own.title")}</a></li>
          <li><a href="/bulchiinsa/cufaa">🔒 {t("lock.title")}</a></li>
          <li><a href="/bulchiinsa/fayyadamtoota">{t("tbl.user")}</a> <span className="muted">({user})</span></li>
          <li><a href="/bulchiinsa/qindaaina">{t("tbl.setting")}</a> <span className="muted">({setting})</span></li>
          <li><a href="/bulchiinsa/jechoota">{t("tbl.label")}</a> <span className="muted">({label})</span></li>
        </ul></div>
        {GROUPS.map(([gk, tables]) => (
          <div className="card" key={gk}><h3>{t(gk)}</h3><ul className="links">
            {tables.map((tb) => <li key={tb}><a href={`/bulchiinsa/t/${tb}`}>{t("tbl." + tb)}</a> <span className="muted">({counts[tb]})</span></li>)}
          </ul></div>
        ))}
        <div className="card"><h3>{t("adm.grp_tools")}</h3><ul className="links">
          <li><a href="/bulchiinsa/workbook">{t("wb.title")}</a></li>
          <li><a href="/xlsx/backup">{t("adm.backup")}</a></li>
          <li><a href="/bulchiinsa/seenaa">{t("adm.audit")}</a></li>
        </ul></div>
      </div>
    </>
  );
}
