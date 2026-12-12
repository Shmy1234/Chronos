# Chronos

Replay simulated integer-tick orders on a local CPU. Python 3.11+ runs the reference engine. The desktop also needs Tk and a display.

```sh
python -m pip install .
chronos desktop
```

Step with Left and Right, toggle playback with Space, drag the seek bar, or click the P&L chart. Event 4 fills the cheaper offer first, then the earlier of two equal-price orders, leaving three lots on order 2. Event 5 cancels the remainder. Event 6 deliberately repeats the cancellation and shows UNKNOWN_ORDER. Use Open CSV for a local log (loads asynchronously with a Cancel button; invalid files preserve the active replay) or Sample to return to the built-in fixture. First difference jumps to the earliest sampled disagreement in simulated fills, position or P&L.

## CLI

```sh
chronos generate --seed 7 --events 1000 --output artifacts/orders.csv
chronos compare --input artifacts/orders.csv --output artifacts/report.json
chronos desktop --input artifacts/orders.csv
chronos demo --engine reference --events 100
chronos-bench --events 1000 --output artifacts/timing.json
```

The [CSV contract and execution rules](docs/architecture.md) describe event ordering, queue assumptions and sampled frames. The three virtual strategies never consume book liquidity. All outcomes are simulated. Large files load synchronously in memory.

## Native development

Use a virtual environment, a C++20 compiler and CMake. An editable install exposes the compiled module under src. The regular wheel contains the reference path only.

```sh
python -m pip install -r requirements-dev.txt -e .
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release --parallel 1
ctest --test-dir build -C Release --output-on-failure
python -m pytest -q
python -m chronos demo --engine native
```

See [source review and test plan](docs/release.md) and [verification status](PROGRESS.md).
