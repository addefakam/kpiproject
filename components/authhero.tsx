import prisma from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { getT } from "@/lib/i18n";
import { Flag } from "./icons";

/** Kutaa bitaa fuula seenii/qophii: alaabaa, maqaa dhaabbataa fi lakkoofsa gurguddoo */
export default async function AuthHero() {
  const s = await getSettings();
  const t = await getT();
  let counts: [string, number][] = [];
  try {
    const [k, l, sc] = await Promise.all([prisma.kpi.count({ where: { active: true } }), prisma.location.count({ where: { active: true } }), prisma.sector.count({ where: { active: true } })]);
    if (k) counts = [[t("tbl.kpi"), k], [t("tbl.sector"), sc], [t("tbl.location"), l]];
  } catch { counts = []; }
  return (
    <div className="auth-hero">
      <Flag url={s.logo_url} w={96} />
      {s.banner_top ? <div className="banner-top">{s.banner_top}</div> : null}
      <h1>{s.org_name}</h1>
      {s.org_subtitle ? <div className="banner-sub">{s.org_subtitle}</div> : null}
      <h2 style={{ marginTop: 28 }}>{s.app_title}</h2>
      {null}
      {counts.length ? (
        <div className="tiles" style={{ maxWidth: 560 }}>
          {counts.map(([n, v]) => <div key={n} className="tile"><span>{n}</span><b>{v}</b></div>)}
        </div>
      ) : null}
    </div>
  );
}
