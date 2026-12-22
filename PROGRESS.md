# Chronos progress

## 21 December 2026

Issue #22 follows the Windows x64 launch work in #20. A scratch copy of
the Tk launcher passed the old Tauri packaging and engine checks. The
[build guide](desktop/README.md) now covers a forced desktop rebuild,
input and executable checks, and replay through the extracted window
before replacing the Tauri ZIP.

Editing a replay input invalidates the table and Library report even
when the previous request finishes later. See [desktop evidence](docs/release.md#windows-offline-replay)
for the test scope. The [native replay measurements](results/native-replay.md)
still describe historical L2 depth and simulated sweeps.

## Next

Obtain independent review of the full PR and confirm hosted checks.
Repeat both local journeys on a clean Windows machine before distribution.
Check licensing, signing and installer behavior separately.
