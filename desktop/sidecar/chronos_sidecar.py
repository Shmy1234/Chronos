import argparse
import json
import sys
from pathlib import Path

from chronos.desktop import MAX_DESKTOP_EVENTS, desktop_report
from chronos.generator import GeneratorConfig, generate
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
        if args.input:
            report = desktop_report(args.input, args.engine)
        else:
            if not 0 < args.events <= MAX_DESKTOP_EVENTS:
                raise ValueError("Choose between 1 and 100,000 events.")
            events = generate(GeneratorConfig(seed=args.seed, events=args.events))
            report = comparison_report(events, seed=args.seed, engine=args.engine)
        sys.stdout.write(json.dumps(report, separators=(",", ":")) + "\n")
        return 0
    except (OSError, ValueError) as exc:
        sys.stderr.write(f"chronos-sidecar: {exc}\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
