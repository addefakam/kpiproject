import Link from "next/link";
import { getUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { logoutAction } from "@/app/actions/auth";
import { Icon } from "./icons";

export default async function UserChip() {
  const u = await getUser();
  if (!u) return null;
  const t = await getT();
  const scope = [u.sector?.name, u.location?.name].filter(Boolean).join(" · ");
  return (
    <div className="userbox">
      <Link href="/jecha-icciitii" className="iconbtn" title={t("nav.password")}><Icon name="key" /></Link>
      <div className="chip-user" title={scope}>
        <Icon name="shield" />
        <span><b>{u.fullName || u.username}</b> · {u.role.name}{scope ? <small>{scope}</small> : null}</span>
        <form action={logoutAction}>
          <button type="submit" className="iconbtn round" title={t("nav.logout")}><Icon name="logout" size={18} /></button>
        </form>
      </div>
    </div>
  );
}
