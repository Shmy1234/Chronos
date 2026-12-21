# Chronos progress

## 21 December 2026

Issue #20 keeps Tk playback and the Tauri summary available as separate
Windows x64 ZIPs. See the [launch and build steps](desktop/README.md)
and [desktop evidence](docs/release.md#windows-offline-replay).
The sidecar now uses the same bounded CSV reader as Tk. A malformed row
previously appeared in stderr. The regression verifies a private error
and a successful retry.

The [native replay measurements](results/native-replay.md) still describe
historical L2 depth and simulated sweeps. No benchmark protocol changed.

## Next

Repeat both local journeys on a clean Windows machine before distribution.
Check licensing, signing and installer behavior separately.
