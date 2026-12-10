from dataclasses import dataclass
from enum import Enum, IntEnum

MAX_INTEGER = (1 << 63) - 1


class Side(IntEnum):
    BUY = 0
    SELL = 1


class Mode(IntEnum):
    LIMIT = 0
    IOC = 1
    MARKET = 2


class Status(IntEnum):
    OK = 0
    UNKNOWN_ORDER = 1
    DUPLICATE_ID = 2
    ID_RANGE = 3
    INVALID = 4
    CAPACITY = 5


class Kind(Enum):
    ADD = "A"
    MARKET = "M"
    IOC = "I"
    CANCEL = "X"
    MODIFY = "U"


@dataclass(frozen=True, slots=True)
class Order:
    order_id: int
    side: Side
    price: int
    qty: int


@dataclass(frozen=True, slots=True)
class Event:
    ts_ns: int
    kind: Kind
    order_id: int
    side: Side = Side.BUY
    price: int = 0
    qty: int = 0


@dataclass(frozen=True, slots=True)
class Trade:
    price: int
    qty: int
    maker_id: int
    maker_seq: int
    maker_side: Side


@dataclass(frozen=True, slots=True)
class Level:
    price: int
    qty: int


@dataclass(frozen=True, slots=True)
class BookConfig:
    max_orders: int = 1 << 20
    max_levels: int = 4096

    def __post_init__(self) -> None:
        if not 0 < self.max_orders <= MAX_INTEGER or self.max_levels <= 0:
            raise ValueError("book capacities must be positive signed integers")


def opposite(side: Side) -> Side:
    return Side.SELL if side is Side.BUY else Side.BUY
