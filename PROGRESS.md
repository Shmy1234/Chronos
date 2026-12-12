# PROGRESS

## Current state
V4 work is committed on `agent/v4-polish` on top of `origin/main` (`0792585`): the first sampled difference replay control, the desktop feasibility decision, QA fixes, refreshed screenshots and video notes. Ready for PR and Linux CI.

## Works and measured checks
- First sampled difference (`ReplayConsole.tsx`, `Chart.tsx`, `ReplayTransport.tsx`): one control jumps to the earliest recorded sample where fills, position, cash or P&L differ across models. In the seed 7 demo that is event 40 at 1.504 ms simulated: Optimistic has 1 fill and -2 lots, the others are flat, and all three P&L values are 0. Choreography and its limits: `docs/design/motion.md`. Test: `tests-browser/divergence.spec.ts`.
- Desktop: `.plans/desktop-feasibility.md` keeps the browser dashboard and CLI. No desktop shell was added and no dependency changed.
- QA (`docs/design/qa.md`): a failed import keeps the loaded replay and export, invalid JSON shows a fixed message, Methodology works before the sample loads, the first visit follows the system color scheme, and the theme button is named by its visible text.
- Results: `dashboard/public/demo.json` regenerated from seed 7 matches the committed file field by field, and the README table matches it. `python -m chronos.evaluate` reproduced `results/` without a diff. The benchmark was not rerun, since its committed timings are recorded measurements for a stated platform.
- Video walkthrough: `docs/video-notes.md` (demo command, click path, five labeled numbers with sources, one highlight).
- README screenshots recaptured from the built app at the same filenames (1440 px dark, 1440 px light with the Optimistic lens, 375 px dark).

## Unverified / incomplete
- Native C++20 build, `ctest` and pybind11 parity need `cmake` and `ctest`, which are not on this host. GitHub Linux CI runs them.
- Benchmark timings in `results/benchmark.json` were not re-measured.
- No owner-approved acceptance suite, exchange sample, binary parser, native scheduler or desktop packaging.

## Known failures and repairs
- `scripts/guard.py diff` crashes on Windows under the default codepage when the diff contains binary files. It passes with `PYTHONUTF8=1`. CI on Linux is unaffected.
- Browser tests that assumed a dark default now pin `colorScheme: "dark"`; a separate test covers the light system preference.

## Verify
- `bash ./verify --fast`: docs, hygiene, Python format, lint, types and tests (80 passed, 1 skipped), Node format, types and tests ok. `cmake-build` and `cmake-tests` fail only because the tools are missing locally.
- `scripts/guard.py commits --base origin/main`: ok. `diff --base origin/main` with `PYTHONUTF8=1`: ok.
- `npm run build`: ok. `npm run test:browser`: 21 passed.
- Playwright on installed Chrome plus axe-core against `dist/`: 0 WCAG AA violations at 1440 and 375 px in both themes, Methodology, loading, error and invalid report states. No overflow at 320 px or 200% zoom.
