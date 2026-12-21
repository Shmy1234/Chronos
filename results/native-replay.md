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
