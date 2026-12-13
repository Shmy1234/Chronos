import argparse
import json
import sys
from pathlib import Path

from chronos.generator import GeneratorConfig, generate
from chronos.log_io import read_log
from chronos.report import comparison_report


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Chronos Tauri sidecar engine runner")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--events", type=int, default=2000)
    parser.add_argument("--input", type=Path, default=None)
    parser.add_argument("--engine", choices=("auto", "native", "reference"), default="auto")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    try:
        events = (
            read_log(args.input.read_text(encoding="utf-8"))
            if args.input
            else generate(GeneratorConfig(seed=args.seed, events=args.events))
        )
        report = comparison_report(
            events,
            seed=None if args.input else args.seed,
            engine=args.engine,
        )
        sys.stdout.write(json.dumps(report, separators=(",", ":")) + "\n")
        return 0
    except (OSError, ValueError) as exc:
        sys.stderr.write(f"chronos-sidecar: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
