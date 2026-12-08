// Gaaffii AI: chat (Claude ykn Gemini + tools). Deebiin NDJSON (sarara JSON tokko tokkoon) ta'ee yeroo qophaa'u ni ergama.
// Furtuun API server irra qofa jira (ANTHROPIC_API_KEY ykn GEMINI_API_KEY); browser gara dhiyeessaa AI kallattiin hin dubbatu.
import prisma from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { settingNum } from "@/lib/settings";
import { loadCtx } from "@/lib/ai/data";
import { systemPrompt } from "@/lib/ai/prompt";
import { runTool } from "@/lib/ai/tools";
import { saveProposal } from "@/lib/ai/actions";
import { aiEnabled, dayStart } from "@/lib/ai/config";
import { getProvider } from "@/lib/ai/providers";
import type { CallTool, ChatTurn } from "@/lib/ai/providers/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_ROUNDS = 8;
const MAX_HISTORY = 24;

type In = { messages?: { role?: string; content?: unknown }[]; lang?: string };

export async function POST(req: Request) {
  const u = await getUser();
  if (!u || u.mustChangePw) return Response.json({ error: "auth" }, { status: 401 });
  const provider = await getProvider();
  if (!provider || !(await aiEnabled())) return Response.json({ error: "disabled" }, { status: 503 });

  let body: In;
  try { body = await req.json(); } catch { return Response.json({ error: "bad_request" }, { status: 400 }); }
  // Seenaa: barreeffama qofa (user/assistant), dhumarratti ergaa fayyadamaa
  const hist: ChatTurn[] = [];
  for (const m of (body.messages ?? []).slice(-MAX_HISTORY)) {
    const role = m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : null;
    const text = typeof m.content === "string" ? m.content.trim().slice(0, 4000) : "";
    if (!role || !text) continue;
    if (!hist.length && role !== "user") continue;
    hist.push({ role, text });
  }
  const last = hist[hist.length - 1];
  if (!last || last.role !== "user") return Response.json({ error: "bad_request" }, { status: 400 });
  const question = last.text;

  // Daangaa guyyaa
  const limit = (await settingNum("ai_daily_limit", 40)) * (u.role.canAdmin ? 3 : 1);
  const used = await prisma.aiLog.count({ where: { userId: u.id, ts: { gte: dayStart() } } });
  if (limit > 0 && used >= limit) return Response.json({ error: "limit", limit }, { status: 429 });

  const log = await prisma.aiLog.create({ data: { userId: u.id, question: question.slice(0, 4000) } });
  const lang = typeof body.lang === "string" ? body.lang : "om";
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(ctl) {
      const send = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      const used: string[] = [];
      let answer = "", inTok = 0, outTok = 0, error: string | null = null;
      try {
        const c = await loadCtx(u);
        const system = await systemPrompt(c, lang);
        // Meeshaa tokko: mirga fayyadamaa irratti runTool; "propose_*" kaardii mirkaneessaa qofa uuma
        const callTool: CallTool = async (name, input) => {
          used.push(name);
          const r = await runTool(c, name, input);
          if (r.proposal) {
            const card = await saveProposal(u, r.proposal);
            send({ t: "action", action: card });
            return { content: `Confirmation card #${card.id} is now shown to the user (${card.rows.length} row(s)). Nothing is saved until the user presses Confirm.` };
          }
          return { content: r.content || "{}", isError: r.isError };
        };
        const res = await provider.run({
          system, history: hist, signal: req.signal, maxRounds: MAX_ROUNDS, callTool,
          onText: (d) => { answer += d; send({ t: "text", d }); },
          onToolStart: (name) => send({ t: "tool", name }),
        });
        inTok = res.inputTokens; outTok = res.outputTokens;
        if (res.error) {
          error = res.error.log;
          send({ t: "error", e: res.error.ui });
        }
      } catch (e) {
        if (!req.signal.aborted) {
          const k = provider.classify(e);
          error = k.log;
          console.error(`ai chat (${provider.name})`, e);
          send({ t: "error", e: k.ui });
        }
      } finally {
        send({ t: "done" });
        try { ctl.close(); } catch { /* aborted */ }
        await prisma.aiLog.update({
          where: { id: log.id },
          data: { answer: answer.slice(0, 8000), tools: used.join(",") || null, inputTokens: inTok, outputTokens: outTok, error: error?.slice(0, 300) ?? null },
        }).catch(() => {});
      }
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
