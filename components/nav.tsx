"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export default function Nav({ items }: { items: { href: string; label: string; icon: string; match?: string }[] }) {
  const p = usePathname();
  const on = (it: { href: string; match?: string }) => (it.href === "/" ? p === "/" : p.startsWith(it.match ?? it.href));
  return (
    <nav className="side-nav">
      {items.map((it) => (
        <Link key={it.href} href={it.href} className={on(it) ? "on" : ""} title={it.label}>
          <Icon name={it.icon} /><span className="lbl">{it.label}</span>
        </Link>
      ))}
    </nav>
  );
}
