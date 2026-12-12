# Chronos | Same Market. Different Execution. Different P&L.

A backtest can change sign when queue position and latency assumptions change, even when the market and strategy stay identical.
Chronos makes that sensitivity inspectable through deterministic price-time matching, a Python reference/C++20 backend boundary, and three explicit execution lenses.

**Python 3.11+ / C++20 + pybind11 / React + TypeScript + Vite / synthetic replay lab**
**Sahil Regonda ([Shmy1234](https://github.com/Shmy1234))** ? [Architecture](docs/architecture.md) ? [Backend decision](docs/adr/0002-showcase-backends.md) ? [Walkthrough](docs/video-notes.md)

![Chronos replay console in dark theme: generated model results, timeline, depth and trades](docs/images/replay.png)

## Headline Performance & Verification Metrics

Seed 7, 8,000 synthetic events, identical strategy. Trading outcomes are **simulated**; execution latencies are **modeled**, not measured. Reproduce with `npm run demo -- --generate-only`; source: [demo.json](dashboard/public/demo.json).

| Execution model | Latency (us), modeled | Fills, simulated | Position (lots), simulated | P&L (ticks x lots), simulated |
| --------------- | --------------------: | ---------------: | -------------------------: | ----------------------------: |
| Optimistic      |                     0 |              943 |                        -21 |                           248 |
| Realistic       |                   100 |              187 |                        -23 |                          -627 |
| Pessimistic     |                   500 |              348 |                        -25 |                         -1055 |

| Determinism and verification              | Result                                                                               | Provenance / reproduction                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Final market hash, all three lenses       | `35453dae3e299dd9`                                                                   | Deterministic replay check; `npm run demo -- --generate-only` |
| First sampled difference                  | Event 40, 1.504 ms; Optimistic 1 fill / -2 lots; others flat; all P&L 0              | Simulated; [walkthrough](docs/video-notes.md)                 |
| Optimistic minus Pessimistic, all 8 seeds | Positive; 3,162 to 6,091 ticks x lots                                                | Simulated; 20,000 events/seed; `python -m chronos.evaluate`   |
| Python checks                             | 80 passed, 1 skipped                                                                 | Measured local verification; `python -m pytest -q`            |
| Dashboard unit checks                     | 15 passed                                                                            | Measured local verification; `npm test`                       |
| Browser checks                            | 21 passed                                                                            | Recorded verification; `npm run test:browser`                 |
| Accessibility and layout                  | 0 WCAG AA violations at 1440/375px in both themes; no overflow at 320px or 200% zoom | Recorded Playwright + axe run in [PROGRESS.md](PROGRESS.md)   |

**Measured reference timings**, Python 3.11.9, Windows-10-10.0.26300-SP0, 8,000 synthetic events, median of 5 samples after warmup. These are local Python timings, not exchange latency or native performance. Reproduce the experiment with `python -m chronos.benchmark`; [raw runs and environment](results/benchmark.json).

| Stage                 | Median (ns), measured | Boundary                                                 |
| --------------------- | --------------------: | -------------------------------------------------------- |
| Parsing               |            21,939,000 | CSV parsing                                              |
| Matching replay       |            30,446,000 | Excludes parsing and strategy                            |
| End to end, one model |           101,443,600 | Parsing + optimistic strategy replay; excludes rendering |

<details>
<summary>Eight-seed simulated P&L: complete evaluation</summary>

Units: ticks x lots; 20,000 synthetic events per seed. Source: [evaluation.md](results/evaluation.md), [raw results](results/evaluation.json). Reproduce: `python -m chronos.evaluate`.

| Seed | Optimistic | Realistic | Pessimistic | Opt - pess |
| ---- | ---------: | --------: | ----------: | ---------: |
| 1    |        660 |     -2703 |       -3775 |       4435 |
| 2    |       1567 |      -445 |       -1938 |       3505 |
| 3    |       1838 |     -1339 |       -1655 |       3493 |
| 4    |       1234 |     -1317 |       -1928 |       3162 |
| 5    |       1477 |     -1287 |       -2207 |       3684 |
| 6    |        621 |     -1320 |       -2737 |       3358 |
| 7    |       2419 |     -3085 |       -3672 |       6091 |
| 8    |        262 |     -1318 |       -2903 |       3165 |

</details>

## Key Engineering Highlights & Tradeoffs

- **Deterministic matching boundary.** Limit, market and IOC orders, cancellation and modification use price-time priority and integer ticks/lots. Matching has no ambient clock, randomness or I/O; replay owns time and the generator owns its seed.
- **Reference/native parity by construction of the test boundary.** Python and C++20 books share the Python scheduler and virtual broker. Differential tests isolate matching behavior; Linux CI requires the binding import and parity suite. Native compilation remains unverified on this Windows host.
- **Execution assumptions are first-class data.** Optimistic, Realistic and Pessimistic models vary latency, arrival sequence and queue-volume rules. Virtual orders preserve the market book, allowing identical event histories across models, but can reuse historical liquidity.
- **Traceable replay.** Stable hashes establish market equivalence; synchronized depth, tape, P&L, cash, mark and position expose differences that overlapping P&L lines conceal. Deep links and JSON import/export preserve the experiment.
- **Bounded arithmetic.** Signed 64-bit price/quantity limits and bounded identifiers/price-level counts make invalid input explicit; the UI separately enforces JavaScript-safe integers.

## System Architecture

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

| Real module                                                                                                                                            | Responsibility                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| [generator.py](src/chronos/generator.py), [log_io.py](src/chronos/log_io.py)                                                                           | Seeded self-exciting integer order flow; event log parsing |
| [reference_book.py](src/chronos/reference_book.py), [native](native)                                                                                   | Reference matching and C++20 book/bindings                 |
| [reference_replay.py](src/chronos/reference_replay.py), [reference_broker.py](src/chronos/reference_broker.py), [strategy.py](src/chronos/strategy.py) | Shared scheduling, virtual fill models and passive quoter  |
| [report.py](src/chronos/report.py), [dashboard/src](dashboard/src)                                                                                     | Comparison artifacts, sampled frames and replay console    |

## 60-Second Interactive Demo

Requires **Node 22.12+** and **Python 3.11+**. The reference demo needs no API keys, paid feed, compiler or Python runtime dependency.

```sh
npm run demo
```

This generates the seeded sample, installs locked frontend dependencies if needed, and opens **http://127.0.0.1:5173**. It uses an existing workspace Python or system Python. Stop with Ctrl+C.

In PowerShell with script execution restricted, use `npm.cmd run demo`. Keep port 5173 free; stop an earlier demo before starting another. Use `npm run demo -- --no-open` when opening the browser manually.

1. Compare simulated P&L across the three model cards (`1`, `2`, `3` hotkeys or click).
2. Press **Play replay** (`Space`), step frames (`Left`/`Right`), jump (`Home`/`End`), or drag the timeline: depth, midpoint, spread, tape and model outcomes follow real generated frames.
3. Jump to **First sampled difference** on the P&L chart to compare fills and positions, even when the P&L lines overlap. Select an execution lens to inspect the queue rule, latency, cash balance and mark price at that frame. Deep links preserve the replay state, and **Export JSON** saves the comparison report.

<details>
<summary>Light theme and 375 px mobile screenshots</summary>

![Chronos replay console in light theme with Optimistic lens selected](docs/images/replay-light.png)

![Chronos replay console on a 375 px mobile viewport](docs/images/replay-mobile.png)

</details>

## Verification & Reproducibility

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
| --------------- | --------------------: | ---------------: | -------------------------: | ----------------------------: |
| Optimistic      |                     0 |              943 |                        -21 |                           248 |
| Realistic       |                   100 |              187 |                        -23 |                          -627 |
| Pessimistic     |                   500 |              348 |                        -25 |                         -1055 |

Produced by `npm run demo -- --generate-only`; source: [demo.json](dashboard/public/demo.json). All models end with market hash `35453dae3e299dd9`. The [eight-seed evaluation](results/evaluation.md) uses 20,000 synthetic events per seed, produced by `python -m chronos.evaluate`; [raw results](results/evaluation.json) include cash, position, mark, fills and hashes.

[Measured timing samples](results/benchmark.json) and their [table](results/benchmark.md) record the Python version, platform and raw runs. Parsing, matching replay without strategy, and parsing plus one strategy replay are measured separately. These local reference timings are not exchange latencies or native performance claims.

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

README metric tables are checked against the committed reports during review; no dedicated README-string parity test is present. Run the documentation guards explicitly:

```sh
python scripts/guard.py docs
python scripts/guard.py hygiene
npm run format:check
```

The configured Prettier check covers frontend/configuration/scripts, not Markdown. The counts above distinguish local Python/Node checks from the recorded browser run; no native pass is claimed.

## Scope & Limitations

- Synthetic single-instrument data only: no exchange sample, live trading or validated exchange semantics.
- No fees, market impact or feed-network calibration. Model names describe assumptions; P&L ordering is not guaranteed.
- The quoter has a soft inventory threshold. Pending orders can fill later and overshoot it; this is not a production risk system.
- Virtual orders do not consume the market book. Hypothetical orders can reuse historical liquidity.
- Reports contain sampled frames. The first difference is limited to recorded samples. The UI requires JavaScript-safe integers, and hashes are hexadecimal strings.
- The map-based native book has no optimized pool, binary parser, native scheduler or performance claim. Its build remains locally unverified.
- Browser dashboard and local CLI. The [desktop feasibility review](.plans/desktop-feasibility.md) covers local file workflows and packaging trade-offs.
- The spec remains draft. No owner-approved acceptance suite, mutation test result or independent review is claimed.

Current checks and handoff restrictions: [PROGRESS.md](PROGRESS.md).
