import pytest

from chronos.generator import GeneratorConfig
from chronos.log_io import LogError, read_log
from chronos.model import ReplayConfig
from chronos.reference_book import OrderBook
from chronos.types import BookConfig, Mode, Order, Side, Status


@pytest.mark.parametrize("line", ["0,X,1,extra", "0,A,1,B,100,2,extra", "-1,X,1"])
def test_invalid_log_structure_is_rejected(line: str) -> None:
    with pytest.raises(LogError):
        read_log(line)


def test_quantities_and_prices_stay_in_signed_64_bit_range() -> None:
    book = OrderBook(BookConfig())
    for order in [Order(1, Side.BUY, 1 << 63, 1), Order(2, Side.BUY, 100, 1 << 63)]:
        assert book.submit(order, Mode.LIMIT, lambda _: None) is Status.INVALID
    assert book.best(Side.BUY) is None


def test_invalid_generator_and_replay_settings_fail_fast() -> None:
    with pytest.raises(ValueError, match="generator"):
        GeneratorConfig(seed=1, events=1, base_rate=0)
    with pytest.raises(ValueError, match="decision"):
        ReplayConfig(BookConfig(), decision_interval_ns=0)


def test_aggregate_level_quantity_cannot_overflow_signed_integer() -> None:
    book = OrderBook(BookConfig())
    assert (
        book.submit(Order(1, Side.BUY, 100, (1 << 63) - 1), Mode.LIMIT, lambda _: None) is Status.OK
    )
    assert book.submit(Order(2, Side.BUY, 100, 1), Mode.LIMIT, lambda _: None) is Status.INVALID
