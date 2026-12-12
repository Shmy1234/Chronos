import argparse
import json
from pathlib import Path

from chronos.desktop import launch
from chronos.generator import GeneratorConfig, generate
from chronos.log_io import read_log, write_log
from chronos.report import comparison_report


def positive(value: str) -> int:
    number = int(value)
    if number <= 0:
        raise argparse.ArgumentTypeError("must be a positive integer")
    return number


def parser() -> argparse.ArgumentParser:
    root = argparse.ArgumentParser(
        description="Deterministic replay and simulated fill sensitivity"
    )
    root.add_argument("command", choices=("generate", "compare", "demo", "desktop"))
    root.add_argument("--seed", type=int, default=7)
    root.add_argument("--events", type=positive, default=8_000)
    root.add_argument("--input", type=Path)
    root.add_argument("--engine", choices=("auto", "native", "reference"), default="auto")
    root.add_argument("--output", type=Path, default=Path("artifacts/demo.json"))
    return root


def main() -> None:
    root = parser()
    args = root.parse_args()
    if args.command == "compare" and args.input is None:
        root.error("compare requires --input")
    try:
        if args.command == "desktop":
            launch(args.input, args.engine)
            return
        events = (
            read_log(args.input.read_text(encoding="utf-8"))
            if args.input
            else generate(GeneratorConfig(args.seed, args.events))
        )
        args.output.parent.mkdir(parents=True, exist_ok=True)
        if args.command == "generate":
            args.output.write_text(write_log(events), encoding="utf-8")
        else:
            report = comparison_report(
                events, seed=None if args.input else args.seed, engine=args.engine
            )
            args.output.write_text(
                json.dumps(report, separators=(",", ":")) + "\n", encoding="utf-8"
            )
    except (OSError, ValueError) as error:
        root.exit(1, f"chronos: {error}\n")


if __name__ == "__main__":
    main()
