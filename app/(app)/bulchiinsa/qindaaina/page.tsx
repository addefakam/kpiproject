import prisma from "@/lib/prisma";
import defaults from "@/seed/defaults.json";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { saveSettingsAction } from "@/app/actions/admin";

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  // qindaa'inni haaraan (fkn. banner) kuusdeeta durii keessa akka mul'atuuf
  await prisma.setting.createMany({ data: (defaults.settings as { key: string; value: string; label: string; description: string }[]), skipDuplicates: true });
  const rows = await prisma.setting.findMany({ orderBy: { key: "asc" } });
  return (
    <>
      <PageHead over={t("over.admin")} title={t("tbl.setting")}><a className="btn" href="/bulchiinsa">← {t("nav.admin")}</a></PageHead>
      <form action={saveSettingsAction} className="card form" key={(await searchParams).f ?? ""}>
        {rows.map((s) => <label key={s.key}>{s.label || s.key}<input name={s.key} defaultValue={s.value ?? ""} /><small className="hint">{s.description ?? ""} <code>{s.key}</code></small></label>)}
        <div className="bar-actions"><button className="btn primary">{t("btn.save")}</button></div>
      </form>
    </>
  );
}
