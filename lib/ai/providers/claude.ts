// Gaaffii AI: dhiyeessaa Claude (ANTHROPIC_API_KEY). Koodiin kun duraan app/api/ai/chat/route.ts keessa ture.
import Anthropic from "@anthropic-ai/sdk";
import { TOOLS } from "@/lib/ai/tools";
import type { AiProvider, RunOpts, RunResult } from "./types";

/** Moodela Claude (jijjiiruuf: AI_MODEL) */
export const CLAUDE_MODEL = process.env.AI_MODEL?.trim() || "claude-opus-5-5";
/** Gadi fageenya yaadaa: low | medium | high | xhigh | max (AI_EFFORT) */
const AI_EFFORT = (["low", "medium", "high", "xhigh", "max"].includes(process.env.AI_EFFORT ?? "") ? process.env.AI_EFFORT : "medium") as "low" | "medium" | "high" | "xhigh" | "max";

async function run(o: RunOpts): Promise<RunResult> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = o.history.map((m) => ({ role: m.role, content: m.text }));
  let inputTokens = 0, outputTokens = 0, wrote = false, lastNl = true;
  const text = (d: string) => { wrote = true; lastNl = d.endsWith("\n\n"); o.onText(d); };
  for (let round = 0; round < o.maxRounds; round++) {
    const s = client.beta.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: AI_EFFORT },
      system: [{ type: "text", text: o.system, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages,
    }, { signal: o.signal });
    for await (const ev of s) {
      if (ev.type === "content_block_start" && ev.content_block.type === "text" && wrote && !lastNl) text("\n\n");
      else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") text(ev.delta.text);
      else if (ev.type === "content_block_start" && ev.content_block.type === "tool_use") o.onToolStart(ev.content_block.name);
    }
    const msg = await s.finalMessage();
    inputTokens += msg.usage.input_tokens + (msg.usage.cache_read_input_tokens ?? 0) + (msg.usage.cache_creation_input_tokens ?? 0);
    outputTokens += msg.usage.output_tokens;
    if (msg.stop_reason === "refusal") return { inputTokens, outputTokens, error: { log: "refusal", ui: "refusal" } };
    const calls = msg.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (msg.stop_reason === "max_tokens" && calls.length) return { inputTokens, outputTokens, error: { log: "max_tokens", ui: "too_long" } };
    if (msg.stop_reason !== "tool_use" || !calls.length) return { inputTokens, outputTokens };
    messages.push({ role: "assistant", content: msg.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const call of calls) {
      const r = await o.callTool(call.name, call.input);
      results.push({ type: "tool_result", tool_use_id: call.id, content: r.content || "{}", ...(r.isError ? { is_error: true } : {}) });
    }
    messages.push({ role: "user", content: results });
  }
  return { inputTokens, outputTokens, error: { log: "too_many_steps", ui: "too_many_steps" } };
}

export const claude: AiProvider = {
  name: "claude",
  model: CLAUDE_MODEL,
  run,
  classify(e) {
    const log = e instanceof Anthropic.APIError ? `claude_${e.status ?? "x"}` : e instanceof Error ? e.message : "error";
    const ui = e instanceof Anthropic.RateLimitError ? "busy" : e instanceof Anthropic.AuthenticationError ? "config" : "failed";
    return { log, ui };
  },
};
