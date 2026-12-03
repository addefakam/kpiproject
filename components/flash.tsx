"use client";
// Ergaa gocha booda (URL keessaa ?f=...) agarsiisa, achiis URL irraa haqa.
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function decode(v: string | null): [string, string][] {
  if (!v) return [];
  try {
    const b = atob(v.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
  } catch { return []; }
}

export default function Flash() {
  const sp = useSearchParams();
  const f = sp.get("f");
  const [msgs, setMsgs] = useState<[string, string][]>([]);
  useEffect(() => {
    if (!f) return;
    setMsgs(decode(f));
    const u = new URL(window.location.href);
    u.searchParams.delete("f");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
  }, [f]);
  return <>{msgs.map(([c, m], i) => <div key={i} className={`flash ${c}`}>{m}</div>)}</>;
}

/** Ergaa server irratti uumame (redirect malee) */
export function Msgs({ msgs }: { msgs: [string, string][] }) {
  return <>{msgs.map(([c, m], i) => <div key={i} className={`flash ${c}`}>{m}</div>)}</>;
}
