Status: draft, pending owner approval

# Chronos v0.1 base: spec

## Problem
A researcher who backtests a strategy against market data usually assumes fills happen instantly and at the front of the queue. The resulting P&L looks better than any realistic execution would give, and the user cannot see how much of it depends on that assumption.

## Users and workflow
Trading-infrastructure engineers, students and market researchers.
1. Generate a seeded synthetic event log (or load a log file).
2. Replay it through a deterministic price-time-priority matching engine and read the final book state hash.
3. Run a Python strategy against the replay.
4. Compare the strategy P&L under an optimistic, a realistic and a pessimistic fill model, with every number labelled as simulated.

## Scope
Required core (this base): order book with limit, market, IOC, cancel and modify; fixed-point integer prices; deterministic replay with a state hash; three fill models (latency and queue position); a Python strategy API; a seeded generator; a comparison report; a native build and a reference implementation that must agree.
First release: Python bindings over the native engine as the default path, benchmarks reporting parsing, matching and end-to-end latency separately, one lawfully accessible exchange sample, local desktop terminal and CLI.
Later: io_uring, larger replays, multi-exchange and feed-network simulation.

## Non-goals
Live trading, paid feeds, claims of real profitability, treating counterfactual fills as historical fact, market impact of strategy orders.

## Functional requirements
- FR1 Prices and quantities are 64-bit integers; one price tick is a fixed decimal unit set by the user. No floating point in matching or replay.
- FR2 Resting orders fill in price priority, then arrival order within a price.
- FR3 Limit orders that cross the book match first and rest the remainder; IOC orders match and drop the remainder; market orders match at any price.
- FR4 A modify that keeps the price and does not increase the size keeps queue priority; any other modify loses it.
- FR5 Cancel and modify of an unknown order, duplicate ids, non-positive price or size, ids at or above the configured capacity, and a full price-level table are rejected and counted; replay continues.
- FR6 Replaying the same log with the same configuration yields a bit-identical book state hash on every platform.
- FR7 A strategy receives the top of book at most once per decision interval and answers with limit, market or cancel-all actions.
- FR8 Strategy orders are virtual: they do not change the market book. A strategy order takes effect after the model latency.
- FR9 Optimistic model: no latency, a resting order fills on any trade at its price or better. Realistic model: latency, a resting order fills only when the trade hits an order that arrived after it, or trades through its price. Pessimistic model: higher latency, a resting order fills only after the trade volume at its price exceeds the quantity that was ahead of it on arrival (cancels ahead never help), or trades through its price.
- FR10 The comparison reports position, cash, final mark, P&L and fills for each model on the same log.
- FR11 The generator is seeded, uses integer arithmetic only, and produces self-exciting arrival times, cancels and modifies.
- FR12 The native engine and the Python reference engine produce identical results on the same log and model.

## Nonfunctional requirements
CPU only, 2 vCPU, 4 GB RAM, 10 GB disk. Memory is bounded by the configured order capacity and level capacity. No dependency beyond the standard library at runtime; pybind11 and GoogleTest at build time.

## Success criteria (acceptance tests pending owner approval; names reserved)
- test_price_time_priority (FR2, FR3)
- test_modify_priority (FR4)
- test_replay_hash_is_reproducible (FR6, FR11)
- test_native_matches_reference (FR12)
- test_fill_models_order_pnl (FR9, FR10)
- test_strategy_orders_do_not_move_market (FR8)

## Research hypothesis and evaluation protocol
Hypothesis: for a passive quoting strategy the P&L spread between the optimistic and pessimistic models is large relative to the P&L under the realistic model. Baseline: the same strategy under the optimistic model. Metric: P&L in ticks times lots, labelled simulated. Protocol: seeds 1 to 8, 20000 events each, report per-seed values and the spread. No result is claimed in this base.

## Testing decisions
Seams: the book API, the replay with fill models, and the CLI. Good tests assert observable fills, trades and hashes, never internals. Property tests cover book invariants; golden tests pin the hash of a committed small log; the native build is checked against the reference by hash and result equality.

## Open questions
- Which lawful market sample and its matching semantics (exchange-specific modify rules)?
- Latency values of the realistic and pessimistic models (placeholders: 100 microseconds and 500 microseconds, assumed, not measured).
- Binary feed format and parser (not in this base).
