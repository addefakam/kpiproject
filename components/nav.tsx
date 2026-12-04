"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export default function Nav({ items }: { items: { href: string; label: string; icon: string; match?: string; sub?: boolean }[] }) {
  const p = usePathname();
  const on = (it: { href: string; match?: string; sub?: boolean }) => !it.sub && (it.href === "/" ? p === "/" : p.startsWith(it.match ?? it.href));
  return (
    <nav className="side-nav">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className={[on(it) ? "on" : "", it.sub ? "sub" : ""].join(" ").trim() || undefined} title={it.label}>
          <Icon name={it.icon} size={it.sub ? 18 : undefined} /><span className="lbl">{it.label}</span>
        </Link>
      ))}
    </nav>
  );
}
