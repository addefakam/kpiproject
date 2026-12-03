import { getT } from "@/lib/i18n";
export default async function NotFound() {
  const t = await getT();
  return <div className="card narrow"><h2>404</h2><p>{t("err.404")}</p><a className="btn" href="/">{t("nav.dashboard")}</a></div>;
}
