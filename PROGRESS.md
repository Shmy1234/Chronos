# Chronos progress

## Current state, 13 December 2026

- Built the Chronos companion web app in `site/` (Next.js 16 App Router, TypeScript strict, Tailwind v4, Motion, Better Auth, Drizzle, OpenAI server-only copilot with local frame stub, and day-to-night cloud scroll scenery).
- Generated 12 pre-computed seeded runs from the real Chronos engine (`site/data/runs/*.json`) backing Replays, Series explorer, Forecast results, and the Drive-like replay library.
- Added the Tauri v2 desktop app in `desktop/` with a PyInstaller Python engine sidecar (`desktop/sidecar/chronos_sidecar.py`), device-code sign-in, and manual one-click Push to Library.
- Verification gate green: `eslint` (0 errors), `tsc --noEmit`, Vitest (6/6), Playwright + axe (4/4, 0 serious violations), Lighthouse home (100 performance, 100 accessibility), Python engine (`ruff`, `mypy`, 96/96 pytest), and `guard.py`.
- Desktop and phone screenshots for light and dark themes saved under `site/docs/screenshots/`.

## Next

- Complete Sol 6.1 low review on the draft PR, resolve any findings, and await owner batch copy approval and production Neon/OpenAI secrets before merging and releasing v0.2.0.
