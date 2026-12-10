import { format, type Frame } from "./data";

export function Depth({ frame }: { frame: Frame }) {
  const max = Math.max(
    1,
    ...frame.bids.map((level) => level[1]),
    ...frame.asks.map((level) => level[1]),
  );
  const rows = Math.max(frame.bids.length, frame.asks.length);
  const spread =
    frame.bids[0] && frame.asks[0] ? frame.asks[0][0] - frame.bids[0][0] : null;
  return (
    <section className="panel depth-panel" aria-labelledby="depth-title">
      <div className="panel-heading">
        <h2 id="depth-title">Order book</h2>
        <span className="eyebrow">SIMULATED</span>
      </div>
      <div className="depth-summary">
        <span>Spread</span>
        <strong>
          {spread === null ? "No two-sided book" : `${format(spread)} ticks`}
        </strong>
        <span>Price-time priority</span>
      </div>
      {!rows ? (
        <p className="panel-empty">
          No resting orders at this point in the replay.
        </p>
      ) : (
        <table className="depth-table">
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
                <tr key={index}>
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
  return (
    <section className="panel tape-panel" aria-labelledby="tape-title">
      <div className="panel-heading">
        <h2 id="tape-title">Trade tape</h2>
        <span className="eyebrow">SIMULATED</span>
      </div>
      <p className="table-note">Most recent matches · market book only</p>
      {!frame.trades.length ? (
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
            {frame.trades.slice(0, 8).map((trade, index) => (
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
