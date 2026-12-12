# Chronos release readiness

Local Windows CPU work on work/release-readiness. See [audit and test plan](docs/release.md).

## Implemented

- Tk desktop and CLI share simulated integer-tick replay. Desktop opens directly on a six-event synthetic fixture. Step, jump to final or first model difference, and import CSV. Frames expose maker IDs and sampled event status. The old web build, UI, tests and instructions are retired. Protected npm lockfile remains unused. CI browser steps are conditional on the removed manifest.
- Native price levels cache total lots and index orders by sequence. Python queues use ordered dictionaries. Native smoke covers a middle cancellation, reduction, increased quantity losing priority, multi-maker fill and final removal. Python parity compares all three models.
- Windows multi-config builds put the binding in the import path and default unqualified CTest to Debug. Explicit Release remains supported.

## Measured locally

- Initial fast check lacked Python tools and CMake. Installed pinned dev requirements and CMake 4.5.1 in the ignored venv. Built with MSVC 19.44 and one job. Release CTest passed 1/1. ./verify --fast passed including Debug CTest (artifacts/verify/20261212T122131Z). Python 3.11.9 pytest passed 85 tests including native parity.
- Fresh venv pip install --no-deps . built the pure Python wheel. Ran a 100-event CLI demo and exercised Tk navigation through a real window programmatically.
- Synthetic native microbenchmark, Windows x64 Release, five fresh books per version, Python perf_counter around calls through pybind11. For Book(10001, 1), submit IDs 1 through 10000 as sells at 101 for 4 lots, then for each ID descending check qty_at(1, 101) equals ID times 4 and cancel it. Baseline milliseconds 2330.10, 2133.56, 2076.05, 2356.20, 2131.28 (median 2133.56). Indexed milliseconds 64.02, 61.69, 58.66, 75.21, 55.16 (median 61.69). Includes binding overhead. No general latency claim.

## Next gate

Verify online Linux CPU parity and distribution packaging. Native wheels, standalone installer, lawful exchange samples and a native scheduler remain open. The desktop shows sampled snapshots and a text comparison, with no time-series plot or timed playback. Loading runs synchronously. Test large logs, memory and accessibility before distribution. No external runs or publishing performed.
