"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

type Item = { href: string; label: string; icon: string; match?: string; sub?: boolean; parent?: string };

export default function Nav({ items }: { items: Item[] }) {
  const p = usePathname();
  const on = (it: Item) => (it.sub ? p.startsWith(it.href) : it.href === "/" ? p === "/" : p.startsWith(it.match ?? it.href));
  // Tarree ijoo ilmaan qabu (fkn. Karoora Waggaa): bal'isuu/dachaasuu. Fuula isaa irratti yoo jiraate ofumaan bal'ata.
  const parents = new Set(items.filter((i) => i.parent).map((i) => i.parent!));
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try { setOpen(JSON.parse(localStorage.getItem("kpi.nav.open") ?? "{}")); } catch { /* */ }
  }, []);
  const isOpen = (href: string) => open[href] ?? p.startsWith(href);
  const toggle = (href: string) => {
    const next = { ...open, [href]: !isOpen(href) };
    setOpen(next);
    try { localStorage.setItem("kpi.nav.open", JSON.stringify(next)); } catch { /* */ }
  };
  const cls = (it: Item) => [on(it) ? "on" : "", it.sub ? "sub" : ""].join(" ").trim() || undefined;
  return (
    <nav className="side-nav">
      {items.map((it) => {
        if (it.parent && !isOpen(it.parent)) return null;
        const link = (
          <Link key={it.href} href={it.href} className={cls(it)} title={it.label}>
            <Icon name={it.icon} size={it.sub ? 18 : undefined} /><span className="lbl">{it.label}</span>
          </Link>
        );
        if (!parents.has(it.href)) return link;
        const o = isOpen(it.href);
        return (
          <div key={it.href} className="nav-grp">
            {link}
            <button type="button" className={"nav-tgl" + (o ? " open" : "")} aria-expanded={o} aria-label={it.label} onClick={() => toggle(it.href)}>
              <Icon name="chevron" size={16} />
            </button>
          </div>
        );
      })}
    </nav>
  );
}
