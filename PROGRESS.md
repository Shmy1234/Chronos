# PROGRESS

## Current state
Design v5 monochrome market tape terminal redesign is on `design/v5` on top of `origin/main` (`49545ba`). Fixed terminal palette, three-column market workbench (order book, P&L chart, trade tape), sticky transport, fill assumption rows with execution lens, mobile view switcher, updated browser/unit tests, and refreshed 1440x900 and 390x844 screenshots are ready for PR and Linux CI.

## Works and measured checks
- Fixed terminal palette (`foundation.css`, `index.html`, `favicon.svg`, `useReplay.ts`, `urlState.ts`): removed dark/light theme toggle and `prefers-color-scheme` switching. Ships one fixed palette (`#15191D` canvas, `#1D252A` surface, `#E4E9E9` text, `#9EA9AD` secondary, `#64B69F` accent, `#374247` divider).
- Terminal workbench (`ReplayConsole.tsx`, `Market.tsx`, `Chart.tsx`, `analysis.css`, `market.css`, `transport.css`, `responsive.css`): order book left, strategy P&L replay plot center, trade tape right, sticky transport bar, three fill assumption rows alongside the execution lens inspector. Changed depth cells flash for 120 ms when motion is enabled and stop under `prefers-reduced-motion: reduce`.
- Narrow viewport re-composition (`responsive.css`, `ReplayConsole.tsx`): segmented switcher for P&L chart, Order book, and Trade tape while preserving the replay frame and URL state.
- Screenshots recaptured from the running app at 1440x900 (`docs/images/replay.png`) and 390x844 (`docs/images/replay-mobile.png`); removed stale light-theme screenshot.

## Unverified / incomplete
- Native C++20 build, `ctest` and pybind11 parity need `cmake` and `ctest`, which are not installed on this Windows host. GitHub Linux CI runs them.
- Benchmark timings in `results/benchmark.json` were not re-measured.

## Verify
- `./verify --fast`: docs, hygiene, Python format, lint, types and tests (80 passed, 1 skipped), Node format, types and tests (15 passed) ok. `cmake-build` and `cmake-tests` fail only because cmake/ctest are missing locally.
- `scripts/guard.py diff --base origin/main` with `PYTHONUTF8=1`: ok.
- `scripts/guard.py commits --base origin/main`: ok.
- `npm run build`: ok.
- `npm run test:browser`: 22 passed (Playwright + axe WCAG AA at 1440, 1280, 390, 375, and 320 px, plus Methodology, loading, error, empty, invalid report, and reduced-motion states).
