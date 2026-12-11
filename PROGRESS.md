# PROGRESS

## Current state
V3 market microstructure terminal redesign is complete and committed on `agent/v3-design` on top of `origin/main` (`6883769`), ready for push, PR, and Linux CI verification.

## Works and measured checks
- React/TypeScript replay lab (`dashboard/src/`):
  - Redesigned the dashboard around a deep navy (`#111821`) and warm ivory (`#f3efe7`) semantic token system (`foundation.css`) with relative OKLCH support, sRGB fallbacks, cool teal bid (`#6dcbb6`), warm coral ask (`#f29d9a`), amber accent (`#e3b475`), distinct per-model series colors, synced `meta[name="theme-color"]`, and updated favicon (`dashboard/public/favicon.svg`).
  - Rebuilt the shell (`App.tsx`, `shell.css`, `states.css`) with a compact top navigation bar, clean page heading with Import/Export actions, and recoverable loading, error (with focus management), and empty states.
  - Extracted dedicated `ReplayTransport` controls (`ReplayTransport.tsx`, `transport.css`) positioned above the desktop workbench and sticky at the top on phones (`<= 580 px`) with subtle sticky elevation; added background-tab replay pause via `visibilitychange` in `useReplay.ts`.
  - Arranged the desktop workbench (`ReplayConsole.tsx`, `analysis.css`, `market.css`, `responsive.css`) so Strategy P&L chart, Order book depth ladder, and Replay transport sit visible together at 1440x900 with aligned equal-height paired rows, flush X-axis tick bounds (`Chart.tsx`), singular/plural spread formatting (`Market.tsx`), and per-model accent rules on Methodology (`Methodology.tsx`).
  - Preserved all URL query persistence (`model`, `event`, `view`, `theme`, `speed`), keyboard shortcuts (`Space`, `ArrowLeft`/`ArrowRight`, `Home`/`End`, `1`/`2`/`3`), JSON import/export validation, simulated/modeled provenance labels, and market hash verification.
  - Gated spinner rotation and subtle button press feedback (`transform` only, never background color) behind `@media (prefers-reduced-motion: no-preference)`.
- Browser, accessibility, and keyboard verification:
  - Playwright suite (`tests-browser/replay.spec.ts`): 15 passed, including a new test verifying desktop chart/depth/transport co-visibility, aligned workbench row heights, skip-link keyboard focus, mobile transport placement, and `prefers-reduced-motion: reduce`.
  - Direct Playwright Chrome (`channel: "chrome"`) and `axe-core` audit against built `dist/`: 0 WCAG 2.0/2.1/2.2 AA violations across 1440 px dark/light, 375 px dark/light, Methodology dark/light, and loading/error/empty states in both themes; zero horizontal overflow (`scrollWidth === innerWidth`) and full Tab focus traversal verified.
- Refreshed README screenshots captured from the built v3 UI into `docs/images/replay.png` (1440 px dark), `docs/images/replay-light.png` (1440 px light, Optimistic lens), and `docs/images/replay-mobile.png` (375 px dark), visually inspected and matching existing README links.
- Guard checks (`scripts/guard.py`): `docs`, `hygiene`, `diff --base origin/main`, and `commits --base origin/main` all passed with zero protected paths changed.

## Unverified / incomplete
- Native C++20 matching build (`cmake`, `ctest`) and pybind11 binding parity (`tests/test_native.py`) were not re-run in this shell because `cmake` and `ctest` are not on the default PATH; native build and differential parity run in GitHub Linux CI.
- `results/` eight-seed evaluation and local benchmark timings were unchanged from `origin/main` because simulation engine code was not modified.
- No owner-approved acceptance suite, exchange sample, binary parser, native scheduler, or Electron packaging.

## Known failures and repairs
- Missing model class names on Methodology `<article>` cards prevented their semantic `--model-color` top borders from rendering; added `className={name}` in `Methodology.tsx`.
- Rightmost X-axis timestamp (`165 ms`) in `Chart.tsx` approached the chart border on narrow phone widths; anchored first/last X-axis ticks to `"start"`/`"end"`.
- No failing Python, Node, build, formatting, typecheck, browser, axe, or guard checks remain.

## Verify
- `.venv\Scripts\python.exe -m ruff format --check .`: 66 files already formatted
- `.venv\Scripts\python.exe -m ruff check .`: All checks passed
- `.venv\Scripts\python.exe -m mypy`: Success, no issues found in 27 source files
- `.venv\Scripts\python.exe -m pytest -q -rs`: 80 passed, 1 skipped (`tests/test_native.py`, native binding unavailable in default PATH)
- `.venv\Scripts\python.exe scripts/guard.py docs | hygiene | diff --base origin/main | commits --base origin/main`: all ok
- `npm.cmd run format:check`: All matched files use Prettier code style
- `npm.cmd run typecheck`: passed (`tsc --noEmit`)
- `npm.cmd test`: 15 passed
- `npm.cmd run build`: passed (`dist/assets/index-Bj0izR6A.css` 17.70 kB, `dist/assets/index-zQeRaczG.js` 217.40 kB)
- `npm.cmd run test:browser`: 15 passed
- Direct Playwright Chrome + `axe-core` audit against `dist/`: 0 violations across 1440 px, 375 px, dark/light, Methodology, loading, error, and empty states.
- Skipped locally: `cmake`/`ctest` and native pybind11 parity (verified in GitHub Linux CI).
