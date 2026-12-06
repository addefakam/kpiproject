import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { saveUserAction } from "@/app/actions/admin";
import { listOwners } from "@/lib/owners";

export default async function UserEdit({ params, searchParams }: { params: Promise<{ rid: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireUser("canAdmin");
  const t = await getT();
  const { rid } = await params;
  const id = rid === "haaraa" ? null : Number(rid);
  const row = id ? await prisma.user.findUnique({ where: { id } }) : null;
  if (rid !== "haaraa" && !row) notFound();
  const [roles, sectors, locations, owners] = await Promise.all([
    prisma.role.findMany({ orderBy: { sort: "asc" } }),
    prisma.sector.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }] }),
    prisma.location.findMany({ orderBy: [{ sort: "asc" }, { name: "asc" }] }),
    listOwners(),
  ]);
  return (
    <>
      <PageHead over={t("over.admin")} title={`${t("tbl.user")} – ${row?.username ?? t("btn.new")}`}>
        <a className="btn" href="/bulchiinsa/fayyadamtoota">← {t("btn.back")}</a>
      </PageHead>
      <form action={saveUserAction} className="card form" autoComplete="off" key={(await searchParams).f ?? ""}>
        <input type="hidden" name="_id" value={id ?? ""} />
        <label>{t("f.username")}<input name="username" defaultValue={row?.username ?? ""} required /></label>
        <label>{t("f.full_name")}<input name="fullName" defaultValue={row?.fullName ?? ""} /></label>
        <label>{t("f.phone")}<input name="phone" defaultValue={row?.phone ?? ""} /></label>
        <label>{t("f.role_id")}<select name="roleId" defaultValue={row?.roleId}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label>{t("f.owner")}<select name="owner" defaultValue={row?.owner ?? ""}><option value="">{t("own.none")}</option>{owners.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}</select>
          <small className="hint">{t("hint.user_owner")}</small></label>
        <label>{t("f.sector_id")}<select name="sectorId" defaultValue={row?.sectorId ?? ""}><option value="">{t("flt.all")}</option>{sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <small className="hint">{t("hint.user_sector")}</small></label>
        <label>{t("f.location_id")}<select name="locationId" defaultValue={row?.locationId ?? ""}><option value="">{t("flt.all")}</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
          <small className="hint">{t("hint.user_location")}</small></label>
        <label>{t("f.password")}<input name="password" type="password" autoComplete="new-password" />
          <small className="hint">{id ? t("hint.password_keep") : t("hint.password_new")}</small></label>
        <label className="chk"><input type="checkbox" name="mustChangePw" value="1" defaultChecked /> {t("f.must_change_pw")}</label>
        <label className="chk"><input type="checkbox" name="active" value="1" defaultChecked={row ? row.active : true} /> {t("f.active")}</label>
        <div className="bar-actions"><button className="btn primary">{t("btn.save")}</button></div>
      </form>
    </>
  );
}
