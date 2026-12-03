import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import prisma from "@/lib/prisma";
import { getT } from "@/lib/i18n";
import { setting } from "@/lib/settings";
import Flash from "@/components/flash";
import AuthHero from "@/components/authhero";
import { loginAction } from "@/app/actions/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  let users = 1;
  try { users = await prisma.user.count(); } catch { users = 0; }
  if (!users) redirect("/qophii");
  const t = await getT();
  return (
    <div className="auth">
      <AuthHero />
      <div className="auth-card">
        <h2>{t("auth.login")}</h2>
        <p className="muted">{await setting("app_title", "")}</p>
        <Suspense fallback={null}><Flash /></Suspense>
        <form action={loginAction}>
          <input type="hidden" name="next" value={sp.next ?? ""} />
          <label>{t("auth.username")}<input name="username" autoFocus required /></label>
          <label>{t("auth.password")}<input name="password" type="password" required /></label>
          <button className="btn primary">{t("auth.login")}</button>
        </form>
      </div>
    </div>
  );
}
