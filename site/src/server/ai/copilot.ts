import OpenAI from "openai";
import type { Citation, FrameReport, RunPayload } from "@/server/runs/types";

export interface CopilotAnswer {
  answer: string;
  citations: Citation[];
  mode: "openai" | "stub";
  model: string;
}

export function extractTargetTime(question: string, run: RunPayload): FrameReport {
  const frames = run.frames;
  const fallback = frames[Math.floor(frames.length / 2)] ?? frames[0];

  const eventMatch = question.match(/event\s*#?(\d+)/i);
  if (eventMatch) {
    const targetIdx = Number.parseInt(eventMatch[1], 10);
    return frames.reduce((best, item) =>
      Math.abs(item.event_index - targetIdx) < Math.abs(best.event_index - targetIdx) ? item : best
    );
  }

  const tsMatch = question.match(/(\d+(?:_\d+)*)\s*(ns|us|ms)/i);
  if (tsMatch) {
    const raw = Number.parseInt(tsMatch[1].replaceAll("_", ""), 10);
    const unit = tsMatch[2].toLowerCase();
    const mult = unit === "ms" ? 1_000_000 : unit === "us" ? 1_000 : 1;
    const targetTs = raw * mult;
    return frames.reduce((best, item) =>
      Math.abs(item.ts_ns - targetTs) < Math.abs(best.ts_ns - targetTs) ? item : best
    );
  }

  if (/first\s+(diff|divergence|disagreement)/i.test(question) && run.first_diff_event !== null) {
    const found = frames.find((f) => f.event_index === run.first_diff_event);
    if (found) {
      return found;
    }
  }

  return fallback;
}

export function buildCitations(run: RunPayload, focusFrame: FrameReport): Citation[] {
  const list: Citation[] = [
    {
      runId: run.id,
      eventIndex: focusFrame.event_index,
      tsNs: focusFrame.ts_ns,
      label: `Event ${focusFrame.event_index} (${focusFrame.ts_ns.toLocaleString("en-US")} ns)`,
    },
  ];
  if (
    run.first_diff_event !== null &&
    run.first_diff_ts_ns !== null &&
    run.first_diff_event !== focusFrame.event_index
  ) {
    list.push({
      runId: run.id,
      eventIndex: run.first_diff_event,
      tsNs: run.first_diff_ts_ns,
      label: `First divergence: event ${run.first_diff_event} (${run.first_diff_ts_ns.toLocaleString("en-US")} ns)`,
    });
  }
  const lastFrame = run.frames[run.frames.length - 1];
  if (lastFrame && lastFrame.event_index !== focusFrame.event_index) {
    list.push({
      runId: run.id,
      eventIndex: lastFrame.event_index,
      tsNs: lastFrame.ts_ns,
      label: `Final frame: event ${lastFrame.event_index} (${lastFrame.ts_ns.toLocaleString("en-US")} ns)`,
    });
  }
  return list;
}

export function formatStubAnswer(question: string, run: RunPayload, frame: FrameReport): string {
  const bestBid = frame.bids[0] ? `${frame.bids[0][0]} (${frame.bids[0][1]} lots)` : "empty";
  const bestAsk = frame.asks[0] ? `${frame.asks[0][0]} (${frame.asks[0][1]} lots)` : "empty";
  const opt = frame.models[0];
  const real = frame.models[1];
  const pess = frame.models[2];
  const spread =
    frame.bids[0] && frame.asks[0] ? `${frame.asks[0][0] - frame.bids[0][0]} ticks` : "unquoted";

  const lines = [
    `In ${run.title} (${run.event_count.toLocaleString("en-US")} simulated events, seed ${run.seed ?? "custom"}), the closest sampled frame to your question ("${question.trim()}") is event ${frame.event_index} at ${frame.ts_ns.toLocaleString("en-US")} ns.`,
    `Order book state: ${frame.action} on order #${frame.order_id} returned ${frame.status}. Top of book stood at bid ${bestBid} vs ask ${bestAsk} (spread ${spread}), with ${frame.trades.length} trade(s) printed on this frame.`,
    `Fill-model comparison at ${frame.ts_ns.toLocaleString("en-US")} ns: optimistic P&L ${opt.pnl} (${opt.fills} fills, pos ${opt.position}), realistic P&L ${real.pnl} (${real.fills} fills, pos ${real.position}), pessimistic P&L ${pess.pnl} (${pess.fills} fills, pos ${pess.position}).`,
  ];

  if (run.first_diff_event !== null && run.first_diff_ts_ns !== null) {
    lines.push(
      `The earliest divergence across the three latency models occurred at event ${run.first_diff_event} (${run.first_diff_ts_ns.toLocaleString("en-US")} ns). By the end of the replay, the optimistic-minus-pessimistic P&L gap reached ${run.opt_pess_spread} ticks x lots (deterministic book hash ${run.models[0]?.book_hash}).`
    );
  }

  lines.push(
    "Note: OPENAI_API_KEY is not configured in this environment, so this answer was generated locally from the recorded replay frames. All outcomes are simulated."
  );

  return lines.join("\n\n");
}

export async function askChronosCopilot(
  question: string,
  run: RunPayload
): Promise<CopilotAnswer> {
  const focusFrame = extractTargetTime(question, run);
  const citations = buildCitations(run, focusFrame);
  const apiKey = process.env.OPENAI_API_KEY;
  const modelName = process.env.OPENAI_MODEL || "gpt-4o-mini";

  if (!apiKey) {
    return {
      answer: formatStubAnswer(question, run, focusFrame),
      citations,
      mode: "stub",
      model: "local-frame-stub",
    };
  }

  const client = new OpenAI({ apiKey });
  const context = {
    runId: run.id,
    title: run.title,
    seed: run.seed,
    eventCount: run.event_count,
    classification: run.classification,
    firstDiffEvent: run.first_diff_event,
    firstDiffTsNs: run.first_diff_ts_ns,
    finalModels: run.models,
    focusFrame,
  };

  const completion = await client.chat.completions.create({
    model: modelName,
    temperature: 0.2,
    max_tokens: 400,
    messages: [
      {
        role: "system",
        content:
          "You are the Chronos replay analyst. Answer strictly from the provided simulated order-book replay JSON. Cite exact event_index and ts_ns timestamps. Never invent numbers. State that outcomes are simulated.",
      },
      {
        role: "user",
        content: `Question: ${question}\n\nReplay context:\n${JSON.stringify(context)}`,
      },
    ],
  });

  const text = completion.choices[0]?.message?.content?.trim();
  return {
    answer: text || formatStubAnswer(question, run, focusFrame),
    citations,
    mode: "openai",
    model: modelName,
  };
}
