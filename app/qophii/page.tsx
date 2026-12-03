import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import prisma from "@/lib/prisma";
import { getT } from "@/lib/i18n";
import Flash from "@/components/flash";
import AuthHero from "@/components/authhero";
import { setupAction } from "@/app/actions/auth";

export default async function SetupPage() {
  await connection();
  let users = 0;
  try { users = await prisma.user.count(); } catch { users = 0; }
  if (users) redirect("/seeni");
  const t = await getT();
  const disabled = !process.env.SETUP_TOKEN;
  return (
    <div className="auth">
      <AuthHero />
      <div className="auth-card">
        <h2>{t("setup.title")}</h2>
        <Suspense fallback={null}><Flash /></Suspense>
        {disabled ? <p>{t("setup.disabled")}</p> : (
          <>
            <p className="small muted">{t("setup.help")}</p>
            <form action={setupAction} className="stack">
              <label>{t("setup.token")}<input name="token" type="password" required /></label>
              <label>{t("setup.admin_user")}<input name="username" defaultValue="admin" required /></label>
              <label>{t("auth.new")}<input name="password" type="password" minLength={8} required /></label>
              <label>{t("auth.new2")}<input name="password2" type="password" minLength={8} required /></label>
              <label className="chk"><input type="checkbox" name="import_workbook" value="1" defaultChecked /> {t("setup.import")}</label>
              <button className="btn primary">{t("setup.run")}</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
