# 0002: Share replay policy across reference and native matching backends

Status: implemented for the showcase; native build pending Linux verification.

## Context

The draft planned a C book, C++ replay and Electron terminal. The finish brief prioritizes a one-command workflow and permits a results dashboard for systems projects. The starting branch provides a Python reference book and generator, with no native compiler on this host.

## Decision

Complete scheduling, virtual fills, strategy API and reports in Python. Add an independent C++20 matching book behind a narrow pybind11 adapter. Select native automatically when built; retain explicit reference/native selection. Share scheduler/broker policy across matching backends. Deliver React, Vite and TypeScript over generated JSON.

The Python runtime stays standard-library only. Native builds add pinned pybind11 to development requirements. React and React DOM are frontend runtime dependencies; Vite, TypeScript, Playwright, axe and Prettier are development tools pinned in the root lockfile. Native semantic controls avoid adding a component framework for this surface.

## Consequences

The demo needs no compiler, desktop shell or Python package download. Differential tests isolate matching and do not establish independent scheduler correctness. The map-based book has no allocation or performance claim. Logs are loaded in memory. Electron and exchange feeds are deferred.

Native build and cross-platform parity require CI evidence. The spec remains draft and owner acceptance is still needed. The showcase does not claim the entire first-release scope is complete.
