import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { changePasswordAction } from "@/app/actions/auth";
import { PageHead } from "@/components/ui";

export default async function PasswordPage() {
  const u = await requireUser(undefined, { allowPwChange: true });
  const t = await getT();
  return (
    <>
    <PageHead title={t("auth.change_title")} />
    <div className="card narrow">
      {u.mustChangePw ? <div className="flash warning">{t("auth.must_change")}</div> : null}
      <form action={changePasswordAction} className="stack">
        <label>{t("auth.old")}<input name="old" type="password" required /></label>
        <label>{t("auth.new")}<input name="new" type="password" required /></label>
        <label>{t("auth.new2")}<input name="new2" type="password" required /></label>
        <button className="btn primary">{t("btn.save")}</button>
      </form>
    </div>
    </>
  );
}
