# Chronos release readiness

Local Windows CPU work on work/release-readiness. See [audit and test plan](docs/release.md).

## Implemented

- Tk desktop and CLI share simulated integer-tick replay. Desktop opens directly on a six-event synthetic fixture. Includes a pure-Tk simulated P&L chart with click-to-seek, synced seek slider, Play/Pause timed playback (`<space>`), step/jump controls (`Previous`, `Next`, `Final`, `First difference`, `Sample`), and inline error recovery that preserves the active replay when a CSV fails to load. Frames expose maker IDs and sampled event status. The old web build, UI, tests and instructions are retired. Protected npm lockfile remains unused. CI browser steps are conditional on the removed manifest.
- Native price levels cache total lots and index orders by sequence. Python queues use ordered dictionaries. Native smoke covers a middle cancellation, reduction, increased quantity losing priority, multi-maker fill and final removal. Python parity compares all three models.
- Windows multi-config builds put the binding in the import path and default unqualified CTest to Debug. Explicit Release remains supported.
- Packaging exposes `chronos` and `chronos-bench` console scripts in `pyproject.toml` and builds native platform wheels via `setup.py` (`CHRONOS_REQUIRE_NATIVE=1` enforces native compilation; falls back to pure-Python reference wheel when CMake/compiler are absent).

## Measured locally

- Initial fast check lacked Python tools and CMake. Installed pinned dev requirements, `wheel`, and CMake 4.5.1 in the ignored venv. Built with MSVC 19.44 and one job. Release CTest passed 1/1. `./verify --fast` passed including Debug CTest. Python 3.11.9 pytest passed 89 tests including native parity and Tk desktop widget/controller tests.
- Built native wheel `chronos-0.1.0-cp311-cp311-win_amd64.whl` (108,406 bytes) with `CHRONOS_REQUIRE_NATIVE=1` and `--no-build-isolation`. Installed into a fresh venv (`artifacts/clean`), verified `chronos demo --engine native --events 100` (`engine: native`, 100 events) and `chronos-bench --events 200 --repeats 2`, and exercised Tk navigation/playback through a real window programmatically.
- Synthetic native microbenchmark, Windows x64 Release, five fresh books per version, Python perf_counter around calls through pybind11. For Book(10001, 1), submit IDs 1 through 10000 as sells at 101 for 4 lots, then for each ID descending check qty_at(1, 101) equals ID times 4 and cancel it. Baseline milliseconds 2330.10, 2133.56, 2076.05, 2356.20, 2131.28 (median 2133.56). Indexed milliseconds 64.02, 61.69, 58.66, 75.21, 55.16 (median 61.69). Includes binding overhead. No general latency claim.

## Next gate

Verify online Linux CPU parity and multi-platform wheel builds in GitHub Actions. Standalone desktop installer, lawful exchange samples, asynchronous large-log loading, and a native C++ scheduler remain open. Test large logs, memory and accessibility before distribution. No external runs or publishing performed.
