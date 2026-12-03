import { getT } from "@/lib/i18n";
export default async function Forbidden() {
  const t = await getT();
  return <div className="card narrow"><h2>403</h2><p>{t("err.403")}</p><a className="btn" href="/">{t("nav.dashboard")}</a></div>;
}
