from bisect import insort
from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass

from chronos.hashing import StateHasher
from chronos.types import MAX_INTEGER, BookConfig, Level, Mode, Order, Side, Status, Trade, opposite

TradeSink = Callable[[Trade], None]
SideSnapshot = list[tuple[int, list[tuple[int, int]]]]


@dataclass(slots=True)
class _Resting:
    order_id: int
    side: Side
    price: int
    qty: int
    seq: int


class OrderBook:
    def __init__(self, config: BookConfig) -> None:
        self._config = config
        self._orders: dict[int, _Resting] = {}
        self._queues: dict[Side, dict[int, OrderedDict[int, None]]] = {Side.BUY: {}, Side.SELL: {}}
        self._totals: dict[Side, dict[int, int]] = {Side.BUY: {}, Side.SELL: {}}
        self._keys: dict[Side, list[int]] = {Side.BUY: [], Side.SELL: []}
        self._next_seq = 1

    @property
    def next_seq(self) -> int:
        return self._next_seq

    def submit(self, order: Order, mode: Mode, on_trade: TradeSink) -> Status:
        status = self._validate(order, mode)
        if status is not Status.OK:
            return status
        remaining = self._match(order, mode, on_trade)
        if remaining == 0 or mode is not Mode.LIMIT:
            return Status.OK
        return self._rest(Order(order.order_id, order.side, order.price, remaining))

    def cancel(self, order_id: int) -> Status:
        resting = self._orders.get(order_id)
        if resting is None:
            return Status.UNKNOWN_ORDER
        self._remove(resting)
        return Status.OK

    def modify(self, order_id: int, price: int, qty: int, on_trade: TradeSink) -> Status:
        resting = self._orders.get(order_id)
        if resting is None:
            return Status.UNKNOWN_ORDER
        if not 0 < price <= MAX_INTEGER or not 0 < qty <= MAX_INTEGER:
            return Status.INVALID
        if price == resting.price and qty <= resting.qty:
            self._totals[resting.side][price] -= resting.qty - qty
            resting.qty = qty
            return Status.OK
        side = resting.side
        self._remove(resting)
        return self.submit(Order(order_id, side, price, qty), Mode.LIMIT, on_trade)

    def best(self, side: Side) -> Level | None:
        levels = self.depth(side, 1)
        return levels[0] if levels else None

    def depth(self, side: Side, max_levels: int) -> list[Level]:
        keys = self._keys[side][:max_levels]
        prices = [self._price_of(side, key) for key in keys]
        return [Level(price, self._totals[side][price]) for price in prices]

    def qty_at(self, side: Side, price: int) -> int:
        return self._totals[side].get(price, 0)

    def snapshot(self, side: Side) -> SideSnapshot:
        result: SideSnapshot = []
        for key in self._keys[side]:
            price = self._price_of(side, key)
            queue = self._queues[side][price]
            result.append((price, [(oid, self._orders[oid].qty) for oid in queue]))
        return result

    def state_hash(self) -> int:
        hasher = StateHasher()
        for side in (Side.BUY, Side.SELL):
            hasher.add(int(side))
            snapshot = self.snapshot(side)
            hasher.add(sum(len(orders) for _, orders in snapshot))
            for price, orders in snapshot:
                for order_id, qty in orders:
                    hasher.add(order_id)
                    hasher.add(price)
                    hasher.add(qty)
        return hasher.digest

    def _validate(self, order: Order, mode: Mode) -> Status:
        if order.qty > MAX_INTEGER or order.price > MAX_INTEGER:
            return Status.INVALID
        if order.qty <= 0 or (mode is not Mode.MARKET and order.price <= 0):
            return Status.INVALID
        if not 0 <= order.order_id < self._config.max_orders:
            return Status.ID_RANGE
        if order.order_id in self._orders:
            return Status.DUPLICATE_ID
        return Status.OK

    def _match(self, order: Order, mode: Mode, on_trade: TradeSink) -> int:
        remaining = order.qty
        opposing = opposite(order.side)
        while remaining > 0 and self._keys[opposing]:
            price = self._price_of(opposing, self._keys[opposing][0])
            if mode is not Mode.MARKET and not _crosses(order, price):
                break
            maker = self._orders[next(iter(self._queues[opposing][price]))]
            traded = min(remaining, maker.qty)
            on_trade(Trade(price, traded, maker.order_id, maker.seq, maker.side))
            remaining -= traded
            self._reduce_head(maker, traded)
        return remaining

    def _reduce_head(self, maker: _Resting, traded: int) -> None:
        self._totals[maker.side][maker.price] -= traded
        maker.qty -= traded
        if maker.qty == 0:
            self._remove(maker)

    def _rest(self, order: Order) -> Status:
        side = order.side
        if self.qty_at(side, order.price) > MAX_INTEGER - order.qty:
            return Status.INVALID
        if order.price not in self._queues[side]:
            if len(self._keys[side]) >= self._config.max_levels:
                return Status.CAPACITY
            self._queues[side][order.price] = OrderedDict()
            self._totals[side][order.price] = 0
            insort(self._keys[side], self._key_of(side, order.price))
        resting = _Resting(order.order_id, side, order.price, order.qty, self._next_seq)
        self._next_seq += 1
        self._orders[order.order_id] = resting
        self._queues[side][order.price][order.order_id] = None
        self._totals[side][order.price] += order.qty
        return Status.OK

    def _remove(self, resting: _Resting) -> None:
        side, price = resting.side, resting.price
        del self._queues[side][price][resting.order_id]
        self._totals[side][price] -= resting.qty
        del self._orders[resting.order_id]
        if not self._queues[side][price]:
            del self._queues[side][price]
            del self._totals[side][price]
            self._keys[side].remove(self._key_of(side, price))

    @staticmethod
    def _key_of(side: Side, price: int) -> int:
        return -price if side is Side.BUY else price

    @staticmethod
    def _price_of(side: Side, key: int) -> int:
        return -key if side is Side.BUY else key


def _crosses(order: Order, resting_price: int) -> bool:
    if order.side is Side.BUY:
        return resting_price <= order.price
    return resting_price >= order.price
