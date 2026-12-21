import subprocess
from unittest.mock import patch

import pytest
from scripts.market_replay import reference, run

FRAME = ([(100, 5), (99, 3)], [(101, 2), (102, 6)])
TRACE = "\n".join(reference(FRAME, 0, 7)) + "\nmetrics\n"
RUNS = [f"run {i} wall_ns/event 2.5e+02 cpu_ns/event 0" for i in range(1, 8)]
REPORT = [*RUNS, "rest n 20 p99_ns 600", "market n 5 p99_ns 0"]


def replay(lines: list[str], *, smoke: bool = False) -> None:
    output = TRACE + "".join(f"{line}\n" for line in lines)
    with patch("subprocess.run", return_value=subprocess.CompletedProcess([], 0, output)):
        run("replay", [FRAME], smoke)


def test_valid_report_and_untimed_check() -> None:
    replay(REPORT)
    replay([], smoke=True)


@pytest.mark.parametrize(
    "lines",
    [
        [],
        RUNS,
        [RUNS[0].replace("wall_ns/event", "wall_ms"), *REPORT[1:]],
        [*REPORT[:-1], "market n 5 p99_ns 9223372036854775808"],
        REPORT[:-1],
        REPORT[1:],
        [RUNS[1], *REPORT[1:]],
        [RUNS[1], RUNS[0], *REPORT[2:]],
        [*RUNS, REPORT[-1], REPORT[-2]],
        [*REPORT, REPORT[-1]],
        [*REPORT, ""],
        [*RUNS, "rest n 19 p99_ns 600", REPORT[-1]],
        [*REPORT[:-1], "market n 6 p99_ns 0"],
        [*REPORT[:-1], "market n 5 p99_ns -1"],
        [*REPORT[:-1], "market n 5 p99_ns 3.5"],
        [*REPORT[:-1], "market n 5 p99_ns nan"],
        [*REPORT[:-1], REPORT[-2]],
    ],
)
def test_reject_incomplete_or_invalid_report(lines: list[str]) -> None:
    with pytest.raises(ValueError, match="metrics"):
        replay(lines)


@pytest.mark.parametrize("field", ["2.5e+02", " 0"])
@pytest.mark.parametrize("bad", ["nan", "inf", "1e999", "-1", "1_2", "oops", ""])
def test_invalid_run(field: str, bad: str) -> None:
    with pytest.raises(ValueError, match="metrics"):
        replay([RUNS[0].replace(field, " " + bad if field == " 0" else bad), *REPORT[1:]])
