export type ModelName = "optimistic" | "realistic" | "pessimistic";
export type Summary = {
  name: ModelName;
  latency_ns: number;
  queue_rule: string;
  position: number;
  cash: number;
  mark_price: number;
  pnl: number;
  fills: number;
  book_hash: string;
  rejected: number;
  trades: number;
};
export type Frame = {
  event_index: number;
  ts_ns: number;
  bids: [number, number][];
  asks: [number, number][];
  trades: { price: number; qty: number; side: string }[];
  models: Summary[];
};
export type Report = {
  schema_version: number;
  seed: number | null;
  event_count: number;
  engine: string;
  classification: string;
  models: Summary[];
  frames: Frame[];
};

export const format = (value: number) => value.toLocaleString("en-US");
export const signed = (value: number) =>
  `${value > 0 ? "+" : ""}${format(value)}`;
export const title = (value: string) => value[0].toUpperCase() + value.slice(1);

export function parseReport(value: unknown): Report {
  if (!value || typeof value !== "object")
    throw new Error("This file is not a Chronos report.");
  const candidate = value as Partial<Report>;
  if (
    candidate.schema_version !== 1 ||
    candidate.classification !== "simulated"
  )
    throw new Error(
      "Unsupported report. Generate a schema v1 simulated comparison.",
    );
  if (!Array.isArray(candidate.frames) || !Array.isArray(candidate.models))
    throw new Error("The report is missing replay frames or model results.");
  if (
    !nonnegative(candidate.event_count) ||
    !["reference", "native"].includes(candidate.engine ?? "") ||
    (candidate.seed !== null && !Number.isSafeInteger(candidate.seed))
  )
    throw new Error(
      "Invalid report metadata: check event count, engine and seed.",
    );
  if (!validModels(candidate.models)) throw new Error("Invalid model results.");
  validateFrames(candidate.frames, candidate.event_count!);
  const final = candidate.frames.at(-1);
  if (final && !sameModels(final.models, candidate.models))
    throw new Error(
      "Invalid replay summary: final results do not match the last frame.",
    );
  return candidate as Report;
}

function validateFrames(frames: Frame[], eventCount: number) {
  let previousEvent = 0;
  let previousTime = 0;
  for (const frame of frames) {
    if (
      !validFrame(frame) ||
      frame.event_index <= previousEvent ||
      frame.event_index > eventCount ||
      frame.ts_ns < previousTime
    )
      throw new Error(
        "Invalid replay frame: check chronology, bounds and values.",
      );
    previousEvent = frame.event_index;
    previousTime = frame.ts_ns;
  }
  if (previousEvent !== eventCount)
    throw new Error("Invalid replay: frames must include the final event.");
}

function validModels(models: Summary[]) {
  const names = ["optimistic", "realistic", "pessimistic"];
  const queues = ["ignore", "exact", "volume"];
  return (
    models.length === 3 &&
    models.every(
      (model, index) =>
        validModel(model) &&
        model.name === names[index] &&
        model.queue_rule === queues[index],
    )
  );
}

function validModel(model: Summary): boolean {
  return (
    !!model &&
    typeof model.book_hash === "string" &&
    /^[0-9a-f]{16}$/.test(model.book_hash) &&
    [model.pnl, model.position, model.cash].every(Number.isSafeInteger) &&
    [
      model.mark_price,
      model.fills,
      model.latency_ns,
      model.trades,
      model.rejected,
    ].every(nonnegative) &&
    BigInt(model.pnl) ===
      BigInt(model.cash) + BigInt(model.position) * BigInt(model.mark_price)
  );
}

function validFrame(frame: Frame) {
  return (
    !!frame &&
    nonnegative(frame.ts_ns) &&
    nonnegative(frame.event_index) &&
    Array.isArray(frame.bids) &&
    Array.isArray(frame.asks) &&
    [...frame.bids, ...frame.asks].every(
      (level) =>
        Array.isArray(level) && level.length === 2 && level.every(positive),
    ) &&
    Array.isArray(frame.models) &&
    validModels(frame.models) &&
    Array.isArray(frame.trades) &&
    frame.trades.every(
      (trade) =>
        !!trade &&
        positive(trade.price) &&
        positive(trade.qty) &&
        ["buy", "sell"].includes(trade.side),
    )
  );
}

function nonnegative(value: unknown) {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function positive(value: unknown) {
  return Number.isSafeInteger(value) && (value as number) > 0;
}

function sameModels(left: Summary[], right: Summary[]) {
  return left.every((model, index) =>
    (Object.keys(model) as (keyof Summary)[]).every(
      (key) => model[key] === right[index][key],
    ),
  );
}
