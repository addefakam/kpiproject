"use client";
// Gargaarsa browser: filannoo ofumaan erguu, % yeroo barreeffamu herreguu, jijjiirama hin olkaa'amne akeekachiisuu,
// mirkaneessa (confirm) fi ergaa (flash) URL irraa haquu. Event delegation: fuula haaraa irrattis ni hojjeta.
import { useEffect } from "react";

const num = (v: string | null | undefined) => {
  if (v === undefined || v === null) return null;
  const s = String(v).replace(/\s/g, "").replace(/,/g, "");
  if (s === "") return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
};

function recalc(tr: HTMLElement) {
  const planEl = tr.querySelector<HTMLInputElement | HTMLElement>(".plan");
  const plan = planEl ? num("value" in planEl ? (planEl as HTMLInputElement).value : (planEl as HTMLElement).dataset.v) : null;
  const ovr = tr.querySelector<HTMLInputElement>(".ovr"), act = tr.querySelector<HTMLInputElement>(".act");
  if (!act) return;
  const n = +(tr.dataset.n ?? 0), pno = +(tr.dataset.pno ?? 0);
  const ptd = ovr && num(ovr.value) !== null ? num(ovr.value) : plan === null ? null : tr.dataset.kind === "annual" ? plan : (plan * pno) / n;
  if (ovr && ptd !== null) ovr.placeholder = ptd.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const a = num(act.value), cell = tr.querySelector(".pct");
  let pct: number | null = null;
  if (a !== null && ptd) pct = tr.dataset.hib === "1" ? a / ptd : a ? ptd / a : null;
  if (cell) cell.textContent = pct === null ? "" : (pct * 100).toFixed(1) + "%";
  const m = tr.querySelector<HTMLInputElement>(".m"), f = tr.querySelector<HTMLInputElement>(".f");
  if (m && f && a !== null && num(m.value) !== null && num(f.value) !== null) {
    const bad = Math.abs(num(m.value)! + num(f.value)! - a) > Number(tr.dataset.tol ?? 0.5);
    m.style.borderColor = f.style.borderColor = bad ? "#c62828" : "";
  }
}

export default function Enhance() {
  useEffect(() => {
    let dirty = false;
    try { if (localStorage.getItem("kpi.side") === "1") document.body.classList.add("side-collapsed"); } catch { /* */ }
    const onChange = (e: Event) => {
      const s = e.target as HTMLSelectElement;
      if (!(s instanceof HTMLSelectElement) || !s.classList.contains("autosubmit") || !s.form) return;
      if (s.classList.contains("reset-pno")) s.form.querySelector("select[name=pno]")?.remove();
      s.form.requestSubmit ? s.form.requestSubmit() : s.form.submit();
    };
    const onInput = (e: Event) => {
      const i = e.target as HTMLInputElement;
      const tr = i.closest?.("tr.calc") as HTMLElement | null;
      if (i.closest?.("form[data-dirty]")) { i.classList.add("dirty"); dirty = true; }
      if (tr) recalc(tr);
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.(".side-nav a")) document.body.classList.remove("nav-open");
      const el = (e.target as HTMLElement).closest?.("[data-confirm],[data-checkall],[data-print],[data-collapse],.menu-btn") as HTMLElement | null;
      if (!el) return;
      if (el.dataset.confirm && !window.confirm(el.dataset.confirm)) { e.preventDefault(); e.stopPropagation(); return; }
      if (el.dataset.checkall !== undefined) document.querySelectorAll<HTMLInputElement>(el.dataset.checkall || ".pick").forEach((c) => (c.checked = (el as HTMLInputElement).checked));
      if (el.dataset.print !== undefined) window.print();
      if (el.classList.contains("menu-btn")) document.body.classList.toggle("nav-open");
      if (el.dataset.collapse !== undefined) {
        const c = document.body.classList.toggle("side-collapsed");
        try { localStorage.setItem("kpi.side", c ? "1" : "0"); } catch { /* */ }
      }
    };
    const onSubmit = (e: SubmitEvent) => {
      dirty = false;
      const f = e.target as HTMLFormElement;
      const name = f?.dataset?.colpick;
      if (!name) return;
      const reset = (e.submitter as HTMLButtonElement | null)?.name === "colreset";
      const year = 60 * 60 * 24 * 365;
      if (reset) document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
      else {
        const v = Array.from(new Set(Array.from(f.querySelectorAll<HTMLInputElement>("input[name=c]")).filter((i) => i.type === "hidden" || i.checked).map((i) => i.value))).join(",");
        document.cookie = `${name}=${encodeURIComponent(v)}; path=/; max-age=${year}; samesite=lax`;
      }
    };
    const onBefore = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    const onPrint = () => document.querySelectorAll<HTMLDetailsElement>("details.repdetail").forEach((d) => (d.open = true));
    window.addEventListener("beforeprint", onPrint);
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("beforeunload", onBefore);
    return () => {
      document.removeEventListener("change", onChange);
      document.removeEventListener("input", onInput);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("beforeunload", onBefore);
      window.removeEventListener("beforeprint", onPrint);
    };
  }, []);
  return null;
}
