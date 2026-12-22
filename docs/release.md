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

## Desktop coverage after website retirement

- Browser divergence and reduced-motion cases map to equal-P&L fill divergence, initial paused playback and manual Tk navigation.
- Recovery cases map to malformed CSV privacy, preserving the prior frame, cancellation, sample reset and empty logs. Desktop consumes event CSV. JSON is a CLI export.
- Replay cases map to real Tk key events, playback and seek, model rows, book depth, recent matches, and CLI parity. All models appear together. The desktop has no URL state, mobile panes, browser theme or web methodology dialog. Browser axe results do not establish desktop accessibility.
- Linux CI runs widget tests under Xvfb. Local Windows keyboard tests exercise Tk bindings. Manual screen-reader evaluation remains open.

## Notice sources

The portable build copies the installed CPython Windows LICENSE.txt (including Microsoft Distributable Code terms, bzip2, Apache 2.0 and Tcl/Tk), pybind11 LICENSE and PyInstaller COPYING.txt including its bootloader exception. Additional notices come from [CPython libmpdec](https://github.com/python/cpython/blob/v3.11.9/Modules/_decimal/libmpdec/mpdecimal.c), [XZ COPYING](https://github.com/tukaani-project/xz/blob/v5.2.5/COPYING) and [zlib LICENSE](https://github.com/madler/zlib/blob/v1.3.1/LICENSE). Recheck bundled components against [CPython external versions](https://github.com/python/cpython/blob/v3.11.9/PCbuild/get_externals.bat) before changing the target runtime.

## Windows offline replay

The [build guide](../desktop/README.md) covers two local archives. The
existing queue and session references above still apply. This packaging
change adds no execution model or third-party source implementation.

On 21 December 2026, the Windows x64 build used CPython 3.11.9, MSVC
19.44, PyInstaller 6.22.3 and Cargo 1.100.1. The original sidecar leaked
a malformed row to stderr and looked for PyInstaller output in a different
directory from the actual build. The fixed builder checks the embedded
binding against CMake Release. The measured SHA-256 for this build was
`308990a78a11e32dd751c022a00d00a2237c94a9252b71dd8e116071d41389d4`.
Builds need not share that digest. The Tk and sidecar copies of python311,
VCRUNTIME140, libcrypto-3, tcl86t and tk86t matched the interpreter DLLs.
The binding passed the x64 import allowlist with static MSVC runtime.

The extracted Tk smoke test exercised startup, seek, play, pause, sample
reset, a 100,000-event file and a malformed tail. With only System32 and
Windows on PATH, the standalone sidecar selected native automatically.
Its 2,000-event seed 7 run matched the reference across 200 sampled frames
and final models after excluding the engine name.

Both extracted archives ran from a temporary directory with spaces. The
Tk reference CSV report matched all six sidecar runs across generated
and CSV input with auto, native and reference. The comparison normalizes
only engine selection and seed provenance. The Windows UI Automation run
started the Tauri shell alone, observed the missing-engine message, restored
the sibling executable and ran the sample in the same window. A malformed
CSV produced the field-order error. Retrying with the valid CSV displayed
2,000 simulated events, native selection and the pessimistic model row.
Two Cargo Release tests passed. Making the command handlers private resolved
duplicate Tauri macro definitions without changing the registered names.

These are local checks on a development host. A restricted PATH does not
remove installed runtimes or disconnect the network. No installer, clean
OS, non-Windows shell, account or upload was tested. Cargo metadata includes
build dependencies. The inventory records license identifiers and source
links for alloc-stdlib, selectors and the three webview2-com crates whose
packages lacked top-level license texts. Review notices before distribution.

### Launcher and replay regression checks

On 21 December 2026, the #22 scratch reproduction at cbb6013 packaged
the Tk executable as the Tauri launcher. The old check still reported
200 frames. A delayed CSV replay rendered an obsolete model row.
The [build and verification commands](../desktop/README.md#build-both-archives)
now include four packaging tests and four Node tests. The packaging
tests reject Tk substitution, a broken executable and a changed UI.
They also inject a failed smoke check and compare the saved ZIP before
and after rejection. The Node tests control completion order, including
edits back to the original value, late errors and retry.

Windows UI Automation exercised the extracted custom-protocol window
with a temporary WebView2 profile. Editing the path cleared the table
and disabled Library access. After a malformed file and valid retry,
editing during another CSV replay left the table empty when Run became
available again. The shell test has a 150-second timeout and bounded
process cleanup. The local build record assumes trusted build storage.

Measured SHA-256 values for the local rebuild follow.

| File | SHA-256 |
| --- | --- |
| chronos-desktop-win-x64.zip | `9834b483699d7f0523ddbff1b160577c440716d3c3460dc6c6e9043ae90546e8` |
| chronos-tauri-win-x64.zip | `e8d1042b903d681e93bf366e0736eba989aee3a9ebb2c748f93ac68652d5daf4` |
| Tauri launcher | `3baea64129e043eeda4f9318a76c5e83cc1790af285e1fef4c133dfbfa8aa556` |
| Native binding | `c4ffb7c295b58de9a59025b2eb1fbb53ffa31c4819dd9528cf685b47c9f8a786` |
