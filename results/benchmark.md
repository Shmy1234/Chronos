# Measured Python reference timings

8000 synthetic events; 5 samples after warmup; Python 3.11.9 on Windows-10-10.0.26300-SP0.

| Stage | Median (ns), measured |
| --- | ---: |
| parse | 21939000 |
| matching_replay | 30446000 |
| end_to_end_one_model | 101443600 |

Matching replay excludes parsing and strategy. End to end includes parsing and one optimistic strategy run, excluding report rendering. Not exchange latency.
