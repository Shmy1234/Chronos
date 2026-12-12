# Chronos release readiness

Local Windows CPU work on work/release-readiness. See [audit and test plan](docs/release.md).

## Implemented
- 2026-12-12: targeted desktop design fixes: clam theme from the project palette, replaced model colors, UI font with monospace tables, empty-state text, minimum size, screenshot at docs/images/desktop.png.

- Tk desktop and CLI share simulated integer-tick replay. Desktop opens directly on a six-event synthetic fixture. Includes a pure-Tk simulated P&L chart with click-to-seek, synced seek slider, Play/Pause timed playback (`<space>`), step/jump controls (`Previous`, `Next`, `Final`, `First difference`, `Sample`), and asynchronous CSV loading with a `Cancel` button and inline error recovery that preserves the active replay when a load is cancelled or fails. Frames expose maker IDs and sampled event status. The old web build, UI, tests and instructions are retired. Protected npm lockfile remains unused.
- Native price levels cache total lots and index orders by sequence. Python queues use ordered dictionaries. Native smoke covers a middle cancellation, reduction, increased quantity losing priority, multi-maker fill and final removal. Python parity compares all three models.
- Windows multi-config builds put the binding in the import path and default unqualified CTest to Debug. Explicit Release remains supported.
- Packaging exposes `chronos` and `chronos-bench` console scripts in `pyproject.toml`, builds native platform wheels via `setup.py` (`CHRONOS_REQUIRE_NATIVE=1`), and builds a portable Windows desktop distribution (`chronos-desktop.exe` + zip) via `scripts/build_portable.py` using PyInstaller.
- Protected workflow update for review: replaced obsolete conditional npm/Playwright browser steps in `.github/workflows/verify.yml` with native wheel, CLI (`chronos`, `chronos-bench`), and desktop test checks while preserving existing verification steps.

## Windows release pass

- Added a Windows Server 2022 job after Linux verification to build and extract the actual ZIP with x64 CPython 3.11.9, then run Release parity, keyboard and CLI tests. Hosted execution remains pending.
- Reproduced a false pass by suppressing auto output. Separate report paths now catch the missing file. Local fast verification passed 95 tests and CTest. Rebuilt ZIP acceptance and all 22 targeted Release tests passed.

## Measured locally

- Windows x64 CPython 3.11.9, one build job. Fast verification including CTest passed. Release pytest passed 95 tests including native parity across three seeds and all models, plus real Tk keyboard events. Space activates a focused button once. Seeking moves only the chart cursor. CI uses Xvfb for Tk.
- The superseded artifacts/portable ZIP failed the new Debug CRT check. A clean Release rebuild with static MSVC runtime passed regular and delayed import checks and binary comparison. The bundled extension imports only python311.dll and KERNEL32.dll. The ZIP includes portable instructions and license texts.
- artifacts/release/chronos-desktop-win-x64.zip (10,438,531 bytes), SHA-256 b12c0b249d08e1e7edd66343d2b76cfb76e11342e8a01db57a8612414b1f5db7. Fresh extraction to a path with spaces, Windows-only PATH and empty PYTHONPATH passed scripts/check_portable.py. GUI smoke, help, missing input, invalid command and generation passed. Complete 2,000-event reports matched after removing engine identification. Auto selected native.
- Native desktop smoke with a generated 100,000-event CSV took 6.73 seconds with 65,490,944 bytes peak working set observed via GetProcessMemoryInfo. A 100,001st event caused exit 1. Desktop limits are 8 MiB, 100,000 events and order IDs up to 1,000,000 to bound allocation. Replay retains events and sampled frames. Cancel discards results without terminating the worker.
- Required-native wheel artifacts/release/chronos-0.1.0-cp311-cp311-win_amd64.whl (109,424 bytes) installed offline in a new venv. Native demo with 100 events and chronos-bench with 200 events and two repeats passed.
- Synthetic native microbenchmark, Windows x64 Release, five fresh books per version, Python perf_counter around calls through pybind11. For Book(10001, 1), submit IDs 1 through 10000 as sells at 101 for 4 lots, then for each ID descending check qty_at(1, 101) equals ID times 4 and cancel it. Baseline milliseconds 2330.10, 2133.56, 2076.05, 2356.20, 2131.28 (median 2133.56). Indexed milliseconds 64.02, 61.69, 58.66, 75.21, 55.16 (median 61.69). Includes binding overhead. No general latency claim.

## Outstanding

Branch guard reported protected workflow and pyproject.toml changes plus three deleted browser suites pending the separate guard migration. See docs/release.md for Tk replacements and retired web coverage. No guard edits. Hosted Linux and multi-platform checks, clean Windows VM without developer tools, screen-reader testing, signing, lawful samples and a native scheduler remain unverified or open. No push or publishing.
