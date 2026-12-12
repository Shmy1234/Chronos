# Chronos: replay architecture

Dependencies: `Desktop or CLI -> report -> replay -> book port + virtual broker -> model/types`. The native adapter implements the book port; C++ matching has no Python, file, clock or RNG dependency. The Tk desktop consumes the same in-memory report as the CLI.

## Components

- `types.py`, `model.py`: integer market values, typed actions, configuration, frames and results.
- `generator.py`: explicit SplitMix64 seed and integer self-exciting arrivals. Candidate live IDs may already have filled; stale cancels/modifies are rejected in replay.
- `reference_book.py`: price-time matching, FIFO queues, totals, capacity checks and FNV-1a hashing.
- `native/`: independent C++20 map-based matching. `native_book.py` adapts pybind11 outputs to the book port. Scheduler and fill logic are shared Python code.
- `reference_replay.py`: event-time scheduling, decision throttling, trade delivery and sampled snapshots.
- `reference_broker.py`: virtual order arrivals, queue rules, fills, cash and position. Strategy orders do not consume market liquidity.
- `strategy.py`: passive quoter with a soft inventory threshold; delayed fills can overshoot it.
- `report.py`: fresh strategies per model, identical events, final summaries and approximately 200 sampled frames.
- `benchmark.py`: wall timing at the measurement boundary, separate parsing and replay samples.
- `desktop.py`: local CSV selection and keyboard navigation through simulated depth, maker matches and model outcomes.

## Contracts

CSV: `ts_ns,kind,id,...`. Kinds `A`/`I` take `side,price,qty`; `M` takes `side,qty`; `X` cancels; `U` takes `price,qty`. Side is `B` or `S`. Field counts are exact and timestamps are nonnegative, nondecreasing signed 64-bit integers.

Report schema 1 has classification `simulated`, seed provenance (null for imported logs), actual backend, parameters and summaries. Frames include event index, timestamp, up to eight levels per side, recent market matches and all model summaries. Each sample identifies the last event, its order ID and status. Trades include maker IDs. Hashes are hexadecimal strings.

## Ordering and execution

Pending strategy actions arrive before the next market event at or after their arrival time, against the pre-event book. Equal-time market events retain input order. Strategies observe the post-event book at most once per decision interval. Zero-latency actions apply immediately after that decision. Pending actions beyond the final event remain unfilled.

Virtual market/marketable limit orders walk at most 32 opposing levels without consuming them. Remaining limits rest with arrival sequence and initial quantity ahead. Optimistic ignores the queue. Realistic uses maker arrival sequence, so cancels ahead can help. Pessimistic consumes initial ahead volume; cancels never help. Trades through the price can fill a quote in each model.

Mark is the floored midpoint when both sides exist, else last market trade, else zero. Cash plus marked position is simulated P&L in ticks times lots. The hash covers each side, best first, as little-endian words: side, order count, then ID, price and quantity in queue order. Matching hashes check integrity, not exchange fidelity.

## Limits and failures

Order IDs and per-side level counts are bounded by configuration. Prices, quantities and aggregate level quantities fit signed 64-bit integers. Resting storage scales with order count; logs and reports are held in memory. This is not a constant-memory streaming engine.

Invalid operations are rejected and counted. A replace can remove the old order before a rejected replacement; crossing orders can trade before a resting remainder is rejected. No transaction rollback is claimed. Invalid log structure or time fails the CLI; filesystem failures exit nonzero. Invalid imports leave the current desktop replay intact.

Native levels cache remaining lots and index FIFO members by sequence. Reductions retain sequence, increases rejoin at the tail. The reference implementation uses ordered dictionaries. Neither implementation scans a price queue to cancel by ID or read aggregate size. State hashing still visits every resting order.
