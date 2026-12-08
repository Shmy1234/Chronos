# Chronos

A deterministic, high-performance market simulation engine: a matching and replay engine that makes the uncertainty of execution assumptions explicit.

## Problem

Ordinary backtesting engines often assume unrealistic fills, instant execution or favorable market conditions, and those assumptions can lead to misleading conclusions about trading strategies.

## Target Audience

Trading-infrastructure engineers, market-microstructure researchers and financial-engineering students.

## Proposed Solution

A deterministic market-replay and matching engine with configurable latency and queue-position models. It reports how sensitive the results are to execution assumptions, keeping factual historical reconstruction separate from hypothetical execution.

## Core Technical Contribution

A C/C++ price-time-priority matching engine using fixed-point arithmetic. It has a binary feed parser, a deterministic discrete-event scheduler with bounded memory, state hashing for replay determinism, and Python bindings.

## Planned Technology

- **Required core:** C, C++, CMake, Python (bindings and analysis), synthetic event streams and lawfully accessible samples, sanitizers, GitHub Actions.
- **Optional extensions:** io_uring on compatible Linux runners, larger replays, an Electron terminal.

No paid historical feeds or live trading are involved. Parsing, matching and end-to-end latency will be reported separately, and no real-world profitability will be claimed from simulation.

## Research Direction

Deterministic market replay with uncertainty-aware execution sensitivity. Planned baselines are HftBacktest, ABIDES, a reference Python order book and comparable replay engines.

## Development Status

**Planning.** No implementation exists yet.

## Roadmap

1. Order book and matching engine with randomized invariant tests.
2. Deterministic event scheduler and replay with state hashing.
3. Binary feed parsing.
4. Latency and queue-position models with sensitivity analysis.
5. Python bindings, benchmarks and report.

## Portfolio

[sahilregonda.com/chronos](https://sahilregonda.com/chronos) (planned; this page does not exist yet).
