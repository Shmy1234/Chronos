import pytest
from hypothesis import given
from hypothesis import strategies as st

from chronos.reference_book import OrderBook
from chronos.types import BookConfig, Level, Mode, Order, Side, Status, Trade


def make_book(max_orders: int = 1000, max_levels: int = 64) -> OrderBook:
    return OrderBook(BookConfig(max_orders=max_orders, max_levels=max_levels))


def rest(book: OrderBook, order_id: int, side: Side, price: int, qty: int) -> list[Trade]:
    trades: list[Trade] = []
    assert book.submit(Order(order_id, side, price, qty), Mode.LIMIT, trades.append) is Status.OK
    return trades


def test_price_priority_then_time_priority() -> None:
    book = make_book()
    rest(book, 1, Side.SELL, 102, 5)
    rest(book, 2, Side.SELL, 101, 5)
    rest(book, 3, Side.SELL, 101, 5)
    trades = rest(book, 4, Side.BUY, 102, 12)
    assert [(t.maker_id, t.price, t.qty) for t in trades] == [(2, 101, 5), (3, 101, 5), (1, 102, 2)]
    assert book.best(Side.SELL) == Level(102, 3)
    assert book.best(Side.BUY) is None


def test_crossing_limit_rests_remainder_at_its_price() -> None:
    book = make_book()
    rest(book, 1, Side.SELL, 100, 3)
    trades = rest(book, 2, Side.BUY, 101, 5)
    assert [(t.price, t.qty) for t in trades] == [(100, 3)]
    assert book.best(Side.BUY) == Level(101, 2)
    assert book.best(Side.SELL) is None


def test_ioc_drops_remainder_and_market_takes_any_price() -> None:
    book = make_book()
    rest(book, 1, Side.SELL, 100, 2)
    rest(book, 2, Side.SELL, 110, 2)
    trades: list[Trade] = []
    book.submit(Order(3, Side.BUY, 105, 5), Mode.IOC, trades.append)
    assert [(t.price, t.qty) for t in trades] == [(100, 2)]
    assert book.best(Side.BUY) is None
    trades.clear()
    book.submit(Order(4, Side.BUY, 0, 9), Mode.MARKET, trades.append)
    assert [(t.price, t.qty) for t in trades] == [(110, 2)]
    assert book.best(Side.SELL) is None


def test_cancel_removes_order_and_unknown_is_rejected() -> None:
    book = make_book()
    rest(book, 1, Side.BUY, 100, 4)
    assert book.cancel(1) is Status.OK
    assert book.best(Side.BUY) is None
    assert book.cancel(1) is Status.UNKNOWN_ORDER


def test_modify_size_down_keeps_priority_size_up_loses_it() -> None:
    book = make_book()
    rest(book, 1, Side.BUY, 100, 5)
    rest(book, 2, Side.BUY, 100, 5)
    assert book.modify(1, 100, 3, lambda _: None) is Status.OK
    assert [oid for oid, _ in book.snapshot(Side.BUY)[0][1]] == [1, 2]
    assert book.modify(1, 100, 9, lambda _: None) is Status.OK
    assert book.snapshot(Side.BUY)[0][1] == [(2, 5), (1, 9)]
    assert book.best(Side.BUY) == Level(100, 14)


def test_modify_price_change_loses_priority_and_can_cross() -> None:
    book = make_book()
    rest(book, 1, Side.SELL, 105, 5)
    rest(book, 2, Side.BUY, 100, 5)
    trades: list[Trade] = []
    assert book.modify(2, 105, 5, trades.append) is Status.OK
    assert [(t.maker_id, t.qty) for t in trades] == [(1, 5)]
    assert book.best(Side.BUY) is None


@pytest.mark.parametrize(
    ("order", "expected"),
    [
        (Order(1, Side.BUY, 0, 5), Status.INVALID),
        (Order(1, Side.BUY, 5, 0), Status.INVALID),
        (Order(1000, Side.BUY, 5, 5), Status.ID_RANGE),
        (Order(7, Side.BUY, 5, 5), Status.DUPLICATE_ID),
    ],
)
def test_rejections(order: Order, expected: Status) -> None:
    book = make_book()
    rest(book, 7, Side.SELL, 500, 1)
    assert book.submit(order, Mode.LIMIT, lambda _: None) is expected


def test_level_capacity_rejects_new_level_only() -> None:
    book = make_book(max_levels=2)
    rest(book, 1, Side.BUY, 100, 1)
    rest(book, 2, Side.BUY, 99, 1)
    assert book.submit(Order(3, Side.BUY, 98, 1), Mode.LIMIT, lambda _: None) is Status.CAPACITY
    assert book.submit(Order(4, Side.BUY, 99, 1), Mode.LIMIT, lambda _: None) is Status.OK


def test_hash_depends_on_queue_order_and_quantity() -> None:
    first, second = make_book(), make_book()
    rest(first, 1, Side.BUY, 100, 1)
    rest(first, 2, Side.BUY, 100, 1)
    rest(second, 2, Side.BUY, 100, 1)
    rest(second, 1, Side.BUY, 100, 1)
    assert first.state_hash() != second.state_hash()
    assert make_book().state_hash() == make_book().state_hash()


def test_sell_side_price_time_priority_and_partial_sweep() -> None:
    book = make_book()
    rest(book, 1, Side.BUY, 99, 4)
    rest(book, 2, Side.BUY, 100, 3)
    rest(book, 3, Side.BUY, 100, 5)
    trades = rest(book, 4, Side.SELL, 99, 14)
    assert [(t.maker_id, t.price, t.qty, t.maker_side) for t in trades] == [
        (2, 100, 3, Side.BUY),
        (3, 100, 5, Side.BUY),
        (1, 99, 4, Side.BUY),
    ]
    assert book.best(Side.BUY) is None
    assert book.best(Side.SELL) == Level(99, 2)


def test_market_and_ioc_on_empty_or_non_crossing_book_never_rest() -> None:
    book = make_book()
    trades: list[Trade] = []
    assert book.submit(Order(1, Side.BUY, 0, 5), Mode.MARKET, trades.append) is Status.OK
    assert trades == []
    assert book.best(Side.BUY) is None
    rest(book, 2, Side.SELL, 105, 4)
    assert book.submit(Order(3, Side.BUY, 104, 4), Mode.IOC, trades.append) is Status.OK
    assert trades == []
    assert book.best(Side.BUY) is None
    assert book.best(Side.SELL) == Level(105, 4)


def test_order_id_bounds_and_reuse_after_cancel_or_fill() -> None:
    book = make_book(max_orders=10)
    assert book.submit(Order(-1, Side.BUY, 100, 1), Mode.LIMIT, lambda _: None) is Status.ID_RANGE
    assert book.submit(Order(10, Side.BUY, 100, 1), Mode.LIMIT, lambda _: None) is Status.ID_RANGE
    rest(book, 0, Side.BUY, 100, 2)
    rest(book, 9, Side.SELL, 101, 2)
    assert book.cancel(0) is Status.OK
    rest(book, 0, Side.BUY, 101, 2)
    assert book.best(Side.SELL) is None
    rest(book, 9, Side.SELL, 102, 3)
    assert book.best(Side.SELL) == Level(102, 3)


def test_modify_unknown_order_and_crossing_remainder_resting() -> None:
    book = make_book()
    assert book.modify(99, 100, 5, lambda _: None) is Status.UNKNOWN_ORDER
    rest(book, 1, Side.SELL, 102, 3)
    rest(book, 2, Side.BUY, 100, 2)
    trades: list[Trade] = []
    assert book.modify(2, 102, 7, trades.append) is Status.OK
    assert [(t.maker_id, t.price, t.qty) for t in trades] == [(1, 102, 3)]
    assert book.best(Side.SELL) is None
    assert book.best(Side.BUY) == Level(102, 4)


operations = st.lists(
    st.tuples(
        st.sampled_from(["add", "ioc", "market", "cancel", "modify"]),
        st.integers(min_value=1, max_value=30),
        st.sampled_from([Side.BUY, Side.SELL]),
        st.integers(min_value=95, max_value=105),
        st.integers(min_value=1, max_value=8),
    ),
    max_size=120,
)


def apply(book: OrderBook, op: tuple[str, int, Side, int, int], trades: list[Trade]) -> None:
    name, order_id, side, price, qty = op
    modes = {"add": Mode.LIMIT, "ioc": Mode.IOC, "market": Mode.MARKET}
    if name in modes:
        book.submit(Order(order_id, side, price, qty), modes[name], trades.append)
    elif name == "cancel":
        book.cancel(order_id)
    else:
        book.modify(order_id, price, qty, trades.append)


@given(operations)
def test_book_invariants_hold_for_random_operations(
    ops: list[tuple[str, int, Side, int, int]],
) -> None:
    book = make_book(max_orders=64)
    trades: list[Trade] = []
    for op in ops:
        apply(book, op, trades)
        bid, ask = book.best(Side.BUY), book.best(Side.SELL)
        assert bid is None or ask is None or bid.price < ask.price
        for side in (Side.BUY, Side.SELL):
            levels = book.depth(side, 100)
            prices = [level.price for level in levels]
            assert prices == sorted(prices, reverse=side is Side.BUY)
            for price, orders in book.snapshot(side):
                assert sum(qty for _, qty in orders) == next(
                    level.qty for level in levels if level.price == price
                )
                assert all(qty > 0 for _, qty in orders)
    assert all(trade.qty > 0 for trade in trades)
