# PROGRESS

## Current state
V2 polish pass is complete and committed on `agent/v2-polish` in 16 small atomic commits on top of `origin/main` (`a9b6d0d`), ready for push and Linux CI verification.

## Works and measured checks
- React/TypeScript replay lab (`dashboard/src/`):
  - URL query state (`urlState.ts`) persists `model`, `event`, `view`, `theme` (`dark`/`light`), and `speed` (`0.5`/`1`/`2`/`4`) across deep-link loads and reloads with safe fallback defaults and frame clamping.
  - Keyboard shortcuts (`shortcuts.ts`) support `Space` play/pause, `ArrowLeft`/`ArrowRight` step, `Home`/`End` jump, and `1`/`2`/`3` execution model hotkeys while ignoring form inputs and modified keys; transport bar adds Previous frame and Jump to end controls.
  - Model cards, interactive chart legend, and Execution lens display color-coded model indicators, latency, queue rule, simulated fills, position, cash balance, and mark price.
  - Order book displays spread, integer midpoint, bid/ask depth totals, and top-of-book emphasis; trade tape displays visible match count and lot volume.
  - Dark/light theme elevation, focus visibility, and responsive layouts verified across 1440 px, 1280 px, 390 px, 375 px, and 320 px viewports with zero horizontal overflow.
- Refreshed real rendered screenshots captured via Playwright into `docs/images/replay.png` (1440 px dark), `docs/images/replay-light.png` (1440 px light), and `docs/images/replay-mobile.png` (375 px dark), visually inspected, and linked in `README.md`.
- `README.md` verified against `dashboard/public/demo.json`, `results/evaluation.json`, and `results/benchmark.json` (zero `[screenshot: ...]` placeholders; all numbers labeled simulated, modeled, or measured).
- Python unit and edge-case tests (`tests/`): expanded to 80 passed, 1 optional native skip (`tests/test_native.py`), covering sell-side price-time priority, order ID bounds/reuse, signed 64-bit `modify`/market/capacity bounds, latency arrival boundaries, progressive volume queue drain, trade-through fills, virtual market/`CANCEL_ALL` hash preservation, `PassiveQuoter` position limits, per-frame accounting invariants, CLI argument/engine validation, and CSV log edge cases.
- Frontend Node tests (`tests-ui/`): expanded to 15 passed (report boundary edge cases, formatters, URL state roundtrips, keyboard shortcut mapping, and bundled sample conservation).
- Playwright browser tests (`tests-browser/replay.spec.ts`): expanded to 14 passed using local Chrome, covering keyboard shortcuts, all three execution lenses, live depth/tape updates, deep-link reload preservation, import validation edge cases, deterministic loading-state gating, mobile containment, phone chart readability, and axe WCAG AA checks across dark, light, desktop (1280/1440 px), 375 px mobile, and Methodology view.
- Guard checks (`scripts/guard.py`): `docs`, `hygiene`, `diff --base origin/main`, and `commits --base origin/main` all passed with zero protected paths touched.

## Unverified / incomplete
- Native C++20 matching build (`cmake`, `ctest`) and pybind11 binding parity (`tests/test_native.py`) were skipped locally because CMake and a C++ compiler are unavailable on this Windows host; native build and differential parity run in GitHub Linux CI.
- `results/` eight-seed evaluation and local benchmark timings were not remeasured in this polish pass; existing generated artifacts match `README.md`.
- No owner-approved acceptance suite, exchange sample, binary parser, native scheduler, or Electron packaging.

## Known failures and repairs
- Button background-color CSS transition caused a transient mid-transition axe contrast failure during instant dark-to-light theme switching; removed the transition so theme flips are immediate and axe AA passes cleanly.
- Loading-state browser test previously relied on a 250 ms timer race under parallel workers; replaced with an explicit promise gate for deterministic verification.
- No failing Python, Node, build, formatting, typecheck, browser, or guard checks remain.

## Verify
- `.venv\Scripts\python.exe -m ruff format --check .`: 66 files already formatted
- `.venv\Scripts\python.exe -m ruff check .`: All checks passed
- `.venv\Scripts\python.exe -m mypy`: Success, no issues found in 27 source files
- `.venv\Scripts\python.exe -m pytest -q -rs`: 80 passed, 1 skipped (`tests/test_native.py`, native binding unavailable locally)
- `.venv\Scripts\python.exe scripts/guard.py docs | hygiene | diff --base origin/main | commits --base origin/main`: all ok
- `npm.cmd run format:check`: All matched files use Prettier code style
- `npm.cmd run typecheck`: passed (`tsc --noEmit`)
- `npm.cmd test`: 15 passed
- `npm.cmd run build`: passed (`dist/assets/index-DBDXIzhS.css` 16.58 kB, `dist/assets/index-Cp_oNqa7.js` 218.25 kB)
- `npm.cmd run test:browser`: 14 passed
- Skipped locally: `cmake -S . -B build`, `cmake --build build`, `ctest --test-dir build`, and native pybind11 parity in `tests/test_native.py` (Linux CI target).
