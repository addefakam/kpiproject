// Gaaffii AI: chat (Claude + tools). Deebiin NDJSON (sarara JSON tokko tokkoon) ta'ee yeroo qophaa'u ni ergama.
// Furtuun API server irra qofa jira (ANTHROPIC_API_KEY); browser gara Anthropic kallattiin hin dubbatu.
import Anthropic from "@anthropic-ai/sdk";
import prisma from "@/lib/prisma";
import { getUser } from "@/lib/auth";
import { settingNum } from "@/lib/settings";
import { loadCtx } from "@/lib/ai/data";
import { systemPrompt } from "@/lib/ai/prompt";
import { TOOLS, runTool } from "@/lib/ai/tools";
import { saveProposal } from "@/lib/ai/actions";
import { aiEnabled, AI_MODEL, AI_EFFORT, dayStart } from "@/lib/ai/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MAX_ROUNDS = 8;
const MAX_HISTORY = 24;

type In = { messages?: { role?: string; content?: unknown }[]; lang?: string };

export async function POST(req: Request) {
  const u = await getUser();
  if (!u || u.mustChangePw) return Response.json({ error: "auth" }, { status: 401 });
  if (!(await aiEnabled())) return Response.json({ error: "disabled" }, { status: 503 });

  let body: In;
  try { body = await req.json(); } catch { return Response.json({ error: "bad_request" }, { status: 400 }); }
  // Seenaa: barreeffama qofa (user/assistant), dhumarratti ergaa fayyadamaa
  const hist: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of (body.messages ?? []).slice(-MAX_HISTORY)) {
    const role = m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : null;
    const text = typeof m.content === "string" ? m.content.trim().slice(0, 4000) : "";
    if (!role || !text) continue;
    if (!hist.length && role !== "user") continue;
    hist.push({ role, content: text });
  }
  const last = hist[hist.length - 1];
  if (!last || last.role !== "user") return Response.json({ error: "bad_request" }, { status: 400 });
  const question = String(last.content);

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
        const client = new Anthropic();
        const c = await loadCtx(u);
        const system = await systemPrompt(c, lang);
        const messages = [...hist];
        for (let round = 0; round < MAX_ROUNDS; round++) {
          const s = client.beta.messages.stream({
            model: AI_MODEL,
            max_tokens: 16000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            thinking: { type: "adaptive" },
            output_config: { effort: AI_EFFORT },
            system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
            tools: TOOLS,
            messages,
          }, { signal: req.signal });
          for await (const ev of s) {
            if (ev.type === "content_block_start" && ev.content_block.type === "text" && answer && !answer.endsWith("\n\n")) { answer += "\n\n"; send({ t: "text", d: "\n\n" }); }
            else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") { answer += ev.delta.text; send({ t: "text", d: ev.delta.text }); }
            else if (ev.type === "content_block_start" && ev.content_block.type === "tool_use") send({ t: "tool", name: ev.content_block.name });
          }
          const msg = await s.finalMessage();
          inTok += msg.usage.input_tokens + (msg.usage.cache_read_input_tokens ?? 0) + (msg.usage.cache_creation_input_tokens ?? 0);
          outTok += msg.usage.output_tokens;
          if (msg.stop_reason === "refusal") { error = "refusal"; send({ t: "error", e: "refusal" }); break; }
          const calls = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          if (msg.stop_reason === "max_tokens" && calls.length) { error = "max_tokens"; send({ t: "error", e: "too_long" }); break; }
          if (msg.stop_reason !== "tool_use" || !calls.length) break;
          messages.push({ role: "assistant", content: msg.content });
          const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
          for (const call of calls) {
            used.push(call.name);
            const r = await runTool(c, call.name, call.input);
            if (r.proposal) {
              const card = await saveProposal(u, r.proposal);
              send({ t: "action", action: card });
              results.push({ type: "tool_result", tool_use_id: call.id, content: `Confirmation card #${card.id} is now shown to the user (${card.rows.length} row(s)). Nothing is saved until the user presses Confirm.` });
            } else {
              results.push({ type: "tool_result", tool_use_id: call.id, content: r.content || "{}", ...(r.isError ? { is_error: true } : {}) });
            }
          }
          messages.push({ role: "user", content: results });
          if (round === MAX_ROUNDS - 1) send({ t: "error", e: "too_many_steps" });
        }
      } catch (e) {
        if (!req.signal.aborted) {
          error = e instanceof Anthropic.APIError ? `api_${e.status ?? "x"}` : e instanceof Error ? e.message : "error";
          console.error("ai chat", e);
          send({ t: "error", e: e instanceof Anthropic.RateLimitError ? "busy" : e instanceof Anthropic.AuthenticationError ? "config" : "failed" });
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
