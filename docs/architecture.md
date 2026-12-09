# Chronos: architecture (base version)

Dependencies point one way: `book` (C) <- `replay` (C++) <- `bindings` and `cli`. The Python package sits beside them and talks to the native engine only through the binding.

## Components
- `book` (C, `include/chronos/book.h`, `src/book.c`): opaque order book. Orders live in a pool indexed by id, price levels are sorted arrays, orders in a level are a FIFO linked list. Trades leave through a sink struct of function pointers. Stable state hash (FNV-1a 64 over little-endian integers).
- `replay` (C++, `include/chronos/`, `src/`): event log parsing, fill models, virtual strategy orders (`virtual_broker`), the replay loop and `Strategy` interface.
- `chronos_replay` (C++ CLI): replays a log without a strategy, prints event, trade and rejection counts and the book hash.
- `bindings` (pybind11, `bindings/module.cpp`): adapter that runs a replay with a Python callback. Never holds logic.
- `chronos` Python package (`src/chronos/`): generator, log IO, reference engine (book, broker, replay), strategies, comparison, CLI. The reference engine is the executable specification used for differential tests, not a performance path.

## Data
Log line: `ts_ns,kind,...` with kinds `A` (add limit: id, side, price, qty), `M` (market: id, side, qty), `I` (IOC: id, side, price, qty), `X` (cancel: id), `U` (modify: id, price, qty). Side is `B` or `S`. Timestamps never decrease.

## Replay rules shared by both engines
- Before each market event, pending strategy actions with arrival time at or before the event time are applied. The strategy is called after the event when the time passed the next decision time; zero-latency actions are applied right away.
- A virtual market or marketable limit walks at most 32 opposite levels without consuming them, filling at each level price. Unfilled market remainder is dropped; a limit remainder rests virtually behind the quantity at its price and an arrival sequence number.
- Mark price is the integer floor of the mid at the end, else the last trade price, else zero.
- State hash covers both sides best price first, each level in queue order, with id, price and quantity.

## Evidence labels
Every P&L number is simulated under assumed latency and queue rules. No timing is measured in this base.
