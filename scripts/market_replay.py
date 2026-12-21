import hashlib
import json
import math
import re
import subprocess
import sys
from pathlib import Path
from time import perf_counter_ns, process_time_ns
from zipfile import ZipFile

from chronos.market_replay import Snapshot, convert, validate

DIGEST = "9607f27bc61ac7912cf29ff244f088b3507c3b2238a9cb8204ad24f158b7bbac"
MEMBER = "Bequant-BTC-USDT-20220101-000000.ndjson"


def read_sample(path: Path) -> list[Snapshot]:
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError("unexpected Zenodo archive")
    with ZipFile(path) as archive:
        rows = [convert(line.decode()) for line in archive.open(MEMBER)]
    frames = [row for row in rows if row[0]]
    if (
        len(rows) != 744
        or len(frames) != 740
        or any(len(side) != 20 for frame in frames for side in frame)
    ):
        raise ValueError("unexpected coverage")
    return frames


def depth(frame: Snapshot) -> list[str]:
    return [f"depth {side} {p} {q}" for side, levels in enumerate(frame) for p, q in levels]


def reference(frame: Snapshot, maker: int, size: int) -> list[str]:
    trace = depth(frame)
    remaining = (frame[0].copy(), frame[1].copy())
    levels = remaining[maker]
    offset = len(frame[0]) if maker else 0
    for index, (price, qty) in enumerate(frame[maker], offset):
        take = min(qty, size)
        trace.append(f"fill {price} {take} {index} {index + 1} {maker}")
        size -= take
        if take == qty:
            levels.pop(0)
        else:
            levels[0] = price, qty - take
        if not size:
            break
    return [*trace, *depth(remaining), "end"]


def validate_metrics(metrics: str, frames: list[Snapshot]) -> None:
    lines = metrics.removesuffix("\n").split("\n")
    if len(lines) != 9:
        raise ValueError("expected nine metrics records")
    number = r"([0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)"
    for index, line in enumerate(lines[:7], 1):
        match = re.fullmatch(f"run {index} wall_ns/event {number} cpu_ns/event {number}", line)
        if not match or not all(math.isfinite(float(value)) for value in match.groups()):
            raise ValueError(f"invalid metrics for run {index}")
    levels = sum(len(side) for frame in frames for side in frame)
    for line, name, count in zip(lines[7:], ("rest", "market"), (levels, len(frames)), strict=True):
        match = re.fullmatch(f"{name} n {5 * count} p99_ns ([0-9]+)", line)
        if not match or len(match[1]) > 19 or int(match[1]) > 2**63 - 1:
            raise ValueError(f"invalid {name} metrics")


def run(executable: str, frames: list[Snapshot], smoke: bool) -> None:
    tape = []
    expected = []
    for index, frame in enumerate(frames):
        maker = index % 2
        levels = frame[maker]
        size = levels[0][1] + (levels[1][1] + 1) // 2
        tape.append(f"{len(levels)} {maker} {size}")
        tape.extend(f"{p} {q}" for side in frame for p, q in side)
        expected.extend(reference(frame, maker, size))
    output = subprocess.run(
        [str(Path(executable).resolve()), "check" if smoke else "bench"],
        input="\n".join(tape) + "\n",
        capture_output=True,
        text=True,
        check=False,
    )
    if output.returncode:
        raise RuntimeError(output.stderr or output.returncode)
    trace, marker, metrics = output.stdout.partition("metrics\n")
    validate(expected, trace.splitlines())
    if not marker:
        raise ValueError("missing metrics boundary")
    if not smoke:
        validate_metrics(metrics, frames)
    print(f"checked {len(frames)} snapshots, {len(expected)} records")
    print(metrics, end="")


def main() -> None:
    if sys.argv[2] == "--smoke":
        frame = ([(100, 5), (99, 3)], [(101, 2), (102, 6)])
        run(sys.argv[1], [frame, frame], True)
        return
    wall, cpu = perf_counter_ns(), process_time_ns()
    frames = read_sample(Path(sys.argv[2]))
    print(
        json.dumps(
            {"parse_wall_ns": perf_counter_ns() - wall, "parse_cpu_ns": process_time_ns() - cpu}
        )
    )
    run(sys.argv[1], frames, False)


if __name__ == "__main__":
    main()
