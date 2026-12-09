"use client";
// Gargaarsa browser: filannoo ofumaan erguu, % yeroo barreeffamu herreguu, jijjiirama hin olkaa'amne akeekachiisuu,
// mirkaneessa (confirm) fi ergaa (flash) URL irraa haquu. Event delegation: fuula haaraa irrattis ni hojjeta.
import { useEffect } from "react";
import { score } from "@/lib/score";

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
  let pct: number | null;
  const base = num(tr.dataset.base), btd = base === null ? null : tr.dataset.kind === "annual" ? base : (base * pno) / n;
  pct = score(a, ptd, tr.dataset.hib === "1", btd);
  if (cell) cell.textContent = pct === null ? "" : (pct * 100).toFixed(1) + "%";
  const m = tr.querySelector<HTMLInputElement>(".m"), f = tr.querySelector<HTMLInputElement>(".f");
  if (m && f && a !== null && num(m.value) !== null && num(f.value) !== null) {
    const bad = Math.abs(num(m.value)! + num(f.value)! - a) > Number(tr.dataset.tol ?? 0.5);
    m.style.borderColor = f.style.borderColor = bad ? "#c62828" : "";
  }
}

/** Yeroo fayyadamaan filate cookie seenii keessa kaa'i (browser cufamu hanga ta'etti fuula hundatti hojjeta; durtiin ji'a ammaa) */
function savePeriod(form: HTMLFormElement) {
  let prev: Record<string, string> = {};
  try { prev = JSON.parse(decodeURIComponent(document.cookie.match(/(?:^|; )kpi_period=([^;]*)/)?.[1] ?? "")) ?? {}; } catch { /* */ }
  const v: Record<string, string> = { ...prev };
  for (const k of ["fy", "pt", "pno"]) {
    const el = form.querySelector<HTMLSelectElement>(`select[name=${k}]`);
    if (el) v[k] = el.value;
    else if (k === "pno" && form.querySelector("select[name=pt]")) delete v.pno; // gosa yeroo jijjiirame: yeroo ammaa
  }
  document.cookie = `kpi_period=${encodeURIComponent(JSON.stringify(v))}; path=/; SameSite=Lax`;
}

export default function Enhance() {
  useEffect(() => {
    let dirty = false;
    try { if (localStorage.getItem("kpi.side") === "1") document.body.classList.add("side-collapsed"); } catch { /* */ }
    const onChange = (e: Event) => {
      const s = e.target as HTMLSelectElement;
      if (!(s instanceof HTMLSelectElement) || !s.classList.contains("autosubmit") || !s.form) return;
      if (s.classList.contains("reset-pno")) s.form.querySelector("select[name=pno]")?.remove();
      if (["fy", "pt", "pno"].includes(s.name)) savePeriod(s.form);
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
      const tgt = e.target as HTMLElement;
      // filannoo baay'ee: ala tuquun cufi
      document.querySelectorAll<HTMLDetailsElement>("details.msel-box[open]").forEach((dd) => { if (!dd.contains(tgt)) dd.open = false; });
      // Chaartii Agarsiistuu × Aanaa: chaartii (yookaan button) tuquun gabatee isaa jalatti banuu/cufuu
      const gt = tgt.closest?.("[data-gtoggle]") as HTMLElement | null;
      if (gt) {
        const box = document.getElementById(gt.dataset.gtoggle!);
        if (box) {
          const y = window.scrollY;
          box.hidden = !box.hidden;
          box.closest("section")?.querySelectorAll(`[data-gtoggle="${gt.dataset.gtoggle}"]`).forEach((b) => b.setAttribute("aria-expanded", String(!box.hidden)));
          window.scrollTo({ top: y });
        }
        return;
      }
      // Gabatee Dameedhaan/Aanaadhaan: maqaa tuquun bal'ina sarara sana jalatti banuu/cufuu (fuula hin jijjiiru, iskiriinii hin sochoosu)
      const exp = tgt.closest?.("[data-expand]") as HTMLElement | null;
      if (exp) {
        e.preventDefault();
        const row = document.getElementById(exp.dataset.expand!);
        if (row) {
          const y = window.scrollY;
          const open = row.hidden;
          row.hidden = !open;
          exp.setAttribute("aria-expanded", String(open));
          exp.closest("tr")?.classList.toggle("xopen", open);
          window.scrollTo({ top: y });
          const body = row.querySelector<HTMLElement>(".xbody[data-src]");
          if (open && body && !body.dataset.loaded) {
            body.dataset.loaded = "1";
            const pfx = exp.dataset.expand + "-";
            fetch(body.dataset.src!, { credentials: "same-origin" })
              .then((r) => r.text())
              .then((html) => {
                const doc = new DOMParser().parseFromString(html, "text/html");
                const rep = doc.querySelector<HTMLElement>("[data-report-body]");
                if (!rep) throw new Error("no report");
                // Fuula keessatti hojii hin barbaachifne (filannoo, column filachuu) baasi; id walitti hin bu'in
                rep.querySelectorAll("form, details.colpick").forEach((n) => n.remove());
                rep.querySelectorAll<HTMLElement>("[id]").forEach((n) => (n.id = pfx + n.id));
                rep.querySelectorAll<HTMLElement>("[data-detail]").forEach((n) => (n.dataset.detail = pfx + n.dataset.detail));
                const y2 = window.scrollY;
                body.replaceChildren(...Array.from(rep.childNodes).map((n) => document.importNode(n, true)));
                body.setAttribute("data-report-body", "");
                const p = document.createElement("p"), a = document.createElement("a");
                p.className = "small noprint";
                a.href = body.dataset.src!;
                a.textContent = (body.dataset.open ?? "") + " →";
                p.append(a);
                body.append(p);
                window.scrollTo({ top: y2 });
              })
              .catch(() => { delete body.dataset.loaded; window.location.href = body.dataset.src!; });
          }
        }
        return;
      }
      // Chaartii gabaasaa: column tuquun odeeffannoo bal'aa banuu/cufuu
      const col = tgt.closest?.("[data-detail]") as HTMLElement | null;
      const close = tgt.closest?.("[data-detail-close]") as HTMLElement | null;
      const showRow = tgt.closest?.("[data-show-row]") as HTMLElement | null;
      if (col || close) {
        const chart = (col ?? close)!.closest("[data-chart]");
        const id = col?.dataset.detail;
        const panel = id ? document.getElementById(id) : null;
        const wasOpen = !!panel && !panel.hidden;
        chart?.querySelectorAll<HTMLElement>(".vdetail").forEach((d) => (d.hidden = true));
        chart?.querySelectorAll<HTMLElement>(".vcol").forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-expanded", "false"); });
        if (col && panel && !wasOpen) {
          panel.hidden = false; col.classList.add("active"); col.setAttribute("aria-expanded", "true");
          panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        return;
      }
      if (showRow) {
        e.preventDefault();
        const root: ParentNode = showRow.closest("[data-report-body]") ?? document;
        const det = root.querySelector<HTMLDetailsElement>("details.repdetail");
        if (det) det.open = true;
        const rows = root.querySelectorAll<HTMLElement>(showRow.dataset.showRow!);
        rows.forEach((r) => { r.classList.add("hl"); setTimeout(() => r.classList.remove("hl"), 2500); });
        rows[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      // Aanaalee gabaasan: radio sadarkaa → checkbox aanaalee sadarkaa sanaa qofa filata; checkbox tuquun "filannoo ofii" ta'a
      const pick = tgt.closest?.("input[data-pickset]") as HTMLInputElement | null;
      if (pick && pick.dataset.pickset) {
        const lv = (pick.dataset.levels ?? "").split(",");
        pick.closest("fieldset")?.querySelectorAll<HTMLInputElement>(pick.dataset.pickset).forEach((c) => (c.checked = lv.includes(c.dataset.level ?? "")));
      }
      const kl = tgt.closest?.("input.kloc") as HTMLInputElement | null;
      if (kl) { const cu = kl.closest("fieldset")?.querySelector<HTMLInputElement>('input[data-pickset=""]'); if (cu) cu.checked = true; }
      const el = tgt.closest?.("[data-confirm],[data-checkall],[data-print],[data-collapse],.menu-btn") as HTMLElement | null;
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
    const onOver = (e: Event) => {
      const c = (e.target as HTMLElement).closest?.(".vcol") as HTMLElement | null;
      const tip = c?.querySelector<HTMLElement>(".hb-tip");
      if (!c || !tip) return;
      const r = c.getBoundingClientRect();
      tip.style.left = Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130) + "px";
      tip.style.top = Math.max(r.top + 20, 8) + "px";
    };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("focusin", onOver);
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
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("focusin", onOver);
    };
  }, []);
  return null;
}
