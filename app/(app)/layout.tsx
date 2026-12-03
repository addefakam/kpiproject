import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser, can } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { setting } from "@/lib/settings";
import Nav from "@/components/nav";
import Flash from "@/components/flash";
import { logoutAction } from "@/app/actions/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  if (!u) redirect("/seeni");
  const t = await getT();
  const items: { href: string; label: string; match?: string }[] = [{ href: "/", label: t("nav.dashboard") }];
  if (can(u, "canEnter")) items.push({ href: "/galtee", label: t("nav.entry") }, { href: "/karoora", label: t("nav.plans") });
  if (can(u, "canApprove")) items.push({ href: "/mirkaneessa", label: t("nav.approve") });
  items.push({ href: "/gabaasa", label: t("nav.report") }, { href: "/qulqullina", label: t("nav.quality") }, { href: "/kpi", label: t("nav.kpi") });
  if (can(u, "canImport")) items.push({ href: "/galchii", label: t("nav.import") });
  if (can(u, "canAdmin")) items.push({ href: "/bulchiinsa", label: t("nav.admin") });
  items.push({ href: "/gargaarsa", label: t("nav.help") });
  return (
    <>
      <header className="top">
        <div className="brand">
          <Link href="/">{await setting("app_title", "")}</Link>
          <small>{await setting("org_name", "")}</small>
        </div>
        <button className="menu-btn" type="button">☰</button>
        <Nav items={items} />
        <div className="who">
          <b>{u.fullName || u.username}</b>
          <small>{u.role.name}{u.sector ? ` · ${u.sector.name}` : ""}{u.location ? ` · ${u.location.name}` : ""}</small>
          <Link href="/jecha-icciitii">{t("nav.password")}</Link> ·{" "}
          <form action={logoutAction} style={{ display: "inline" }}>
            <button type="submit" className="linkbtn">{t("nav.logout")}</button>
          </form>
        </div>
      </header>
      <main>
        <Suspense fallback={null}><Flash /></Suspense>
        {children}
      </main>
    </>
  );
}
