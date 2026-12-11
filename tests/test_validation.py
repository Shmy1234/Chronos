import pytest

from chronos.generator import GeneratorConfig
from chronos.log_io import LogError, read_log
from chronos.model import ReplayConfig
from chronos.reference_book import OrderBook
from chronos.types import MAX_INTEGER, BookConfig, Level, Mode, Order, Side, Status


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


@pytest.mark.parametrize(
    ("max_orders", "max_levels"),
    [(0, 10), (-1, 10), (MAX_INTEGER + 1, 10), (10, 0), (10, -5)],
)
def test_book_config_rejects_invalid_capacities(max_orders: int, max_levels: int) -> None:
    with pytest.raises(ValueError, match="capacities"):
        BookConfig(max_orders=max_orders, max_levels=max_levels)


def test_modify_enforces_signed_64_bit_bounds_and_level_overflow() -> None:
    book = OrderBook(BookConfig())
    assert book.submit(Order(1, Side.BUY, 100, 5), Mode.LIMIT, lambda _: None) is Status.OK
    for price, qty in [(0, 5), (-1, 5), (MAX_INTEGER + 1, 5), (100, 0), (100, MAX_INTEGER + 1)]:
        assert book.modify(1, price, qty, lambda _: None) is Status.INVALID
    assert book.best(Side.BUY) == Level(100, 5)
    assert book.submit(Order(2, Side.BUY, 99, MAX_INTEGER), Mode.LIMIT, lambda _: None) is Status.OK
    assert book.modify(1, 99, 1, lambda _: None) is Status.INVALID
    assert book.best(Side.BUY) == Level(99, MAX_INTEGER)


def test_market_order_validates_quantity_and_signed_bounds() -> None:
    book = OrderBook(BookConfig())
    assert book.submit(Order(1, Side.BUY, 0, 1), Mode.MARKET, lambda _: None) is Status.OK
    assert book.submit(Order(2, Side.BUY, 0, 0), Mode.MARKET, lambda _: None) is Status.INVALID
    assert (
        book.submit(Order(3, Side.BUY, 0, MAX_INTEGER + 1), Mode.MARKET, lambda _: None)
        is Status.INVALID
    )
    assert (
        book.submit(Order(4, Side.BUY, MAX_INTEGER + 1, 1), Mode.MARKET, lambda _: None)
        is Status.INVALID
    )
