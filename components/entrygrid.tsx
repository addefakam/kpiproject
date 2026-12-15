"use client";
// Galtee Daataa (Damee tokko): seelii tokko tokkoof % fi mirkaneessa (C3–C6, C8) yeroo barreeffamu herrega,
// Raawwii duwwaa (C4) ni calaqqisiisa, lakkoofsa guutamee agarsiisa, Enter'n seelii Raawwii itti aanutti darba,
// fi mirkaneessa olkaa'uu (confirm) cuunfaa waliin qopheessa. Seeliin `.ecell` (sarara yookaan seelii matrix) tokko.
import { useEffect } from "react";
import { score } from "@/lib/score";
import { monthFromWeeks, monthOnly, type WeekMode, type WeekVal } from "@/lib/weekcalc";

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

type J = { a: number | null; m: number | null; f: number | null } | null;
const pj = (s: string | undefined): unknown => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const raw = (n: number | null) => (n === null ? "" : String(n));
const r9 = (n: number) => Math.round(n * 1e9) / 1e9;

/** Galtee torbanaa: Raawwii Hanga Ammaa (fi Dhiira/Dubartii) torbanoota irraa herregi (server wajjin seera tokko: lib/weekcalc) */
function weekly(cell: HTMLElement) {
  if (!cell.dataset.wmode) return;
  const act = cell.querySelector<HTMLInputElement>("input.act.calc");
  if (!act) return;
  const ws = new Map<number, WeekVal>();
  for (const [w, v] of Object.entries((pj(cell.dataset.weeks) ?? {}) as Record<string, J>))
    ws.set(Number(w), { week: Number(w), actual: v?.a ?? null, male: v?.m ?? null, female: v?.f ?? null });
  cell.querySelectorAll<HTMLInputElement>("input.wk").forEach((i) => {
    const w = Number(i.dataset.w), v = ws.get(w) ?? { week: w, actual: null, male: null, female: null };
    const n = num(i.value), x = n === null || Number.isNaN(n) ? null : n;
    if (i.classList.contains("wa")) v.actual = x; else if (i.classList.contains("wm")) v.male = x; else v.female = x;
    ws.set(w, v);
  });
  const mode = cell.dataset.wmode as WeekMode, split = cell.dataset.split === "1";
  const prev = pj(cell.dataset.wprev) as J, cur = pj(cell.dataset.cur) as J;
  const list = [...ws.values()];
  let v = monthFromWeeks(mode, list, prev ? { actual: prev.a, male: prev.m, female: prev.f } : null, split);
  // torbanni tokkollee hin jiru: daataa ji'aa duraanii (torban malee galfame) akkuma jirutti; torbanoota haquun duwwaa godha
  if (!v) v = cell.dataset.had === "1" || !cur ? { actual: null, male: null, female: null } : { actual: cur.a, male: cur.m, female: cur.f };
  act.value = raw(v.actual);
  const m = cell.querySelector<HTMLInputElement>("input.m.calc"), f = cell.querySelector<HTMLInputElement>("input.f.calc");
  if (m) m.value = raw(v.male);
  if (f) f.value = raw(v.female);
  const mo = cell.querySelector(".wmo");
  if (mo) { const x = monthOnly(mode, list); mo.textContent = x === null ? "–" : x.toLocaleString(); }
}

function check(cell: HTMLElement, rules: Rule[]) {
  weekly(cell);
  const act = cell.querySelector<HTMLInputElement>("input.act");
  if (!act) return;
  const m = cell.querySelector<HTMLInputElement>("input.m"), f = cell.querySelector<HTMLInputElement>("input.f");
  const a = num(act.value), mv = m ? num(m.value) : null, fv = f ? num(f.value) : null;
  const plan = dv(cell, "plan"), ptd = dv(cell, "ptd"), prev = dv(cell, "prev"), tol = dv(cell, "tol") ?? 0.5;
  const wks = Array.from(cell.querySelectorAll<HTMLInputElement>("input.wk"));
  const bad = [act, m, f, ...wks].filter((i): i is HTMLInputElement => !!i && Number.isNaN(num(i.value)));
  [act, m, f, ...wks].forEach((i) => i?.classList.toggle("bad", bad.includes(i)));
  // Raawwii Hanga Ammaa kallattiin galfama. KPI baay'inaa (inc): Raawwii Ji'a Kanaa = Hanga Ammaa − Hanga ji'a darbee
  const inc = cell.dataset.inc === "1";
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
  wks.filter((i) => i.classList.contains("wa")).forEach((i) => i.classList.toggle("empty", i.value.trim() === ""));
  const hib = cell.dataset.hib === "1";
  const pct = score(A, ptd, hib, dv(cell, "btd"));
  const pc = cell.querySelector(".pct");
  if (pc) pc.textContent = pct === null ? "" : (pct * 100).toFixed(1) + "%";
  if (inc) {
    // Raawwii Ji'a Kanaa: Hanga Ammaa galfame − Hanga ji'a darbee (ji'a 1ffaa: 0). Negaatiivii yoo ta'e akeekkachiisi.
    const sub = (v: number | null, p: string) => (v === null || Number.isNaN(v) ? null : r9(v - (dv(cell, p) ?? 0)));
    const mo = sub(A, "prev"), mm = sub(mv, "pm"), mf = sub(fv, "pf");
    const fmt = (v: number | null) => (v === null ? "" : v.toLocaleString());
    cell.querySelectorAll(".moval").forEach((e) => { e.textContent = fmt(mo); e.classList.toggle("bad-text", mo !== null && mo < 0); });
    cell.querySelectorAll(".mog").forEach((e) => (e.textContent = mm === null && mf === null ? "" : `${fmt(mm)} / ${fmt(mf)}`));
    cell.querySelectorAll<HTMLElement>(".modrop").forEach((e) => (e.hidden = !(mo !== null && mo < 0)));
    act.classList.toggle("warn", mo !== null && mo < 0);
  }
  const pa = score(A, plan, hib, dv(cell, "base")), exp = dv(cell, "exp");
  const pan = cell.querySelector(".pan");
  if (pan) pan.textContent = pa === null ? "" : (pa * 100).toFixed(1) + "%";
  const gap = cell.querySelector(".gap");
  if (gap) {
    const g = pa === null || exp === null ? null : pa - exp, form = cell.closest("form");
    gap.classList.toggle("good-text", g !== null && g >= 0); gap.classList.toggle("bad-text", g !== null && g < 0);
    gap.textContent = g === null ? "" : `${g >= 0 ? "▲ +" : "▼ "}${(g * 100).toFixed(1)} · ${(g >= 0 ? form?.dataset.ahead : form?.dataset.behind) ?? ""}`;
  }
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
      // galtee torbanaa: Raawwii torbanaa (wa) gidduu darba
      const all = Array.from(form.querySelectorAll<HTMLInputElement>("input.act:not(.calc), input.wa"));
      const cur = i.classList.contains("wa") ? i : i.closest(".ecell")?.querySelector<HTMLInputElement>("input.act:not(.calc), input.wa");
      const ix = cur ? all.indexOf(cur) : -1;
      const nx = all[ix + (e.shiftKey ? -1 : 1)];
      if (nx) { nx.focus(); nx.select(); }
    };
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest?.("[data-goto-empty]");
      if (!b) return;
      e.preventDefault();
      const c = form.querySelector<HTMLElement>(".ecell.empty");
      const i = form.querySelector<HTMLInputElement>("input.bad") ?? c?.querySelector<HTMLInputElement>("input.wa.empty, input.act.empty:not(.calc)") ?? form.querySelector<HTMLInputElement>("input.act.empty:not(.calc)");
      if (i) { i.scrollIntoView({ behavior: "smooth", block: "center" }); i.focus({ preventScroll: true }); }
    };
    form.addEventListener("input", onInput);
    form.addEventListener("keydown", onKey);
    form.addEventListener("click", onClick);
    return () => { form.removeEventListener("input", onInput); form.removeEventListener("keydown", onKey); form.removeEventListener("click", onClick); };
  }, [formId]);
  return null;
}
