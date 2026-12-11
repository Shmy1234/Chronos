from dataclasses import dataclass

from chronos.types import Event, Kind, Side

WORD_MASK = 0xFFFFFFFFFFFFFFFF
PROBABILITY_SCALE = 65_536
MAX_OFFSET_TICKS = 12
MIN_MID_TICKS = 100
ADD_BELOW = 42
CANCEL_BELOW = 76
MARKET_BELOW = 84
IOC_BELOW = 90
MID_UP_ROLL = 0
MID_DOWN_ROLL = 1
MID_ROLLS = 16


class Rng:
    def __init__(self, seed: int) -> None:
        self._state = seed & WORD_MASK

    def next_u64(self) -> int:
        self._state = (self._state + 0x9E3779B97F4A7C15) & WORD_MASK
        word = self._state
        word = ((word ^ (word >> 30)) * 0xBF58476D1CE4E5B9) & WORD_MASK
        word = ((word ^ (word >> 27)) * 0x94D049BB133111EB) & WORD_MASK
        return word ^ (word >> 31)

    def below(self, bound: int) -> int:
        return self.next_u64() % bound


@dataclass(frozen=True, slots=True)
class GeneratorConfig:
    seed: int
    events: int
    base_rate: int = 1_200
    jump: int = 640
    step_ns: int = 1_000
    start_mid: int = 10_000
    warmup: int = 40

    def __post_init__(self) -> None:
        if self.events < 0 or self.base_rate <= 0 or self.step_ns <= 0:
            raise ValueError("generator events must be nonnegative; rate and step must be positive")
        if self.jump < 0 or self.start_mid <= 0 or self.warmup < 0:
            raise ValueError("invalid generator excitation, mid price or warmup")


class _Generator:
    def __init__(self, config: GeneratorConfig) -> None:
        self._config = config
        self._rng = Rng(config.seed)
        self._ts_ns = 0
        self._excitation = 0
        self._mid = config.start_mid
        self._next_id = 1
        self._live: list[tuple[int, int, Side]] = []

    def run(self) -> list[Event]:
        events: list[Event] = []
        for index in range(self._config.events):
            self._advance_time()
            self._walk_mid()
            roll = 0 if index < self._config.warmup else self._rng.below(100)
            events.append(self._event_for(roll))
        return events

    def _advance_time(self) -> None:
        config = self._config
        while True:
            self._ts_ns += config.step_ns
            chance = min(config.base_rate + self._excitation, PROBABILITY_SCALE - 1)
            self._excitation -= (self._excitation + 63) >> 6
            if self._rng.below(PROBABILITY_SCALE) < chance:
                self._excitation += config.jump
                return

    def _walk_mid(self) -> None:
        step = self._rng.below(MID_ROLLS)
        if step == MID_UP_ROLL:
            self._mid += 1
        elif step == MID_DOWN_ROLL:
            self._mid = max(MIN_MID_TICKS, self._mid - 1)

    def _event_for(self, roll: int) -> Event:
        if roll < CANCEL_BELOW and (roll < ADD_BELOW or not self._live):
            return self._add()
        if roll < CANCEL_BELOW:
            return self._cancel()
        if roll < MARKET_BELOW:
            return self._market()
        if roll < IOC_BELOW:
            return self._ioc()
        return self._modify() if self._live else self._add()

    def _new_id(self) -> int:
        order_id = self._next_id
        self._next_id += 1
        return order_id

    def _side(self) -> Side:
        return Side.BUY if self._rng.below(2) == 0 else Side.SELL

    def _offset(self) -> int:
        bits = self._rng.next_u64() | (1 << 40)
        return min(MAX_OFFSET_TICKS, 1 + ((bits & -bits).bit_length() - 1))

    def _add(self) -> Event:
        side = self._side()
        offset = self._offset()
        price = max(1, self._mid - offset if side is Side.BUY else self._mid + offset)
        order_id = self._new_id()
        self._live.append((order_id, price, side))
        return Event(self._ts_ns, Kind.ADD, order_id, side, price, 1 + self._rng.below(20))

    def _cancel(self) -> Event:
        index = self._rng.below(len(self._live))
        order_id, _, _ = self._live[index]
        self._live[index] = self._live[-1]
        self._live.pop()
        return Event(self._ts_ns, Kind.CANCEL, order_id)

    def _market(self) -> Event:
        qty = 1 + self._rng.below(5)
        return Event(self._ts_ns, Kind.MARKET, self._new_id(), self._side(), 0, qty)

    def _ioc(self) -> Event:
        side = self._side()
        price = self._mid + 3 if side is Side.BUY else max(1, self._mid - 3)
        return Event(self._ts_ns, Kind.IOC, self._new_id(), side, price, 1 + self._rng.below(8))

    def _modify(self) -> Event:
        index = self._rng.below(len(self._live))
        order_id, price, side = self._live[index]
        if self._rng.below(4) == 0:
            price = max(1, price + (1 if self._rng.below(2) == 0 else -1))
            self._live[index] = (order_id, price, side)
        return Event(self._ts_ns, Kind.MODIFY, order_id, side, price, 1 + self._rng.below(25))


def generate(config: GeneratorConfig) -> list[Event]:
    return _Generator(config).run()
