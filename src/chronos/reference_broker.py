from collections import deque
from collections.abc import Iterable
from dataclasses import dataclass

from chronos.book_port import BookPort
from chronos.model import Action, ActionKind, Fill, FillModel, QueueRule
from chronos.types import Side, Trade, opposite


@dataclass(slots=True)
class _Virtual:
    side: Side
    price: int
    qty: int
    seq: int
    ahead: int


@dataclass(frozen=True, slots=True)
class _Pending:
    arrival_ns: int
    action: Action


class VirtualBroker:
    def __init__(self, model: FillModel, max_depth: int) -> None:
        self._model = model
        self._max_depth = max_depth
        self._pending: deque[_Pending] = deque()
        self._resting: list[_Virtual] = []
        self.fills: list[Fill] = []
        self.position = 0
        self.cash = 0

    @property
    def open_orders(self) -> int:
        return len(self._pending) + len(self._resting)

    def submit(self, actions: Iterable[Action], decision_ns: int) -> None:
        arrival_ns = decision_ns + self._model.latency_ns
        self._pending.extend(_Pending(arrival_ns, action) for action in actions)

    def apply_arrivals(self, book: BookPort, upto_ns: int) -> None:
        while self._pending and self._pending[0].arrival_ns <= upto_ns:
            pending = self._pending.popleft()
            self._arrive(book, pending.action, pending.arrival_ns)

    def on_trade(self, trade: Trade, ts_ns: int) -> None:
        survivors: list[_Virtual] = []
        for order in self._resting:
            filled = self._fill_from_trade(order, trade) if order.side is trade.maker_side else 0
            if filled > 0:
                self._record(ts_ns, order.side, order.price, filled)
                order.qty -= filled
            if order.qty > 0:
                survivors.append(order)
        self._resting = survivors

    def _arrive(self, book: BookPort, action: Action, ts_ns: int) -> None:
        if action.kind is ActionKind.CANCEL_ALL:
            self._resting.clear()
        elif action.qty > 0 and action.kind is ActionKind.MARKET:
            self._take(book, action, ts_ns)
        elif action.qty > 0 and action.price > 0:
            self._arrive_limit(book, action, ts_ns)

    def _arrive_limit(self, book: BookPort, action: Action, ts_ns: int) -> None:
        remaining = self._take(book, action, ts_ns)
        if remaining > 0:
            ahead = book.qty_at(action.side, action.price)
            self._resting.append(
                _Virtual(action.side, action.price, remaining, book.next_seq, ahead)
            )

    def _take(self, book: BookPort, action: Action, ts_ns: int) -> int:
        remaining = action.qty
        for level in book.depth(opposite(action.side), self._max_depth):
            if remaining == 0 or not self._within_limit(action, level.price):
                break
            traded = min(remaining, level.qty)
            self._record(ts_ns, action.side, level.price, traded)
            remaining -= traded
        return remaining

    @staticmethod
    def _within_limit(action: Action, level_price: int) -> bool:
        if action.kind is ActionKind.MARKET:
            return True
        if action.side is Side.BUY:
            return level_price <= action.price
        return level_price >= action.price

    def _fill_from_trade(self, order: _Virtual, trade: Trade) -> int:
        if order.side is Side.BUY:
            through, at = trade.price < order.price, trade.price == order.price
        else:
            through, at = trade.price > order.price, trade.price == order.price
        if through:
            return min(trade.qty, order.qty)
        if not at:
            return 0
        return min(self._available_at_price(order, trade), order.qty)

    def _available_at_price(self, order: _Virtual, trade: Trade) -> int:
        rule = self._model.queue_rule
        if rule is QueueRule.IGNORE:
            return trade.qty
        if rule is QueueRule.EXACT:
            return trade.qty if trade.maker_seq >= order.seq else 0
        absorbed = min(trade.qty, order.ahead)
        order.ahead -= absorbed
        return trade.qty - absorbed

    def _record(self, ts_ns: int, side: Side, price: int, qty: int) -> None:
        self.fills.append(Fill(ts_ns, side, price, qty))
        signed = qty if side is Side.BUY else -qty
        self.position += signed
        self.cash -= signed * price
