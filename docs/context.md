# Chronos: context
## Purpose
Market backtests can mislead users when they assume favorable fills or immediate execution. Chronos gives trading infrastructure engineers, students and market researchers deterministic replay with explicit execution assumptions.
## Required release
- A C/C++ deterministic market-replay and matching engine.
- Fixed-point arithmetic.
- Synthetic events and lawfully accessible market samples.
- Python bindings and CPU benchmarks.
## Optional extensions
- Optional: io_uring after compatible Linux runner verification and measurement.
- Optional: larger event replay when data rights and resource budgets permit.
- Optional: an Electron terminal where useful.
- Optional: multi-exchange, feed-network and execution-sensitivity simulation.
## Out of scope
- Required paid historical feeds or live trading.
- Claims of real trading profitability from replay.
- Treating counterfactual fills as factual historical outcomes.
- Expanding portfolio hiring priorities into quant research without explicit approval.
- Claiming appendix throughput and latency targets before measurement.
## Stack
- C for matching and order-book operations.
- C++ for deterministic discrete-event scheduling and replay.
- Python for bindings, experiments and uncertainty analysis.
- Candidate: CMake for native builds; pybind11 for bindings; NumPy/SciPy for analysis.
- Optional technologies: io_uring for measured Linux I/O experiments; POSIX sockets for feed simulation.
- Optional technologies: TypeScript/Electron for an interactive terminal.
## Engineering constraints
- Develop, install, test, benchmark, package and demonstrate online on CPUs without mandatory spend.
- Start with the unverified planning envelope of 2 vCPUs, 4 GB RAM and 10 GB storage.
- Use GitHub Actions for builds, tests, benchmark smoke tests and release packaging.
- Preserve fixed-point arithmetic, deterministic ordering, seeded scenarios and bounded memory.
- Document concurrency memory ordering where atomics are used.
- Verify sample licenses; provide generated events when external data is unavailable.
## Evidence rules
- Separate historical reconstruction, synthetic markets and hypothetical order execution.
- Report parsing, matching and end-to-end simulation latency separately.
- Measure throughput, memory and deterministic state hashes under documented workloads.
- Label queue, latency and fill assumptions; report sensitivity and repeated-run variation.
- Registry status is planning, with no verified release.
## Key risks
- Replay data cannot establish actual fills for counterfactual orders.
- Lawful sample access and optional platform support remain to be verified.
## Open questions for the owner
- Which lawful market samples and matching semantics should the first release support?
- Which online CPU runner and fallback support native builds and Python packaging?
- Is the staged Electron terminal still useful for this project?
