"use client";
// KPI hedduu al tokkoon haquu: lakkoofsa filatamanii agarsiisa, mirkaneessa maqaa KPI filatamanii wajjin gaafata.
import { useEffect, useState } from "react";

const fill = (s: string, p: Record<string, string | number>) => Object.entries(p).reduce((a, [k, v]) => a.split("{" + k + "}").join(String(v)), s);

export function KpiDeleteBar({ form, pick, btn, selected, confirm, none }: { form: string; pick: string; btn: string; selected: string; confirm: string; none: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const count = () => setN(document.querySelectorAll(`${pick}:checked`).length);
    // "hunda filadhu" checkbox-oota koodiin jijjiira (change hin kaasu): click booda irra deebi'ii lakkaa'i
    const later = () => setTimeout(count, 0);
    document.addEventListener("change", count);
    document.addEventListener("click", later);
    count();
    return () => { document.removeEventListener("change", count); document.removeEventListener("click", later); };
  }, [pick]);
  const onClick = (e: React.MouseEvent) => {
    const boxes = Array.from(document.querySelectorAll<HTMLInputElement>(`${pick}:checked`));
    if (!boxes.length) { e.preventDefault(); window.alert(none); return; }
    const names = boxes.map((b) => "• " + (b.dataset.label ?? b.value));
    const list = names.length > 15 ? [...names.slice(0, 15), `… (+${names.length - 15})`].join("\n") : names.join("\n");
    if (!window.confirm(fill(confirm, { n: boxes.length, list }))) e.preventDefault();
  };
  return (
    <>
      <button type="submit" form={form} className="btn danger" disabled={!n} onClick={onClick}>🗑 {btn}{n ? ` (${n})` : ""}</button>
      {n ? <span className="small muted">{fill(selected, { n })}</span> : null}
    </>
  );
}
