import pytest

from chronos.log_io import LogError, read_log, required_capacity, write_log
from chronos.types import MAX_INTEGER, Event, Kind, Side

EVENTS = [
    Event(10, Kind.ADD, 1, Side.BUY, 10_000, 5),
    Event(20, Kind.ADD, 2, Side.SELL, 10_002, 7),
    Event(30, Kind.MARKET, 3, Side.BUY, 0, 2),
    Event(40, Kind.IOC, 4, Side.SELL, 9_999, 1),
    Event(50, Kind.MODIFY, 1, Side.BUY, 10_001, 6),
    Event(60, Kind.CANCEL, 2),
]


def test_round_trip_preserves_events() -> None:
    assert read_log(write_log(EVENTS)) == EVENTS


def test_text_format_is_stable() -> None:
    assert write_log(EVENTS).splitlines() == [
        "10,A,1,B,10000,5",
        "20,A,2,S,10002,7",
        "30,M,3,B,2",
        "40,I,4,S,9999,1",
        "50,U,1,10001,6",
        "60,X,2",
    ]


@pytest.mark.parametrize("line", ["1,Z,1", "1,A,1,Q,5,5", "1,A,1,B,5", "x,A,1,B,5,5", "1,X"])
def test_bad_lines_are_rejected(line: str) -> None:
    with pytest.raises(LogError):
        read_log(line + "\n")


def test_backwards_time_is_rejected() -> None:
    with pytest.raises(LogError):
        read_log("5,X,1\n4,X,2\n")


def test_required_capacity_is_one_past_largest_id() -> None:
    assert required_capacity(EVENTS) == 5
    assert required_capacity([]) == 1


def test_empty_lines_parse_cleanly_and_whitespace_line_fails() -> None:
    assert read_log("") == []
    assert read_log("\n\n") == []
    padded = "\n10,A,1,B,100,2\n\n20,X,1\n"
    assert read_log(padded) == [
        Event(10, Kind.ADD, 1, Side.BUY, 100, 2),
        Event(20, Kind.CANCEL, 1),
    ]
    with pytest.raises(LogError):
        read_log("  \n")


@pytest.mark.parametrize(
    "line",
    [
        f"{MAX_INTEGER + 1},X,1",
        "10,M,1,B,5,extra",
        "10,M,1,B",
        "10,I,1,S,100",
        "10,U,1,100",
        "10,U,1,100,5,extra",
        "10,A,bad,B,100,5",
        "10,A,1,B,100,bad",
    ],
)
def test_overflow_timestamp_and_malformed_record_variants_fail(line: str) -> None:
    with pytest.raises(LogError):
        read_log(line + "\n")
