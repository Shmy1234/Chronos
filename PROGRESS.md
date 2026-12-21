# Chronos progress

## 21 December 2026

Issue #18 adds strict benchmark validation and restricts timing to CMake Release. The Python regression reproduced acceptance of empty metrics. The native regression reproduced RelWithDebInfo accepting bench with NDEBUG. Debug and RelWithDebInfo now refuse bench while check works across all three configurations on Windows and Ubuntu under WSL.

Both [Release reruns](results/native-replay.md#contract-verification-and-repeat-measurements) matched 60,680 records from 740 pinned Bequant L2 snapshots. Measured median reconstruction wall times were 498.666 ns per level on Windows and 127.812 ns under WSL. Sweeps are simulated. The shared host limits performance comparisons.

## Next

Review the report validation and build matrix. Repeat on an isolated host before drawing performance conclusions.
