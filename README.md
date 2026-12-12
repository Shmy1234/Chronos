# Chronos

**Replay one market. See how execution assumptions change a strategy's simulated P&L.**

Chronos is a deterministic market replay lab with price-time matching, virtual strategy orders, and three explicit latency and queue models. The showcase runs locally with Python and a React dashboard. C++ matching sources and a pybind11 adapter are included for Linux build verification.

## Try it in 60 seconds

Requires **Node 22.12+** and **Python 3.11+**. The reference demo needs no API keys, paid feed, compiler or Python runtime dependency.

```sh
npm run demo
```

This generates the seeded sample, installs locked frontend dependencies if needed, and opens **http://127.0.0.1:5173**. It uses an existing workspace Python or system Python. Stop with Ctrl+C.

In PowerShell with script execution restricted, use `npm.cmd run demo`. Keep port 5173 free; stop an earlier demo before starting another. Use `npm run demo -- --no-open` when opening the browser manually.

1. Compare simulated P&L across the three model cards (`1`, `2`, `3` hotkeys or click).
2. Press **Play replay** (`Space`), step frames (`Left`/`Right`), jump (`Home`/`End`), or drag the timeline: depth, midpoint, spread, tape and model outcomes follow real generated frames.
3. Jump to **First sampled difference** on the P&L chart to compare fills and positions, even when the P&L lines overlap. Select an execution lens to inspect the queue rule, latency, cash balance and mark price at that frame. Deep links preserve the replay state, and **Export JSON** saves the comparison report.

![Chronos replay console in dark theme: generated model results, timeline, depth and trades](docs/images/replay.png)

<details>
<summary>Light theme and 375 px mobile screenshots</summary>

![Chronos replay console in light theme with Optimistic lens selected](docs/images/replay-light.png)

![Chronos replay console on a 375 px mobile viewport](docs/images/replay-mobile.png)

</details>

## Problem

A backtest that assumes immediate execution and favorable queue position can tell a different story from one that waits behind resting orders. Chronos holds market events and strategy constant, then changes execution assumptions. It makes that sensitivity inspectable without treating hypothetical fills as exchange history.

## What it does

- Limit, market and IOC matching, cancellation, and modification with price-time priority.
- Integer ticks and lots, signed 64-bit price/quantity bounds, bounded IDs and price-level counts.
- Seeded integer order flow with self-exciting arrivals; invalid or stale operations are counted.
- Stable book hashing, deterministic replay, a Python `Strategy` protocol and a passive quoter.
- Three virtual fill models, with latency, arrival sequence and queue-volume assumptions.
- Dark/light dashboard with keyboard and transport replay controls, deep-link URL persistence, midpoint/spread depth ladder, trade tape volume summary, execution lens telemetry, imports, exports and recoverable states. Chart axes adapt to phone widths while keeping their labels readable.

## Architecture

```mermaid
flowchart LR
    G[Seeded integer generator] --> L[CSV event log]
    L --> R[Deterministic Python replay]
    S[Python Strategy protocol] --> R
    R --> B{Matching backend}
    B --> P[Python reference book]
    B --> N[C++ book via pybind11]
    R --> V[Virtual broker per model]
    P --> H[Market state hash]
    N --> H
    V --> J[Comparison JSON and sampled frames]
    H --> J
    J --> D[React + Vite dashboard]
```

Matching has no ambient clock, randomness or I/O. The generator takes a seed; replay owns event time. Native and reference books share the Python scheduler and broker, so differential tests isolate matching behavior. See [architecture](docs/architecture.md) and [backend decision](docs/adr/0002-showcase-backends.md).

## Reproduce the evidence

For the CLI, install the local package (`python -m pip install --no-deps -e .`) or set `PYTHONPATH=src`. The demo launcher handles the path itself.

```sh
python -m chronos generate --seed 7 --events 8000 --output artifacts/events.csv
python -m chronos compare --input artifacts/events.csv --output artifacts/comparison.json
python -m chronos.evaluate
python -m chronos.benchmark
```

Import `artifacts/comparison.json` in the dashboard. `npm run demo -- --seed 23 --events 12000` explores another run. Use `npm run demo -- --generate-only` to regenerate without starting a server.

The bundled demo uses seed 7 and 8,000 **synthetic events**. Every trading result below is **simulated**, in integer ticks and lots. Latencies are **modeled**, not measured.

| Execution model | Latency (us), modeled | Fills, simulated | Position (lots), simulated | P&L (ticks x lots), simulated |
| --- | ---: | ---: | ---: | ---: |
| Optimistic | 0 | 943 | -21 | 248 |
| Realistic | 100 | 187 | -23 | -627 |
| Pessimistic | 500 | 348 | -25 | -1055 |

Produced by `npm run demo -- --generate-only`; source: [demo.json](dashboard/public/demo.json). All models end with market hash `35453dae3e299dd9`. The [eight-seed evaluation](results/evaluation.md) uses 20,000 synthetic events per seed, produced by `python -m chronos.evaluate`; [raw results](results/evaluation.json) include cash, position, mark, fills and hashes.

[Measured timing samples](results/benchmark.json) and their [table](results/benchmark.md) record the Python version, platform and raw runs. Parsing, matching replay without strategy, and parsing plus one strategy replay are measured separately. These local reference timings are not exchange latencies or native performance claims.

## Build and verify

```sh
python -m pip install -r requirements-dev.txt
python -m pip install --no-deps -e .
npm ci
npm run build
./verify --fast
```

With C++20, CMake and the development requirements installed (the devcontainer supplies the toolchain):

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Debug
cmake --build build
ctest --test-dir build --output-on-failure
python -m pytest tests/test_native.py -q -rs
```

The `auto` backend uses the binding when built, otherwise the reference. CLI options `--engine reference` and `--engine native` select explicitly; an unavailable explicit native backend fails with an actionable message. Native compilation/parity was **not verified on this Windows host** because no compiler or CMake is available. Linux CI requires a successful binding import and differential tests.

Browser checks use `npm run test:browser` after `npx playwright install chromium`. They cover replay, keyboard shortcuts, all three execution lenses, live depth and trade tape updates, URL deep-link reload preservation, JSON export/import, validation error recovery, imports during a pending sample load, phone chart readability, desktop/mobile containment and axe WCAG AA checks across dark, light, desktop and 375 px mobile viewports. The installed Chrome is used automatically on this Windows workspace. Stop the demo server before `./verify --full`, which reinstalls frontend dependencies.

On Windows, launch the verification script with Git Bash: `bash ./verify --fast`. The script also runs native checks when `CMakeLists.txt` is present, so the overall result remains red when CMake or CTest is missing even if every available Python and frontend check passes. Current measured checks are recorded in [PROGRESS.md](PROGRESS.md).

## Limitations

- Synthetic single-instrument data only: no exchange sample, live trading or validated exchange semantics.
- No fees, market impact or feed-network calibration. Model names describe assumptions; P&L ordering is not guaranteed.
- The quoter has a soft inventory threshold. Pending orders can fill later and overshoot it; this is not a production risk system.
- Virtual orders do not consume the market book. Hypothetical orders can reuse historical liquidity.
- Reports contain sampled frames. The first difference is limited to recorded samples. The UI requires JavaScript-safe integers, and hashes are hexadecimal strings.
- The map-based native book has no optimized pool, binary parser, native scheduler or performance claim. Its build remains locally unverified.
- Browser dashboard and local CLI. The [desktop feasibility review](.plans/desktop-feasibility.md) covers local file workflows and packaging trade-offs.
- The spec remains draft. No owner-approved acceptance suite, mutation test result or independent review is claimed.

Current checks and handoff restrictions: [PROGRESS.md](PROGRESS.md).
