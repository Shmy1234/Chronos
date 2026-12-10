import argparse
import json
import platform
from collections.abc import Callable
from pathlib import Path
from statistics import median
from time import perf_counter_ns
from typing import TypedDict

from chronos.generator import GeneratorConfig, generate
from chronos.log_io import read_log, required_capacity, write_log
from chronos.model import OPTIMISTIC, ReplayConfig
from chronos.reference_replay import replay
from chronos.strategy import PassiveQuoter
from chronos.types import BookConfig


class Timing(TypedDict):
    classification: str
    samples_ns: list[int]
    median_ns: int
    min_ns: int
    max_ns: int


def measure(operation: Callable[[], object], repeats: int) -> Timing:
    operation()
    samples = []
    for _ in range(repeats):
        start = perf_counter_ns()
        operation()
        samples.append(perf_counter_ns() - start)
    return Timing(
        classification="measured",
        samples_ns=samples,
        median_ns=int(median(samples)),
        min_ns=min(samples),
        max_ns=max(samples),
    )


def main() -> None:
    parser = argparse.ArgumentParser(description="Measure parsing and replay separately")
    parser.add_argument("--events", type=int, default=8_000)
    parser.add_argument("--repeats", type=int, default=5)
    parser.add_argument("--output", type=Path, default=Path("results/benchmark.json"))
    args = parser.parse_args()
    if args.repeats <= 0 or args.events <= 0:
        parser.error("events and repeats must be positive")
    events = generate(GeneratorConfig(seed=7, events=args.events))
    text = write_log(events)
    config = ReplayConfig(BookConfig(max_orders=required_capacity(events)), engine="reference")
    timings = {
        "parse": measure(lambda: read_log(text), args.repeats),
        "matching_replay": measure(lambda: replay(events, config, OPTIMISTIC), args.repeats),
        "end_to_end_one_model": measure(
            lambda: replay(read_log(text), config, OPTIMISTIC, PassiveQuoter()), args.repeats
        ),
    }
    results = {
        "classification": "measured",
        "engine": "reference",
        "events": args.events,
        "python": platform.python_version(),
        "platform": platform.platform(),
        **timings,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    args.output.with_suffix(".md").write_text(
        "# Measured Python reference timings\n\n"
        + f"{args.events} synthetic events; {args.repeats} samples after warmup; "
        + f"Python {platform.python_version()} on {platform.platform()}.\n\n"
        + "| Stage | Median (ns), measured |\n| --- | ---: |\n"
        + "\n".join(f"| {name} | {timing['median_ns']} |" for name, timing in timings.items())
        + "\n\nMatching replay excludes parsing and strategy. End to end includes parsing and "
        + "one optimistic strategy run, excluding report rendering. Not exchange latency.\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
