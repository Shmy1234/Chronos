import { useLayoutEffect, useRef } from "react";
import { format, type Frame } from "./data";

export function Depth({
  frame,
  reducedMotion,
}: {
  frame: Frame;
  reducedMotion: boolean;
}) {
  const table = useRef<HTMLTableElement>(null);
  const previous = useRef<Frame | null>(null);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = frame;
    if (!before || before === frame || reducedMotion) return;
    const rows = Array.from(table.current?.tBodies[0]?.rows ?? []);
    const flashes = rows.flatMap((row, index) => {
      const bid = before.bids[index];
      const ask = before.asks[index];
      const nextBid = frame.bids[index];
      const nextAsk = frame.asks[index];
      const values = [bid?.[1], bid?.[0], ask?.[0], ask?.[1]];
      const next = [nextBid?.[1], nextBid?.[0], nextAsk?.[0], nextAsk?.[1]];
      return Array.from(row.cells).flatMap((cell, column) =>
        values[column] === next[column]
          ? []
          : [
              cell.animate(
                [
                  { backgroundColor: "var(--cell-flash)" },
                  { backgroundColor: "transparent" },
                ],
                { duration: 120 },
              ),
            ],
      );
    });
    return () => flashes.forEach((flash) => flash.cancel());
  }, [frame, reducedMotion]);
  const max = Math.max(
    1,
    ...frame.bids.map((level) => level[1]),
    ...frame.asks.map((level) => level[1]),
  );
  const rows = Math.max(frame.bids.length, frame.asks.length);
  const spread =
    frame.bids[0] && frame.asks[0] ? frame.asks[0][0] - frame.bids[0][0] : null;
  const mid =
    frame.bids[0] && frame.asks[0]
      ? Math.floor((frame.bids[0][0] + frame.asks[0][0]) / 2)
      : null;
  const bidTotal = frame.bids.reduce((sum, level) => sum + level[1], 0);
  const askTotal = frame.asks.reduce((sum, level) => sum + level[1], 0);
  return (
    <section
      id="replay-book"
      className="panel depth-panel"
      aria-labelledby="depth-title"
    >
      <div className="panel-heading">
        <h2 id="depth-title">Order book</h2>
        <span className="eyebrow">SIMULATED</span>
      </div>
      <div className="depth-summary">
        <span>
          Spread{" "}
          <strong>
            {spread === null
              ? "No two-sided book"
              : `${format(spread)} ${spread === 1 ? "tick" : "ticks"}`}
          </strong>
        </span>
        <span>
          Mid <strong>{mid === null ? "-" : `${format(mid)} ticks`}</strong>
        </span>
        <span className="depth-totals">
          <span className="buy">{format(bidTotal)}</span>
          {" / "}
          <span className="sell">{format(askTotal)}</span> lots
        </span>
      </div>
      {!rows ? (
        <p className="panel-empty">
          No resting orders at this point in the replay.
        </p>
      ) : (
        <table ref={table} className="depth-table">
          <caption className="sr-only">
            Simulated depth: prices in ticks, quantities in lots
          </caption>
          <thead>
            <tr>
              <th scope="col">Bid lots</th>
              <th scope="col">Bid ticks</th>
              <th scope="col">Ask ticks</th>
              <th scope="col">Ask lots</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }, (_, index) => {
              const bid = frame.bids[index];
              const ask = frame.asks[index];
              return (
                <tr key={index} className={index === 0 ? "top-level" : ""}>
                  <td className="bid-depth">
                    <span
                      className="depth-fill"
                      style={{ width: `${((bid?.[1] ?? 0) / max) * 100}%` }}
                    />
                    <span>{bid ? format(bid[1]) : "-"}</span>
                  </td>
                  <td className="buy">{bid ? format(bid[0]) : "-"}</td>
                  <td className="sell">{ask ? format(ask[0]) : "-"}</td>
                  <td className="ask-depth">
                    <span
                      className="depth-fill"
                      style={{ width: `${((ask?.[1] ?? 0) / max) * 100}%` }}
                    />
                    <span>{ask ? format(ask[1]) : "-"}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="panel-foot">
        Up to 8 price levels per side · quantity in lots
      </div>
    </section>
  );
}

export function Tape({ frame }: { frame: Frame }) {
  const visible = frame.trades.slice(0, 8);
  const volume = visible.reduce((sum, trade) => sum + trade.qty, 0);
  return (
    <section
      id="replay-tape"
      className="panel tape-panel"
      aria-labelledby="tape-title"
    >
      <div className="panel-heading">
        <h2 id="tape-title">Trade tape</h2>
        <span className="eyebrow">SIMULATED</span>
      </div>
      <p className="table-note">
        {visible.length
          ? `Latest ${visible.length} of ${format(frame.trades.length)} matches · ${format(volume)} lots · market book`
          : "Most recent matches · market book only"}
      </p>
      {!visible.length ? (
        <p className="panel-empty">
          No trades yet. Advance the replay to see matches.
        </p>
      ) : (
        <table>
          <caption className="sr-only">Recent simulated trades</caption>
          <thead>
            <tr>
              <th scope="col">Maker side</th>
              <th scope="col">Price / ticks</th>
              <th scope="col">Size / lots</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((trade, index) => (
              <tr key={index}>
                <td>
                  <span
                    className={`side-tag ${trade.side === "buy" ? "buy" : "sell"}`}
                  >
                    {trade.side === "buy" ? "BID" : "ASK"}
                  </span>
                </td>
                <td>{format(trade.price)}</td>
                <td>{format(trade.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
