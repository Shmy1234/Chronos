import argparse
import json
from pathlib import Path
from typing import TypedDict

from chronos.generator import GeneratorConfig, generate
from chronos.log_io import required_capacity
from chronos.model import FILL_MODELS, ReplayConfig
from chronos.reference_replay import replay
from chronos.report import ModelSummary, summarize
from chronos.strategy import PassiveQuoter
from chronos.types import BookConfig


class EvaluationRun(TypedDict):
    seed: int
    models: list[ModelSummary]


def evaluate(seed: int, events: int) -> list[ModelSummary]:
    log = generate(GeneratorConfig(seed=seed, events=events))
    config = ReplayConfig(BookConfig(max_orders=required_capacity(log)), engine="reference")
    return [summarize(replay(log, config, model, PassiveQuoter()), model) for model in FILL_MODELS]


def main() -> None:
    parser = argparse.ArgumentParser(description="Reproduce the synthetic multi-seed evaluation")
    parser.add_argument("--events", type=int, default=20_000)
    parser.add_argument("--output", type=Path, default=Path("results/evaluation.json"))
    args = parser.parse_args()
    runs = [EvaluationRun(seed=seed, models=evaluate(seed, args.events)) for seed in range(1, 9)]
    document = {
        "classification": "simulated",
        "engine": "reference",
        "events_per_seed": args.events,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps({**document, "runs": runs}, indent=2) + "\n", encoding="utf-8"
    )
    rows = [
        "| Seed | Optimistic | Realistic | Pessimistic | Opt - pess |",
        "| --- | ---: | ---: | ---: | ---: |",
    ]
    for run in runs:
        models = run["models"]
        values = [model["pnl"] for model in models]
        rows.append(
            f"| {run['seed']} | {values[0]} | {values[1]} | {values[2]} | {values[0] - values[2]} |"
        )
    args.output.with_suffix(".md").write_text(
        f"# Simulated P&L (ticks x lots), {args.events} synthetic events per seed\n\n"
        + "\n".join(rows)
        + "\n\nLatency assumptions: 0 / 100 / 500 us modeled. No fees or market impact.\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()
