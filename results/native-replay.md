# Native replay of Bequant BTC/USDT depth

On 21 December 2026 the median of seven warm runs was **340.645 ns wall and 316.723 ns process CPU per inserted level**. This measures reconstruction from published snapshots. A separate simulated market order took **1,100 ns at p99**. No historical fills are inferred.

## Source and conversion

Robert Henker, Daniel Atzberger, Jan Ole Vollmer, Willy Scheibel, Jürgen Döllner and Markus Bick, [Order Book Data from Six Crypto-Exchanges, v1](https://doi.org/10.5281/zenodo.10600374), Zenodo, 2024, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The driver verifies SHA-256 `9607f27bc61ac7912cf29ff244f088b3507c3b2238a9cb8204ad24f158b7bbac` on the archive before opening `Bequant-BTC-USDT-20220101-000000.ndjson`. The archive stays local.

We use the 744 hourly records in file order, January 1 through 31, 2022. Four have both sides empty and are omitted as missing observations. Each of 740 populated records has 20 bids and 20 asks. Decimal prices become hundredths of USDT and quantities become hundred-millionths of BTC, rounded to nearest with ties to even. These are analysis units. We reject nonpositive units, duplicate or unordered levels, one-sided and crossed books.

Each snapshot starts empty and receives bids then asks, best first. One artificial resting order represents each price level. The 29,600 submissions per pass are reconstructed inputs. Hourly L2 aggregates do not identify L3 order arrivals, priority, cancellations, hidden liquidity, executions between snapshots or the fill probability of a strategy. No continuity is assumed across hours.

## Independent check

Before reporting metrics the driver compares 60,680 ordered records, including frame boundaries. Expected depth comes directly from the converted arrays. On alternating populated snapshots a simulated market sell hits bids or a buy lifts asks, for the whole best quantity plus half the next quantity rounded up. Python consumes the arrays in price order independently of the C++ book. Both sides must match before and after each probe, including the final snapshot. All 1,480 simulated fills agreed on price, size, constructed maker ID, sequence and side. Unexpected resting executions and rejected submissions fail the run. This checks the stated simulation rules, with no same-price FIFO evidence from the source.

## Reproduce

From the repository root with Python 3.11, CMake, Ninja and a C++20 compiler on PATH, use Git Bash in an x64 developer shell on Windows. Use the configured Python interpreter and omit the executable suffix on Linux.

```sh
mkdir -p artifacts
curl -fL https://zenodo.org/records/10600374/files/order-book-data.zip -o artifacts/order-book-data.zip
cmake -S . -B artifacts/release-replay -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build artifacts/release-replay --target chronos_replay -v
ctest --test-dir artifacts/release-replay -R market_replay --output-on-failure
PYTHONPATH=src .venv/Scripts/python scripts/market_replay.py artifacts/release-replay/chronos_replay.exe artifacts/order-book-data.zip
```

CTest adds an offline two-snapshot comparison when Python is found. Existing checks remain in place. Debug builds support the smoke test and reject benchmark mode.

## Measurement

Windows x64, AMD Ryzen 7 5825U, MSVC 19.44.35230, C++20, Release `/O2 /Ob2 /DNDEBUG`. Single-threaded, unpinned, shared machine with concurrent development workloads. Scheduling, clock frequency and allocator variation are uncontrolled. No speedup relative to the synthetic Python benchmark is implied.

Python archive hashing, decompression, JSON conversion and coverage checks took 196.9922 ms wall and 203.125 ms CPU in one run. Tape serialization, subprocess startup, native input parsing, trace I/O, reference validation and probes are all outside replay timing. Windows process CPU counters have coarse accounting granularity and can exceed wall time on short measurements.

One warm-up pass precedes seven batches of 50 passes each (1,480,000 submissions per batch). Each batch includes fresh book construction, resting submissions, status checks and destruction. Divide steady-clock elapsed time and process CPU time (Windows GetProcessTimes kernel plus user, std::clock on POSIX) by submissions.

| Batch | Wall ns/event | CPU ns/event |
| ---: | ---: | ---: |
| 1 | 340.645 | 327.280 |
| 2 | 378.737 | 369.510 |
| 3 | 452.888 | 390.625 |
| 4 | 299.781 | 295.608 |
| 5 | 295.014 | 295.608 |
| 6 | 288.214 | 285.051 |
| 7 | 360.575 | 316.723 |

Five more passes time every submit call with steady_clock, pooling nearest-rank p99 (ceil of 0.99 times sample count) separately for 148,000 resting submissions (600 ns) and 3,700 market sweeps (1,100 ns). These samples include timer overhead without subtraction and exclude setup, teardown and result checks. They repeat the same source hours. They measure local call latency, with no network or exchange delay.

## Contract verification and repeat measurements

On 21 December 2026 the original driver accepted a correct trace with no timings, and the original RelWithDebInfo executable accepted bench. The regression tests now require seven ordered wall and process CPU pairs in ns/event, then rest and market p99 in integer ns with counts derived from five passes over the input. Zero is allowed for clock granularity. Missing, malformed, negative, nonfinite, duplicated, reordered and extra records fail before benchmark success is printed. Check still ends at the metrics delimiter.

The replay target uses the selected CMake configuration. Both Release and RelWithDebInfo define NDEBUG here. Only Release allows bench. This checks configuration identity and cannot detect arbitrary flag overrides.

Use the cached archive above. On Windows use Git Bash with the x64 developer environment, MSVC 19.44.35230, C++20 and Ninja Multi-Config. Release used `/O2 /Ob2 /DNDEBUG` and RelWithDebInfo used `/O2 /Ob1 /DNDEBUG`.

```sh
cmake -S . -B artifacts/18-multi -G "Ninja Multi-Config"
for cfg in RelWithDebInfo Debug Release; do
  cmake --build artifacts/18-multi --config "$cfg" --target chronos_replay chronos_smoke -j 2
  ctest --test-dir artifacts/18-multi -C "$cfg" --output-on-failure
done
PYTHONPATH=src .venv/Scripts/python scripts/market_replay.py artifacts/18-multi/Release/chronos_replay.exe artifacts/order-book-data.zip
```

Ubuntu 24.04 under WSL used CMake 3.28.3, Unix Makefiles, GCC 13.2.0, C++20 and Python 3.12.3. Release used `-O3 -DNDEBUG` and RelWithDebInfo used `-O2 -g -DNDEBUG`. These commands assume installed tools. For this run Ubuntu packages were extracted locally with their bin and library directories on PATH and LD_LIBRARY_PATH, CXX set to g++-13 and `-DCMAKE_SYSROOT` pointing to the extracted root.

```sh
for cfg in Release Debug RelWithDebInfo; do
  b="artifacts/linux-$cfg"
  cmake -S . -B "$b" -DCMAKE_BUILD_TYPE="$cfg" -DPython_EXECUTABLE=/usr/bin/python3
  cmake --build "$b" --target chronos_replay chronos_smoke -j 1
  ctest --test-dir "$b" --output-on-failure
  PYTHONPATH=src python3 scripts/market_replay.py "$b/chronos_replay" --smoke
done
PYTHONPATH=src python3 scripts/market_replay.py artifacts/linux-Release/chronos_replay artifacts/order-book-data.zip
```

All three Windows CTests passed per configuration. Both Linux CTests passed per configuration and the Python smoke check ran directly because CMake did not register it there. Each smoke check compared 20 records. Both Release drivers verified the archive digest and matched 60,680 records across 740 snapshots. The benchmark processes ran sequentially, single threaded and unpinned on the same shared host after builds finished.

| Stage | Windows | WSL |
| --- | ---: | ---: |
| Python parse wall / CPU (ms) | 315.5142 / 265.625 | 679.921407 / 302.948074 |
| Median reconstruction wall / CPU (ns/event) | 498.666 / 496.199 | 127.812 / 125.048 |
| Rest p99 (ns, 148,000 calls) | 1,400 | 300 |
| Simulated sweep p99 (ns, 3,700 calls) | 1,600 | 851 |

| Batch | Windows wall ns/event | Windows CPU ns/event | WSL wall ns/event | WSL CPU ns/event |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 498.666 | 496.199 | 127.812 | 125.048 |
| 2 | 503.417 | 485.642 | 191.234 | 191.218 |
| 3 | 494.165 | 496.199 | 139.072 | 139.048 |
| 4 | 514.246 | 506.757 | 131.626 | 131.53 |
| 5 | 486.205 | 475.084 | 111.832 | 111.763 |
| 6 | 515.727 | 506.757 | 122.872 | 122.824 |
| 7 | 482.163 | 464.527 | 120.764 | 120.714 |

Wall times ranged from 482.163 to 515.727 ns/event on Windows and 111.832 to 191.234 under WSL. The original Windows median was 340.645. Host load, scheduling, filesystem access during parsing and compiler differences prevent attributing changes to the validation patch or ranking the platforms. Sweep timings measure simulated calls only.
