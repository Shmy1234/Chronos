# Chronos

The original [native Release benchmark](results/native-replay.md) reconstructed **740 Bequant BTC/USDT snapshots** at a median **340.645 ns per inserted price level** on a shared Windows CPU. Separate simulated two-level market orders took **1,100 ns at p99**. The hourly L2 data shows aggregate depth. It cannot establish individual queue positions or historical fills. The [Windows and Linux reruns](results/native-replay.md#contract-verification-and-repeat-measurements) show how timings varied on the shared host.

The [12 seeded replays](site/data/runs/manifest.json) cover **33,000 simulated events and 11,255 book trades**. Seed 1's 8,000-event replay shows a 2,036 tick-lot gap between optimistic and pessimistic P&L.

The [Python benchmark](results/benchmark.md) measured **30.446 ms** for matching 8,000 synthetic events (median of five warm runs on Windows, excluding parsing and strategy). In the separate [20,000-event evaluation](results/evaluation.md), seed 1 swung from +660 to -3,775 tick-lots, a simulated gap of **4,435 tick-lots**.

Replay simulated integer-tick orders on a local CPU. Python 3.11+ runs the reference engine. The Python desktop needs Tk and a display. On Windows x64, choose the [Tk portable archive](docs/portable/README.md) for playback or the [Tauri archive](desktop/README.md) for a local summary using WebView2. Both include the native engine and work without an account.

```sh
python -m pip install .
chronos desktop
```

Step with Left and Right, toggle playback with Space, drag the seek bar, or click the P&L chart. Event 4 fills the cheaper offer first, then the earlier of two equal-price orders, leaving three lots on order 2. Event 5 cancels the remainder. Event 6 deliberately repeats the cancellation and shows UNKNOWN_ORDER. Use Open CSV for a local log (loads asynchronously with a Cancel button; invalid files preserve the active replay) or Sample to return to the built-in fixture. First difference jumps to the earliest sampled disagreement in simulated fills, position or P&L.

## In short

*Trading execution simulator.* I built Chronos, a trading simulator that compares three order execution models using the same market events. It accounts for network delays and the position of orders in a queue. In a replay of two thousand market events, the same strategy produced a positive simulated result under optimistic assumptions and a negative one under pessimistic assumptions. It demonstrates how execution assumptions can change simulated trading results.

**Walkthrough video:** [watch the two-minute demo](docs/media/walkthrough.mp4). It walks through the real app, the key code and the measured results, with music, sound effects and burned-in captions. An [SRT copy](docs/media/walkthrough.srt) and the [image credits](docs/media/walkthrough-credits.md) are alongside.

## Web demo

The Next.js site in [`site/`](site) serves the same seeded replays in the browser, with a guest demo, a replay library and a citation-backed copilot.

![Homepage, dark theme](site/docs/screenshots/home-desktop-dark.png)
![Dashboard, dark theme](site/docs/screenshots/dashboard-desktop-dark.png)

Light theme and phone views: [home](site/docs/screenshots/home-desktop-light.png), [home on a phone](site/docs/screenshots/home-phone-light.png), [dashboard on a phone](site/docs/screenshots/dashboard-phone-light.png).

### Look and motion

- The homepage hero draws the real seed 7 P&L trace for all three execution models, with pulsing end markers, a soft glow and film grain.
- Dashboard metrics count up from the seeded data when they scroll into view; cards enter staggered and lift on hover.
- Replay charts draw their lines in, pages fade between routes, and the scenario carousel reveals on scroll.
- Every animation is off under `prefers-reduced-motion`, and every number shown comes from the seeded runs.

```sh
cd site
cp .env.example .env.local
npm install
npm run db:migrate && npm run db:seed
npm run dev
```

The dev server listens on http://localhost:3000. Variables are listed in [`site/.env.example`](site/.env.example).

## CLI

```sh
chronos generate --seed 7 --events 1000 --output artifacts/orders.csv
chronos compare --input artifacts/orders.csv --output artifacts/report.json
chronos desktop --input artifacts/orders.csv
chronos demo --engine reference --events 100
chronos-bench --events 1000 --output artifacts/timing.json
```

The [CSV contract and execution rules](docs/architecture.md) describe event ordering, queue assumptions and sampled frames. The three virtual strategies never consume book liquidity. All outcomes are simulated. CLI and startup loads are synchronous. Open CSV uses a worker. Replay keeps events and sampled frames in memory.

## Native development

Use a virtual environment, a C++20 compiler and CMake. An editable install exposes the compiled module under src. Set CHRONOS_REQUIRE_NATIVE=1 to fail a wheel build if the native extension cannot be built. Widget tests require Tk and a display. Use xvfb-run -a python -m pytest on headless Linux.

```sh
python -m pip install -r requirements-dev.txt -e .
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --parallel 1
ctest --test-dir build -C Release --output-on-failure
python -m pytest -q
python -m chronos demo --engine native
```

See [source review and test plan](docs/release.md) and [verification status](PROGRESS.md).


## Windows portable builds

Use Windows x64 CPython 3.11.9, Visual Studio 2022 C++ tools, CMake, the dev requirements and PyInstaller (tested with 6.22.3, including pefile). Run the commands sequentially because CMake configurations share the source binding path.

~~~powershell
python scripts/build_portable.py
python scripts/check_portable.py
~~~

For the second archive, continue with the [Tauri build and comparison check](desktop/README.md#build-both-archives). Keep the two archives in separate folders because both launchers use the same filename.

The builder recompiles Release with the static MSVC runtime, checks PE imports and compares the packaged extension byte for byte. The fresh extraction test exercises the GUI, native selection, parity and error paths. See [portable instructions](docs/portable/README.md) for the ZIP under artifacts/release and desktop limits.
