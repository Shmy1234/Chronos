import json
from decimal import ROUND_HALF_EVEN, Decimal
from itertools import zip_longest

Depth = list[tuple[int, int]]
Snapshot = tuple[Depth, Depth]


def _units(value: Decimal, scale: int) -> int:
    result = int((value * scale).to_integral_value(rounding=ROUND_HALF_EVEN))
    if not 0 < result <= 2**63 - 1:
        raise ValueError("invalid fixed-point value")
    return result


def _levels(entries: list[dict[str, Decimal]], *, bids: bool) -> Depth:
    levels = [(_units(e["price"], 100), _units(e["volume"], 100_000_000)) for e in entries]
    prices = [p for p, _ in levels]
    if prices != sorted(set(prices), reverse=bids):
        raise ValueError("duplicate or unordered price")
    return levels


def convert(line: str) -> Snapshot:
    row = json.loads(line, parse_float=Decimal, parse_int=Decimal)
    bids = _levels(row["bid"], bids=True)
    asks = _levels(row["ask"], bids=False)
    if bool(bids) != bool(asks) or (bids and bids[0][0] >= asks[0][0]):
        raise ValueError("one-sided or crossed snapshot")
    return bids, asks


def validate(expected: list[str], observed: list[str]) -> None:
    for index, (want, got) in enumerate(zip_longest(expected, observed, fillvalue=None)):
        if want != got:
            raise ValueError(f"record {index}: expected {want!r}, observed {got!r}")
