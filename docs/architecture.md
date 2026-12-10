# Chronos: showcase architecture

Dependencies: `CLI/report -> replay -> book port + virtual broker -> model/types`. The native adapter implements the book port; C++ matching has no Python, file, clock or RNG dependency. The browser reads comparison JSON and never invents market data.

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
- `dashboard/src`: validated reports, replay state, market tables, chart, methodology and responsive theme tokens. Playback reads existing frames rather than rerunning the engine.

## Contracts

CSV: `ts_ns,kind,id,...`. Kinds `A`/`I` take `side,price,qty`; `M` takes `side,qty`; `X` cancels; `U` takes `price,qty`. Side is `B` or `S`. Field counts are exact and timestamps are nonnegative, nondecreasing signed 64-bit integers.

Report schema 1 has classification `simulated`, seed provenance (null for imported logs), actual backend, parameters and summaries. Frames include event index, timestamp, up to eight levels per side, recent market matches and all model summaries. Hashes are hexadecimal strings, retaining all 64 bits in JavaScript. Imported browser files are limited in size and checked for safe integers. Financial accounting uses Python integers.

The browser checks backend and seed metadata, positive depth/trade values, nonnegative counters, ordered frame indices and timestamps, final-event coverage and matching final summaries. It checks cash-plus-mark accounting with exact integer arithmetic before rendering. Market hash disagreements remain visible as integrity failures. Each load or import has a request sequence; only the newest request may update report, error or loading state, so a late sample response cannot replace an imported report.

## Ordering and execution

Pending strategy actions arrive before the next market event at or after their arrival time, against the pre-event book. Equal-time market events retain input order. Strategies observe the post-event book at most once per decision interval. Zero-latency actions apply immediately after that decision. Pending actions beyond the final event remain unfilled.

Virtual market/marketable limit orders walk at most 32 opposing levels without consuming them. Remaining limits rest with arrival sequence and initial quantity ahead. Optimistic ignores the queue. Realistic uses maker arrival sequence, so cancels ahead can help. Pessimistic consumes initial ahead volume; cancels never help. Trades through the price can fill a quote in each model.

Mark is the floored midpoint when both sides exist, else last market trade, else zero. Cash plus marked position is simulated P&L in ticks times lots. The hash covers each side, best first, as little-endian words: side, order count, then ID, price and quantity in queue order. Matching hashes check integrity, not exchange fidelity.

## Limits and failures

Order IDs and per-side level counts are bounded by configuration. Prices, quantities and aggregate level quantities fit signed 64-bit integers. Resting storage scales with order count; logs and reports are held in memory. This is not a constant-memory streaming engine.

Invalid operations are rejected and counted. A replace can remove the old order before a rejected replacement; crossing orders can trade before a resting remainder is rejected. No transaction rollback is claimed. Invalid log structure or time fails the CLI; filesystem failures exit nonzero. Browser loading, empty, unavailable and malformed-import states allow sample recovery.

Reports are local static files. There are no credentials, remote APIs or server persistence. The demo binds Vite to loopback. Runtime configuration remains the documented environment; CLI seed/count/path options describe the workload.

## Verification and remaining work

Unit/property tests cover matching and accounting; CLI integration tests use real files. Native tests compare complete replay results for each model, with CI requiring a built binding. Browser checks cover workflow, viewport containment and axe AA tags, not a complete accessibility audit. Native local compilation, independent verification and mutation testing are outstanding.

ADR 0002 records the current backend choice. Exchange data, binary feeds, a native scheduler, pool allocation and Electron packaging are outside this showcase.
