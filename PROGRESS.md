# Chronos release readiness

Local Windows CPU work on work/release-readiness. See [audit and test plan](docs/release.md).

## Implemented

- Tk desktop and CLI share simulated integer-tick replay. Desktop opens directly on a six-event synthetic fixture. Includes a pure-Tk simulated P&L chart with click-to-seek, synced seek slider, Play/Pause timed playback (`<space>`), step/jump controls (`Previous`, `Next`, `Final`, `First difference`, `Sample`), and asynchronous CSV loading with a `Cancel` button and inline error recovery that preserves the active replay when a load is cancelled or fails. Frames expose maker IDs and sampled event status. The old web build, UI, tests and instructions are retired. Protected npm lockfile remains unused.
- Native price levels cache total lots and index orders by sequence. Python queues use ordered dictionaries. Native smoke covers a middle cancellation, reduction, increased quantity losing priority, multi-maker fill and final removal. Python parity compares all three models.
- Windows multi-config builds put the binding in the import path and default unqualified CTest to Debug. Explicit Release remains supported.
- Packaging exposes `chronos` and `chronos-bench` console scripts in `pyproject.toml`, builds native platform wheels via `setup.py` (`CHRONOS_REQUIRE_NATIVE=1`), and builds a portable Windows desktop distribution (`chronos-desktop.exe` + zip) via `scripts/build_portable.py` using PyInstaller.
- Protected workflow update for review: replaced obsolete conditional npm/Playwright browser steps in `.github/workflows/verify.yml` with native wheel, CLI (`chronos`, `chronos-bench`), and desktop test checks while preserving existing verification steps.

## Measured locally

- Initial fast check lacked Python tools and CMake. Installed pinned dev requirements, `wheel`, `pyinstaller`, and CMake 4.5.1 in the ignored venv. Built with MSVC 19.44 and one job. Release CTest passed 1/1. `./verify --fast` passed including Debug CTest. Python 3.11.9 pytest passed 91 tests including native parity and Tk desktop async/cancel/error-recovery tests.
- Built native wheel `chronos-0.1.0-cp311-cp311-win_amd64.whl` (108,406 bytes) with `CHRONOS_REQUIRE_NATIVE=1` and `--no-build-isolation`. Installed into a fresh venv (`artifacts/clean`), verified `chronos demo --engine native --events 100` (`engine: native`, 100 events) and `chronos-bench --events 200 --repeats 2`.
- Built portable Windows desktop distribution `artifacts/portable/chronos-desktop-win-x64.zip` (10,512,756 bytes). Extracted to a clean folder (`artifacts/portable_smoke_extract`) with `PYTHONPATH=""`, verified clean GUI launch (`CHRONOS_SMOKE_EXIT=1`, exit 0) and bundled native CLI execution (`chronos-desktop.exe demo --engine native --events 100`, exit 0, `engine: native`, 100 events).
- Synthetic native microbenchmark, Windows x64 Release, five fresh books per version, Python perf_counter around calls through pybind11. For Book(10001, 1), submit IDs 1 through 10000 as sells at 101 for 4 lots, then for each ID descending check qty_at(1, 101) equals ID times 4 and cancel it. Baseline milliseconds 2330.10, 2133.56, 2076.05, 2356.20, 2131.28 (median 2133.56). Indexed milliseconds 64.02, 61.69, 58.66, 75.21, 55.16 (median 61.69). Includes binding overhead. No general latency claim.

## Next gate

Verify online Linux CPU parity and multi-platform wheel builds in GitHub Actions (review protected `.github/workflows/verify.yml` change). Signed installer, lawful exchange samples, and a native C++ scheduler remain open. Test memory and accessibility on very large logs before distribution. No external runs or publishing performed.
