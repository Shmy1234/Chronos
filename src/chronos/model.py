from collections.abc import Sequence
from dataclasses import dataclass
from enum import Enum
from typing import Protocol

from chronos.types import BookConfig, Event, Level, Side, Status, Trade


class ActionKind(Enum):
    LIMIT = "limit"
    MARKET = "market"
    CANCEL_ALL = "cancel_all"


class QueueRule(Enum):
    IGNORE = "ignore"
    EXACT = "exact"
    VOLUME = "volume"


@dataclass(frozen=True, slots=True)
class Action:
    kind: ActionKind
    side: Side = Side.BUY
    price: int = 0
    qty: int = 0


@dataclass(frozen=True, slots=True)
class Tick:
    ts_ns: int
    best_bid_px: int
    best_bid_qty: int
    best_ask_px: int
    best_ask_qty: int
    last_trade_px: int
    position: int
    open_orders: int


class Strategy(Protocol):
    def on_tick(self, tick: Tick) -> Sequence[Action]: ...


@dataclass(frozen=True, slots=True)
class FillModel:
    name: str
    latency_ns: int
    queue_rule: QueueRule

    def __post_init__(self) -> None:
        if self.latency_ns < 0:
            raise ValueError("model latency must be nonnegative")


OPTIMISTIC = FillModel("optimistic", 0, QueueRule.IGNORE)
REALISTIC = FillModel("realistic", 100_000, QueueRule.EXACT)
PESSIMISTIC = FillModel("pessimistic", 500_000, QueueRule.VOLUME)
FILL_MODELS = (OPTIMISTIC, REALISTIC, PESSIMISTIC)


@dataclass(frozen=True, slots=True)
class ReplayConfig:
    book: BookConfig
    decision_interval_ns: int = 100_000
    max_depth: int = 32
    engine: str = "auto"

    def __post_init__(self) -> None:
        if self.decision_interval_ns <= 0 or self.max_depth <= 0:
            raise ValueError("decision interval and depth must be positive")


@dataclass(frozen=True, slots=True)
class Fill:
    ts_ns: int
    side: Side
    price: int
    qty: int


@dataclass(frozen=True, slots=True)
class ReplayResult:
    events: int
    rejected: int
    trades: int
    decisions: int
    fills: tuple[Fill, ...]
    position: int
    cash: int
    mark_price: int
    pnl: int
    book_hash: int


@dataclass(frozen=True, slots=True)
class ReplayFrame:
    event_index: int
    ts_ns: int
    bids: tuple[Level, ...]
    asks: tuple[Level, ...]
    trades: tuple[Trade, ...]
    result: ReplayResult
    event: Event
    status: Status
