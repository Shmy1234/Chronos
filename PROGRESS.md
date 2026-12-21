# Chronos progress

## 21 December 2026

Issue #16 adds a native C++20 replay and offline CTest. The [measurement report](results/native-replay.md) pins the licensed Bequant sample and records all seven Release batches. Across 740 populated L2 snapshots, the Python array reference agreed on every depth and simulated sweep record. Median wall time was 340.645 ns per reconstructed level. No observed L3 fills or queue positions are claimed.

The Windows baseline passed after reconnecting the local virtual environment to Python with Tk and using the Visual Studio toolchain. Building the pinned pybind11 extension enabled all three existing parity tests. Both Release CTests passed.

## Next

Review the conversion, timing boundaries and simulated execution assumptions on the issue branch. Independent review and a repeat on an isolated machine remain open.
