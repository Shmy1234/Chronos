export interface ModelSummary {
  name: string;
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
}

export interface FrameTrade {
  maker_id: number;
  price: number;
  qty: number;
  side: string;
}

export interface FrameReport {
  event_index: number;
  ts_ns: number;
  action: string;
  order_id: number;
  status: string;
  bids: [number, number][];
  asks: [number, number][];
  trades: FrameTrade[];
  models: ModelSummary[];
}

export interface RunPayload {
  id: string;
  title: string;
  summary: string;
  schema_version: number;
  seed: number | null;
  event_count: number;
  engine: string;
  classification: string;
  first_diff_event: number | null;
  first_diff_ts_ns: number | null;
  opt_pess_spread: number;
  models: ModelSummary[];
  frames: FrameReport[];
}

export interface RunSummary {
  id: string;
  title: string;
  summary: string;
  seed: number | null;
  eventCount: number;
  engine: string;
  classification: string;
  source: string;
  firstDiffEvent: number | null;
  firstDiffTsNs: number | null;
  optPnl: number;
  realPnl: number;
  pessPnl: number;
  optPessSpread: number;
  bookHash: string;
  trades: number;
  rejected: number;
}

export interface Citation {
  runId: string;
  eventIndex: number;
  tsNs: number;
  label: string;
}
