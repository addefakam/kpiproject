import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { workbookAction } from "@/app/actions/admin";

export default async function Workbook() {
  await requireUser("canAdmin");
  const t = await getT();
  return (
    <>
      <PageHead over={t("over.admin")} title={t("wb.title")} sub={t("wb.help")}><a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a></PageHead>
      <form action={workbookAction} className="card form">
        <input type="file" name="file" accept=".xlsx" required />
        <label className="chk"><input type="checkbox" name="include_data" value="1" defaultChecked /> {t("wb.include_data")}</label>
        <div className="bar-actions"><button className="btn primary">{t("wb.run")}</button></div>
      </form>
    </>
  );
}
