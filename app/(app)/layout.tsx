import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, can } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import Nav from "@/components/nav";
import Flash from "@/components/flash";
import { Flag, Icon } from "@/components/icons";
import AiChat from "@/components/aichat";
import { getLabels } from "@/lib/i18n";
import { aiEnabled } from "@/lib/ai/config";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  if (!u) redirect("/seeni");
  const t = await getT();
  const s = await getSettings();
  const items: { href: string; label: string; icon: string; match?: string; sub?: boolean; parent?: string }[] = [{ href: "/", label: t("nav.dashboard"), icon: "dashboard" }];
  if (can(u, "canEnter")) {
    items.push({ href: "/galtee", label: t("nav.entry"), icon: "entry" }, { href: "/karoora", label: t("nav.plans"), icon: "plan" });
  }
  // Mirkaneessa: bulchaa qofa
  if (can(u, "canAdmin")) items.push({ href: "/mirkaneessa", label: t("nav.approve"), icon: "approve" });
  items.push({ href: "/gabaasa", label: t("nav.report"), icon: "report" }, { href: "/qulqullina", label: t("nav.quality"), icon: "quality" }, { href: "/kpi", label: t("nav.kpi"), icon: "kpi" });
  if (can(u, "canImport")) items.push({ href: "/galchii", label: t("nav.import"), icon: "import" });
  if (can(u, "canAdmin")) {
    // Bulchiinsa: kutaa sidebar bal'atu (itti gaafatamtoota, fayyadamtoota, gahee)
    items.push({ href: "/bulchiinsa", label: t("nav.admin"), icon: "admin", match: "/bulchiinsa" },
      { href: "/bulchiinsa/itti-gaafatamtoota", label: t("own.title"), icon: "users", sub: true, parent: "/bulchiinsa" },
      { href: "/bulchiinsa/fayyadamtoota", label: t("tbl.user"), icon: "user", sub: true, parent: "/bulchiinsa" },
      { href: "/bulchiinsa/t/role", label: t("tbl.role"), icon: "role", sub: true, parent: "/bulchiinsa" },
      { href: "/bulchiinsa/cufaa", label: t("lock.title"), icon: "lock", sub: true, parent: "/bulchiinsa" });
  }
  items.push({ href: "/gargaarsa", label: t("nav.help"), icon: "help" });
  // Gaaffii AI: ANTHROPIC_API_KEY fi qindaa'ina 'ai_enabled' yoo jiraate qofa
  const ai = !u.mustChangePw && (await aiEnabled());
  const aiLabels = ai ? Object.fromEntries(Object.entries(await getLabels()).filter(([k]) => k.startsWith("ai."))) : {};
  return (
    <div className="shell">
      <aside className="side">
        <Link href="/" className="side-brand">
          <Flag url={s.logo_url} w={52} />
          <span><b>{s.app_title}</b><small>{s.org_name}</small></span>
        </Link>
        <Nav items={items} />
        <div className="side-foot">
          <div className="live"><i />{t("side.db_live")}</div>
          <button type="button" className="collapse" data-collapse="" title={t("side.collapse")}>
            <Icon name="chevron" size={18} /><span className="lbl">{t("side.collapse")}</span>
          </button>
        </div>
      </aside>
      <div className="content">
        <header className="banner">
          <button type="button" className="menu-btn" aria-label="menu"><Icon name="menu" /></button>
          <Flag url={s.logo_url} w={96} />
          <div className="banner-main">
            {s.banner_top ? <div className="banner-top">{s.banner_top}</div> : null}
            <div className="banner-title">{s.org_name}</div>
            {s.org_subtitle ? <div className="banner-sub">{s.org_subtitle}</div> : null}
          </div>
          <div className="banner-right">
            <b>{s.app_title}</b>
            {s.banner_right ? <small>{s.banner_right}</small> : null}
          </div>
        </header>
        <main>
          <Suspense fallback={null}><Flash /></Suspense>
          {children}
        </main>
      </div>
      {ai ? <AiChat labels={aiLabels} suggestions={(aiLabels["ai.suggest"] ?? "").split("|").filter(Boolean)} /> : null}
    </div>
  );
}
