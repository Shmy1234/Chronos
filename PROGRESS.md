# PROGRESS

## Current state
V1 showcase works locally and is committed on `agent/v01-base` in small logical commits, ready for push and review.
The PR body draft is `handoff/chronos-finish-pr-body.md`.

## Works and measured checks
- Seeded log generation, deterministic price-time matching and strategy replay.
- Three virtual latency/queue models; shared market hashes; cash/position/mark accounting.
- CLI generation/comparison, strict log/time validation and signed integer bounds.
- `npm run demo`: generates sample data, installs UI dependencies if needed and opens the dashboard.
- React/TypeScript dashboard: timeline, depth, tape, execution lenses, JSON import/export.
- Dark/light themes, responsive mobile layout and loading/empty/error recovery.
- Phone chart axes adapt to available width: rendered label height measured at 12 px at 320, 390, 768 and 1440 px viewport widths, versus 4 px at 320 px before the fix.
- Report imports reject invalid metadata, chronology, quantities, accounting and final summaries.
- A late sample response cannot replace a newer imported report; JSON export/import round-trip checked.
- Python: 48 passed, 1 optional native module skipped; Ruff and mypy passed.
- Frontend boundary/output tests: 7 passed. Browser: 7 passed, including axe AA tags in both themes.
- Light-theme chart lines now use full-opacity token colors: calculated contrast against white is 6.43:1 or better, versus 2.72:1 for the faded series. Both-theme axe check rerun and passed after the contrast change.
- Production build passed. Desktop, tablet, phone, light-theme and methodology screenshots inspected; README screenshot refreshed.
- `npm.cmd run demo -- --no-open` regenerated and served the sample successfully. Automatic browser opening and fresh dependency installation were not exercised this run.
- Default demo regenerated: seed 7, 8000 synthetic events, hash `35453dae3e299dd9`.
- Simulated P&L: optimistic 248, realistic -627, pessimistic -1055 ticks x lots.
- `results/` retains earlier reproducible eight-seed simulated evaluation and measured timing samples; these were not remeasured this run.

## Unverified / incomplete
- C++20 matching and pybind11 adapter remain uncompiled locally: CMake and CTest unavailable. Toolchain setup was skipped as requested.
- Native parity module skips with an explicit toolchain/binding reason; CI requires binding import.
- No owner-approved acceptance suite, independent review, mutation result or cross-platform proof.
- No exchange sample, binary parser, optimized pool, native scheduler or Electron packaging.
- Virtual orders reuse liquidity; the quoter inventory threshold is soft; reports sample frames.
- Spec remains draft; the full first-release scope is not claimed complete.

## Known failures and repairs
- Baseline and final `./verify --fast` are red only because CMake/CTest cannot run; all available steps passed. No native result is claimed.
- PowerShell cannot execute `./verify` directly and blocks `npm.ps1`; Git Bash runs verify and `npm.cmd` runs frontend commands without setup.
- New import-validation, stale-load and phone-chart regression tests failed before their fixes and passed afterward.
- No known failing Python, frontend boundary/output or browser tests remain. The optional native module is skipped with its binding/toolchain reason.
- No frontend lint script exists; verify reports that step skipped.
- Full verification was not rerun: native tools remain unavailable. Earlier full evidence also requires protected-path owner review. No dependencies were installed or updated this run.
- Demo port 5173 must be free. A task-owned Vite child left after browser checks was stopped before the successful demo launch.

## Handoff
- Build output, dependencies and local tools (`artifacts/`, `node_modules/`, `.venv/`, `dist/`) are gitignored and not committed.
- Next: owner reviews the draft spec/acceptance scope and protected changes, then completes native/full verification in the devcontainer or CI.

## Verify
Latest fast evidence: `artifacts/verify/20261210T235705Z`: docs, hygiene, Python format/lint/types/tests and frontend format/types/tests passed; native build/tests unavailable; node lint skipped.
Separately measured: `npm.cmd run build`; `npm.cmd test` (7 passed); browser suite (7 passed); final both-theme axe rerun (1 passed); `python -m pytest -q -rs` (48 passed, 1 native skip).
Earlier full evidence: `artifacts/verify/20261210T190938Z` (native tools / protected label only); not refreshed in this run.
