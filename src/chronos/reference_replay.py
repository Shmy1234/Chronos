from collections.abc import Callable, Sequence

from chronos.engine import create_book
from chronos.model import FillModel, ReplayConfig, ReplayFrame, ReplayResult, Strategy, Tick
from chronos.reference_broker import VirtualBroker
from chronos.types import MAX_INTEGER, Event, Kind, Mode, Order, Side, Status, Trade

EVENT_MODES = {Kind.ADD: Mode.LIMIT, Kind.IOC: Mode.IOC, Kind.MARKET: Mode.MARKET}


class _Replay:
    def __init__(self, config: ReplayConfig, model: FillModel, strategy: Strategy | None) -> None:
        self._config = config
        self._strategy = strategy
        self._book = create_book(config.book, config.engine)
        self._broker = VirtualBroker(model, config.max_depth)
        self._ts_ns = 0
        self._next_decision_ns = 0
        self._rejected = 0
        self._trades = 0
        self._decisions = 0
        self._last_trade_px = 0
        self._tape: list[Trade] = []

    def run(
        self, events: Sequence[Event], observer: Callable[[ReplayFrame], None] | None = None
    ) -> ReplayResult:
        stride = max(1, len(events) // 200)
        for index, event in enumerate(events):
            if not 0 <= event.ts_ns <= MAX_INTEGER or (index > 0 and event.ts_ns < self._ts_ns):
                raise ValueError("event timestamp must be nonnegative and nondecreasing")
            self._ts_ns = event.ts_ns
            if index == 0:
                self._next_decision_ns = event.ts_ns
            self._broker.apply_arrivals(self._book, event.ts_ns)
            status = self._apply(event)
            self._decide()
            if observer and ((index + 1) % stride == 0 or index == len(events) - 1):
                observer(self._frame(index + 1, event, status))
        return self._result(len(events))

    def _frame(self, event_count: int, event: Event, status: Status) -> ReplayFrame:
        return ReplayFrame(
            event_count,
            self._ts_ns,
            tuple(self._book.depth(Side.BUY, 8)),
            tuple(self._book.depth(Side.SELL, 8)),
            tuple(self._tape[-12:]),
            self._result(event_count),
            event,
            status,
        )

    def _apply(self, event: Event) -> Status:
        if event.kind in EVENT_MODES:
            order = Order(event.order_id, event.side, event.price, event.qty)
            status = self._book.submit(order, EVENT_MODES[event.kind], self._on_trade)
        elif event.kind is Kind.CANCEL:
            status = self._book.cancel(event.order_id)
        else:
            status = self._book.modify(event.order_id, event.price, event.qty, self._on_trade)
        if status is not Status.OK:
            self._rejected += 1
        return status

    def _on_trade(self, trade: Trade) -> None:
        self._trades += 1
        self._last_trade_px = trade.price
        self._broker.on_trade(trade, self._ts_ns)
        self._tape.append(trade)
        self._tape = self._tape[-12:]

    def _decide(self) -> None:
        if self._strategy is None or self._ts_ns < self._next_decision_ns:
            return
        self._next_decision_ns = self._ts_ns + self._config.decision_interval_ns
        self._decisions += 1
        actions = self._strategy.on_tick(self._tick())
        self._broker.submit(actions, self._ts_ns)
        self._broker.apply_arrivals(self._book, self._ts_ns)

    def _tick(self) -> Tick:
        bid, ask = self._book.best(Side.BUY), self._book.best(Side.SELL)
        return Tick(
            self._ts_ns,
            bid.price if bid else 0,
            bid.qty if bid else 0,
            ask.price if ask else 0,
            ask.qty if ask else 0,
            self._last_trade_px,
            self._broker.position,
            self._broker.open_orders,
        )

    def _mark_price(self) -> int:
        bid, ask = self._book.best(Side.BUY), self._book.best(Side.SELL)
        if bid and ask:
            return (bid.price + ask.price) // 2
        return self._last_trade_px

    def _result(self, event_count: int) -> ReplayResult:
        broker, mark = self._broker, self._mark_price()
        return ReplayResult(
            events=event_count,
            rejected=self._rejected,
            trades=self._trades,
            decisions=self._decisions,
            fills=tuple(broker.fills),
            position=broker.position,
            cash=broker.cash,
            mark_price=mark,
            pnl=broker.cash + broker.position * mark,
            book_hash=self._book.state_hash(),
        )


def replay(
    events: Sequence[Event],
    config: ReplayConfig,
    model: FillModel,
    strategy: Strategy | None = None,
) -> ReplayResult:
    return _Replay(config, model, strategy).run(events)


def trace_replay(
    events: Sequence[Event], config: ReplayConfig, model: FillModel, strategy: Strategy
) -> tuple[ReplayResult, list[ReplayFrame]]:
    frames: list[ReplayFrame] = []
    result = _Replay(config, model, strategy).run(events, frames.append)
    return result, frames
