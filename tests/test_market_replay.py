import pytest

from chronos.market_replay import convert, validate

ROW = (
    '{"timestamp":"2022-01-01 00:00:00"'
    ',"bid":[{"price":1.015,"volume":0.000000015}]'
    ',"ask":[{"price":1.03,"volume":1}]}'
)


def test_fixed_point_and_missing_hours() -> None:
    assert convert(ROW) == ([(102, 2)], [(103, 100000000)])
    assert convert('{"bid":[],"ask":[]}') == ([], [])


@pytest.mark.parametrize(
    "row",
    [ROW.replace("1.03", "1.02"), ROW.replace("1.015", "-1"), ROW.replace("0.000000015", "0")],
)
def test_bad_levels(row: str) -> None:
    with pytest.raises(ValueError, match="invalid|crossed"):
        convert(row)


def test_detect_native_discrepancy() -> None:
    expected = ["depth 0 102 2", "fill 103 1 1 2 1"]
    validate(expected, expected)
    for observed in [
        expected[:1],
        expected[::-1],
        [*expected, "extra"],
        [expected[0], "fill 103 2 1 2 1"],
    ]:
        with pytest.raises(ValueError, match="record"):
            validate(expected, observed)
