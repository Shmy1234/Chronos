# Video notes

## Demo command

```sh
npm run demo
```

Opens http://127.0.0.1:5173 with the bundled seed 7 report (8,000 synthetic events). In PowerShell with restricted scripts, use `npm.cmd run demo`.

## Click path

1. Land on the replay console at the final frame. Read the three model cards left to right.
2. Press **Restart replay**, then **Play replay** (`Space`). Depth, tape, chart cursor and cards move together.
3. Pause, then press **First sampled difference** under the chart. The cursor jumps to event 40.
4. Press `1`, `2`, `3` to switch the execution lens and compare queue rule, latency, fills and position.
5. Open **Methodology** for how the three fill models differ. The README architecture diagram covers the pipeline from generator to dashboard.

## Numbers to show

| Number | Label | Source |
| --- | --- | --- |
| P&L +248 / -627 / -1,055 ticks x lots for Optimistic / Realistic / Pessimistic | Simulated | [demo.json](../dashboard/public/demo.json), `npm run demo -- --generate-only` |
| Fills 943 / 187 / 348 | Simulated | Same report |
| Latency 0 / 100 / 500 us | Modeled, not measured | Same report |
| Market hash `35453dae3e299dd9` agrees for all three models | Deterministic replay check | Same report |
| Optimistic minus Pessimistic is positive on all 8 seeds, from 3,162 to 6,091 ticks x lots | Simulated, 20,000 synthetic events per seed | [results/evaluation.md](../results/evaluation.md), `python -m chronos.evaluate` |

## Highlight

At event 40 (1.504 ms simulated) Optimistic already has 1 fill and a -2 lot position while Realistic and Pessimistic are flat. All three P&L lines still read 0, so the chart alone hides the difference. The cards show it, and the market hash shows the market itself is identical. Same events, same strategy: only the fill assumption changed.
