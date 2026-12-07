"use client";
// Gaaffii AI: kutaa chat (fuula hunda irratti, mallattoo gubbaa mirgaa gadii). Deebiin yeroo qophaa'u ni mul'ata (stream).
// Ajajni (galtee, karoora, mirkaneessa) kaardii mirkaneessaa qaba: "Mirkaneessi" yoo tuqame qofa raawwatama.
import { useEffect, useRef, useState } from "react";
import { mdToHtml } from "@/lib/md";
import { Icon } from "./icons";

type Card = { id: number; kind: string; title: string; head: string[]; rows: string[][]; note?: string; status: string; result?: string };
type Msg = { role: "user" | "assistant"; text: string; tools?: string[]; cards?: Card[]; error?: string };
type L = Record<string, string>;

const KEY = "kpi.ai.chat", LKEY = "kpi.ai.lang";

export default function AiChat({ labels: t, suggestions }: { labels: L; suggestions: string[] }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [lang, setLang] = useState("om");
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const s = sessionStorage.getItem(KEY); if (s) setMsgs(JSON.parse(s));
      const l = localStorage.getItem(LKEY); if (l) setLang(l);
    } catch { /* */ }
  }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))); } catch { /* */ } }, [msgs]);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [msgs, open]);
  useEffect(() => {
    document.body.classList.toggle("ai-open", open);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  const patchLast = (f: (m: Msg) => Msg) => setMsgs((ms) => [...ms.slice(0, -1), f(ms[ms.length - 1])]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    const history = [...msgs, { role: "user" as const, text: q }];
    setMsgs([...history, { role: "assistant", text: "", tools: [] }]);
    setBusy(true);
    const ac = new AbortController();
    abort.current = ac;
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ac.signal,
        body: JSON.stringify({ lang, messages: history.map((m) => ({ role: m.role, content: m.text + cardNotes(m) })) }),
      });
      if (!res.ok || !res.body) {
        const e = res.status === 429 ? "ai.err_limit" : res.status === 503 ? "ai.err_disabled" : res.status === 401 ? "ai.err_auth" : "ai.err_failed";
        patchLast((m) => ({ ...m, error: t[e] ?? e }));
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.t === "text") patchLast((m) => ({ ...m, text: m.text + ev.d }));
          else if (ev.t === "tool") patchLast((m) => ({ ...m, tools: [...(m.tools ?? []), ev.name] }));
          else if (ev.t === "action") patchLast((m) => ({ ...m, cards: [...(m.cards ?? []), ev.action] }));
          else if (ev.t === "error") patchLast((m) => ({ ...m, error: t["ai.err_" + ev.e] ?? t["ai.err_failed"] }));
        }
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) patchLast((m) => ({ ...m, error: t["ai.err_failed"] }));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  async function decide(card: Card, decision: "confirm" | "cancel") {
    setCard(card.id, { status: "running" });
    try {
      const r = await fetch("/api/ai/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: card.id, decision }) });
      const j = await r.json();
      setCard(card.id, { status: j.status ?? "failed", result: j.result });
    } catch { setCard(card.id, { status: "failed" }); }
  }
  const setCard = (id: number, p: Partial<Card>) =>
    setMsgs((ms) => ms.map((m) => (m.cards?.some((c) => c.id === id) ? { ...m, cards: m.cards.map((c) => (c.id === id ? { ...c, ...p } : c)) } : m)));

  const result = (c: Card) => {
    if (c.status !== "done" || !c.result) return "";
    try { const r = JSON.parse(c.result); return (t["ai.saved_n"] ?? "{saved}").replace("{saved}", r.saved).replace("{skipped}", r.skipped); } catch { return ""; }
  };

  return (
    <>
      <button type="button" className="ai-fab" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t["ai.title"]}>
        <Icon name="chat" size={22} /><span>{t["ai.title"]}</span>
      </button>
      {open ? (
        <section className="ai-panel" role="dialog" aria-label={t["ai.title"]}>
          <header className="ai-head">
            <div><b>{t["ai.title"]}</b><small>{t["ai.sub"]}</small></div>
            <select value={lang} onChange={(e) => { setLang(e.target.value); try { localStorage.setItem(LKEY, e.target.value); } catch { /* */ } }} aria-label={t["ai.lang"]}>
              <option value="om">Oromoo</option><option value="am">አማርኛ</option><option value="en">English</option>
            </select>
            <button type="button" className="ai-x" title={t["ai.clear"]} onClick={() => { abort.current?.abort(); setMsgs([]); }} disabled={!msgs.length}>↺</button>
            <button type="button" className="ai-x" title={t["ai.close"]} onClick={() => setOpen(false)}>✕</button>
          </header>
          <div className="ai-list" ref={list}>
            {!msgs.length ? (
              <div className="ai-empty">
                <p>{t["ai.hello"]}</p>
                <div className="ai-sugg">{suggestions.map((s) => <button type="button" key={s} onClick={() => send(s)}>{s}</button>)}</div>
                <p className="small muted">{t["ai.disclaimer"]}</p>
              </div>
            ) : msgs.map((m, i) => (
              <div key={i} className={"ai-msg " + m.role}>
                {m.role === "user" ? <div className="ai-bubble">{m.text}</div> : (
                  <div className="ai-bubble">
                    {m.tools?.length && !m.text && busy && i === msgs.length - 1 ? <div className="ai-tools">{t["ai.reading"]} <i className="ai-dots" /></div> : null}
                    {m.text ? <div className="ai-md" dangerouslySetInnerHTML={{ __html: mdToHtml(m.text) }} /> : busy && i === msgs.length - 1 && !m.tools?.length ? <i className="ai-dots" /> : null}
                    {m.cards?.map((c) => (
                      <div key={c.id} className={"ai-card st-" + c.status}>
                        <div className="ai-card-h"><b>{c.title}</b><span>#{c.id}</span></div>
                        <div className="ai-card-t"><table className="tbl"><thead><tr>{c.head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                          <tbody>{c.rows.map((r, j) => <tr key={j}>{r.map((v, k) => <td key={k} className={c.head[k] === "Haaraa" ? "ai-new" : c.head[k] === "KPI" ? "ai-wrap" : undefined}>{v}</td>)}</tr>)}</tbody></table></div>
                        {c.note ? <p className="small muted">{c.note}</p> : null}
                        {c.status === "proposed" ? (
                          <div className="ai-card-b">
                            <button type="button" className="btn primary" onClick={() => decide(c, "confirm")}>{t["ai.confirm"]}</button>
                            <button type="button" className="btn" onClick={() => decide(c, "cancel")}>{t["ai.cancel"]}</button>
                          </div>
                        ) : <div className="ai-card-s">{t["ai.st_" + c.status] ?? c.status} {result(c)}</div>}
                      </div>
                    ))}
                    {m.error ? <div className="ai-err">{m.error}</div> : null}
                  </div>
                )}
              </div>
            ))}
          </div>
          <form className="ai-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <textarea value={input} rows={1} placeholder={t["ai.placeholder"]} maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input); } }} />
            {busy ? <button type="button" className="btn" onClick={() => abort.current?.abort()}>{t["ai.stop"]}</button>
              : <button type="submit" className="btn primary" disabled={!input.trim()}>{t["ai.send"]}</button>}
          </form>
        </section>
      ) : null}
    </>
  );
}

/** Haala kaardii mirkaneessaa seenaa keessatti AI'f beeksisi (galmeen dhugaan server irra jira) */
function cardNotes(m: Msg) {
  if (!m.cards?.length) return "";
  return "\n" + m.cards.map((c) => `[Confirmation card #${c.id} "${c.title}": ${c.status === "done" ? "CONFIRMED by user and executed " + (c.result ?? "") : c.status === "proposed" ? "not yet confirmed" : c.status}]`).join("\n");
}
