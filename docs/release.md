# Release design and source audit

Reviewed raw source at the cached GitHub revisions below. Dates are cached last pushes, all unarchived. No code or runtime dependencies imported.

| Repository, revision, activity | License and compute | Source and decision |
| --- | --- | --- |
| abides-sim/abides c4bf157, 2023-07-06 | BSD-3-Clause per LICENSE.txt, Python and NumPy on CPU | util/OrderBook.py executeOrder and enterOrder. Adopt best-price then oldest-order behavior as a test oracle. Defer agent simulation. |
| nkaz001/hftbacktest 5f3ec40, 2025-12-23 | MIT, Rust CPU, optional Python/Numba | hftbacktest/src/backtest/models/queue.rs trade and is_filled decrement queue ahead and resolve fills. Benchmark queue assumptions later on identical inputs. Keep virtual fills separate from book trades. |
| aeron-io/aeron ee13f85, 2026-12-11 | Apache-2.0, JVM and Agrona plus media driver CPU | aeron-client/src/main/java/io/aeron/Publication.java offer delegates buffer slices and returns publication status. Defer transport and backpressure until streaming is required. |
| quickfix/quickfix 386ce46, 2026-05-20 | QuickFIX Software License 1.0 per LICENSE, C++ CPU with optional stores | src/C++/Session.cpp verify checks sequence gaps. Adopt explicit input ordering checks. Defer FIX sessions and recovery. |

## Contract and verification plan

Tk desktop and CLI consume the same simulated comparison report over the existing replay and book port. Keep integer ticks, stable file order on timestamp ties, maker identity on the latest 12 trades and the sampled event outcome. Eight levels per side. Samples are snapshots, not an exhaustive audit log. Desktop opens a deterministic synthetic case and accepts local CSV. Test cheaper late order first, FIFO ties, partial residual, cancellation, repeated cancellation rejection, malformed input, empty state, navigation and parity with CLI. Verify the installed CPU package without a web server.
