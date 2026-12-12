# QA, v4

Checked against the built app (`npm run build`, `vite preview`) with Playwright on installed Chrome and axe-core 4.11. Every number in the README results table and the motion sheet was compared with `dashboard/public/demo.json`, and that file was regenerated from seed 7 and compared field by field. `python -m chronos.evaluate` reproduced `results/` without a diff.

## Findings and fixes

| Finding | Fix |
| --- | --- |
| A failed import replaced the loaded replay with an error page and disabled export. Parser messages could echo file contents. | The previous report stays usable and exportable. Invalid JSON shows a fixed message. Dismiss returns focus to Import. Test: `tests-browser/recovery.spec.ts`. |
| Methodology could not be opened while the sample was loading or had failed. | Methodology renders independently of report state and keeps `view=methodology` in the URL. |
| The first visit ignored the system color scheme. | The initial theme follows `prefers-color-scheme` unless the URL sets `theme`. |
| The theme button's accessible name ("Switch to light theme") did not contain its visible text ("Light mode"), failing WCAG 2.5.3. | The button is named by its visible text, "Light theme" or "Dark theme". A test checks visible words against every `aria-label`. |
| README screenshots predated the first sampled difference control. | Recaptured at the same filenames. |

## Passed without changes

- axe WCAG 2.0, 2.1, 2.2 A and AA: 0 violations at 1440 and 375 px in both themes, on Methodology, and in loading, error and invalid report states.
- No horizontal overflow and no controls outside the viewport at 320 px and at 720 px (1440 px at 200% zoom).
- Forced colors: focus outline stays visible; chart series remain distinct by dash pattern.
- Reduced motion: play is disabled, no animations run, step, scrub and the first difference jump still work.
- Keyboard: Tab reaches every control in visual order, every control has an accessible name, and `Home` and the first difference jump update the URL.
- No credentials or tokens in source, public assets, docs or the build.
