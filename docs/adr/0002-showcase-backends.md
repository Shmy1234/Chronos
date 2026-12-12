# 0002: Share replay policy across reference and native matching backends

Status: implemented.

## Decision

Complete scheduling, virtual fills, strategy API and reports in Python. Add an independent C++20 matching book behind a narrow pybind11 adapter. Select native automatically when built; retain explicit reference/native selection. Share scheduler/broker policy across matching backends. Tk and CLI share comparison reports.

## Consequences

Differential tests isolate matching. Both engines share scheduler behavior and load logs in memory.
