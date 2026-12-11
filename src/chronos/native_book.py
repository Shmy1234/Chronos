from importlib import import_module
from typing import TYPE_CHECKING, cast

from chronos.reference_book import TradeSink
from chronos.types import MAX_INTEGER, BookConfig, Level, Mode, Order, Side, Status, Trade

if TYPE_CHECKING:
    from chronos._chronos_native import Book


class NativeBook:
    def __init__(self, config: BookConfig) -> None:
        self._config = config
        binding = import_module("chronos._chronos_native")
        self._book = cast("Book", binding.Book(config.max_orders, config.max_levels))

    @property
    def next_seq(self) -> int:
        return self._book.next_seq

    def submit(self, order: Order, mode: Mode, on_trade: TradeSink) -> Status:
        if not 0 < order.qty <= MAX_INTEGER or not 0 <= order.price <= MAX_INTEGER:
            return Status.INVALID
        if not 0 <= order.order_id < self._config.max_orders:
            return Status.ID_RANGE
        result = self._book.submit(
            order.order_id, int(order.side), order.price, order.qty, int(mode)
        )
        return self._dispatch(result, on_trade)

    def cancel(self, order_id: int) -> Status:
        if not 0 <= order_id < self._config.max_orders:
            return Status.UNKNOWN_ORDER
        return Status(self._book.cancel(order_id))

    def modify(self, order_id: int, price: int, qty: int, on_trade: TradeSink) -> Status:
        if not 0 <= order_id < self._config.max_orders:
            return Status.UNKNOWN_ORDER
        if not 0 < price <= MAX_INTEGER or not 0 < qty <= MAX_INTEGER:
            return Status.INVALID
        return self._dispatch(self._book.modify(order_id, price, qty), on_trade)

    def best(self, side: Side) -> Level | None:
        levels = self.depth(side, 1)
        return levels[0] if levels else None

    def depth(self, side: Side, max_levels: int) -> list[Level]:
        return [Level(price, qty) for price, qty in self._book.depth(int(side), max_levels)]

    def qty_at(self, side: Side, price: int) -> int:
        return self._book.qty_at(int(side), price)

    def state_hash(self) -> int:
        return self._book.state_hash()

    @staticmethod
    def _dispatch(
        result: tuple[int, list[tuple[int, int, int, int, int]]], on_trade: TradeSink
    ) -> Status:
        status, trades = result
        for price, qty, maker_id, maker_seq, maker_side in trades:
            on_trade(Trade(price, qty, maker_id, maker_seq, Side(maker_side)))
        return Status(status)
