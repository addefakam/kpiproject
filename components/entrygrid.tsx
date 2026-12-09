"use client";
// Galtee Daataa (Damee tokko): seelii tokko tokkoof % fi mirkaneessa (C3–C6, C8) yeroo barreeffamu herrega,
// Raawwii duwwaa (C4) ni calaqqisiisa, lakkoofsa guutamee agarsiisa, Enter'n seelii Raawwii itti aanutti darba,
// fi mirkaneessa olkaa'uu (confirm) cuunfaa waliin qopheessa. Seeliin `.ecell` (sarara yookaan seelii matrix) tokko.
import { useEffect } from "react";
import { score } from "@/lib/score";

type Rule = { code: string; kind: string; param: number | null };

const num = (v: string | null | undefined) => {
  if (v === undefined || v === null) return null;
  let s = String(v).replace(/[\s ]/g, "");
  if (s === "" || s === "-") return null;
  if (s.includes(",") && !s.includes(".")) {
    const p = s.split(",");
    s = p.length === 2 && p[1].length !== 3 ? p[0] + "." + p[1] : s.replace(/,/g, "");
  } else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
const dv = (el: HTMLElement, k: string) => { const v = el.dataset[k]; return v === undefined || v === "" ? null : Number(v); };

function check(cell: HTMLElement, rules: Rule[]) {
  const act = cell.querySelector<HTMLInputElement>("input.act");
  if (!act) return;
  const m = cell.querySelector<HTMLInputElement>("input.m"), f = cell.querySelector<HTMLInputElement>("input.f");
  const a = num(act.value), mv = m ? num(m.value) : null, fv = f ? num(f.value) : null;
  const plan = dv(cell, "plan"), ptd = dv(cell, "ptd"), prev = dv(cell, "prev"), tol = dv(cell, "tol") ?? 0.5;
  const bad = [act, m, f].filter((i): i is HTMLInputElement => !!i && Number.isNaN(num(i.value)));
  [act, m, f].forEach((i) => i?.classList.toggle("bad", bad.includes(i)));
  const A = Number.isNaN(a) ? null : a;
  const flags: string[] = [];
  for (const r of rules) {
    let hit = false;
    const red = cell.dataset.hib === "0", ref = red ? dv(cell, "base") : plan;
    if (r.kind === "plan_missing") hit = red ? plan === null : !plan;
    else if (r.kind === "actual_missing") hit = A === null;
    else if (r.kind === "over_plan") hit = !!ref && A !== null && A > ref * (r.param ?? 1);
    else if (r.kind === "gender_mismatch" && cell.dataset.split === "1" && A !== null)
      hit = mv === null || fv === null || Number.isNaN(mv) || Number.isNaN(fv) || Math.abs(mv + fv - A) > tol;
    else if (r.kind === "decreased") hit = prev !== null && A !== null && (red ? A > prev : A < prev);
    if (hit) flags.push(r.code);
  }
  const g = flags.includes(rules.find((r) => r.kind === "gender_mismatch")?.code ?? "-");
  [m, f].forEach((i) => i?.classList.toggle("warn", g));
  cell.classList.toggle("empty", A === null && !Number.isNaN(a));
  act.classList.toggle("empty", act.value.trim() === "");
  const hib = cell.dataset.hib === "1";
  const pct = score(A, ptd, hib, dv(cell, "btd"));
  const pc = cell.querySelector(".pct");
  if (pc) pc.textContent = pct === null ? "" : (pct * 100).toFixed(1) + "%";
  const fl = cell.querySelector(".flg");
  if (fl) fl.replaceChildren(...flags.map((c) => { const s = document.createElement("span"); s.className = "flag"; s.textContent = c; s.title = rules.find((r) => r.code === c)?.kind ?? c; return s; }));
  cell.title = flags.length ? flags.join(", ") : "";
}

function summary(form: HTMLFormElement) {
  const acts = Array.from(form.querySelectorAll<HTMLInputElement>("input.act"));
  const empty = acts.filter((i) => i.value.trim() === "");
  const bad = form.querySelectorAll("input.bad").length;
  const flagged = Array.from(form.querySelectorAll<HTMLElement>(".ecell")).filter((c) => c.querySelector(".flg")?.childElementCount).length;
  const filled = acts.length - empty.length;
  const set = (sel: string, v: number | string) => form.querySelectorAll(sel).forEach((e) => (e.textContent = String(v)));
  set("[data-sum=filled]", filled); set("[data-sum=total]", acts.length); set("[data-sum=empty]", empty.length);
  set("[data-sum=flagged]", flagged); set("[data-sum=bad]", bad);
  form.querySelectorAll<HTMLElement>("[data-sum-show]").forEach((e) => (e.hidden = !Number(e.querySelector("[data-sum]")?.textContent ?? 0)));
  const bar = form.querySelector<HTMLElement>(".fillbar > i");
  if (bar) bar.style.width = acts.length ? `${(filled / acts.length) * 100}%` : "0";
  // Mirkaneessa olkaa'uu: cuunfaa yeroo ammaa
  form.querySelectorAll<HTMLElement>("button[data-confirm-tpl]").forEach((b) => {
    b.dataset.confirm = b.dataset.confirmTpl!.replace("{filled}", String(filled)).replace("{total}", String(acts.length))
      .replace("{empty}", String(empty.length)).replace("{flagged}", String(flagged)).replace("{bad}", String(bad));
  });
}

export default function EntryGrid({ formId }: { formId: string }) {
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let rules: Rule[] = [];
    try { rules = JSON.parse(form.dataset.rules ?? "[]"); } catch { /* */ }
    form.querySelectorAll<HTMLElement>(".ecell").forEach((c) => check(c, rules));
    summary(form);
    const onInput = (e: Event) => {
      const cell = (e.target as HTMLElement).closest?.(".ecell") as HTMLElement | null;
      if (cell) { check(cell, rules); summary(form); }
    };
    const onKey = (e: KeyboardEvent) => {
      const i = e.target as HTMLInputElement;
      if (e.key !== "Enter" || !(i instanceof HTMLInputElement)) return;
      // Enter foormii hin ergu: Raawwii itti aanutti darba (Shift+Enter: duubatti)
      e.preventDefault();
      const all = Array.from(form.querySelectorAll<HTMLInputElement>("input.act"));
      const cur = i.closest(".ecell")?.querySelector<HTMLInputElement>("input.act");
      const ix = cur ? all.indexOf(cur) : -1;
      const nx = all[ix + (e.shiftKey ? -1 : 1)];
      if (nx) { nx.focus(); nx.select(); }
    };
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest?.("[data-goto-empty]");
      if (!b) return;
      e.preventDefault();
      const i = form.querySelector<HTMLInputElement>("input.act.empty, input.bad");
      if (i) { i.scrollIntoView({ behavior: "smooth", block: "center" }); i.focus({ preventScroll: true }); }
    };
    form.addEventListener("input", onInput);
    form.addEventListener("keydown", onKey);
    form.addEventListener("click", onClick);
    return () => { form.removeEventListener("input", onInput); form.removeEventListener("keydown", onKey); form.removeEventListener("click", onClick); };
  }, [formId]);
  return null;
}
