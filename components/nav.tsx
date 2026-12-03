"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Nav({ items }: { items: { href: string; label: string; match?: string }[] }) {
  const p = usePathname();
  const on = (it: { href: string; match?: string }) => (it.href === "/" ? p === "/" : p.startsWith(it.match ?? it.href));
  return (
    <nav className="main">
      {items.map((it) => <Link key={it.href} href={it.href} className={on(it) ? "on" : ""}>{it.label}</Link>)}
    </nav>
  );
}
