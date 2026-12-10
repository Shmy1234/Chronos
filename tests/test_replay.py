from collections.abc import Sequence

import pytest

from chronos.model import (
    FILL_MODELS,
    OPTIMISTIC,
    Action,
    ActionKind,
    ReplayConfig,
    Tick,
)
from chronos.reference_replay import replay
from chronos.types import BookConfig, Event, Kind, Side


class QuoteOnce:
    def __init__(self) -> None:
        self.quoted = False

    def on_tick(self, tick: Tick) -> Sequence[Action]:
        if self.quoted or not tick.best_bid_px or not tick.best_ask_px:
            return ()
        self.quoted = True
        return (Action(ActionKind.LIMIT, Side.BUY, tick.best_bid_px, 2),)


def queue_events() -> list[Event]:
    return [
        Event(0, Kind.ADD, 1, Side.BUY, 100, 5),
        Event(1_000_000, Kind.ADD, 2, Side.SELL, 104, 5),
        Event(2_000_000, Kind.ADD, 3, Side.BUY, 100, 5),
        Event(3_000_000, Kind.CANCEL, 1),
        Event(4_000_000, Kind.MARKET, 4, Side.SELL, 0, 2),
    ]


def test_queue_cancels_help_exact_model_but_not_volume_model() -> None:
    config = ReplayConfig(BookConfig(), decision_interval_ns=1)
    results = [replay(queue_events(), config, model, QuoteOnce()) for model in FILL_MODELS]
    assert [result.position for result in results] == [2, 2, 0]
    assert [result.pnl for result in results] == [4, 4, 0]
    assert [result.cash for result in results] == [-200, -200, 0]
    assert all(result.mark_price == 102 for result in results)


def test_virtual_orders_do_not_move_market_and_replay_is_reproducible() -> None:
    config = ReplayConfig(BookConfig())
    baseline = replay(queue_events(), config, OPTIMISTIC)
    for model in FILL_MODELS:
        first = replay(queue_events(), config, model, QuoteOnce())
        second = replay(queue_events(), config, model, QuoteOnce())
        assert first == second
        assert first.book_hash == baseline.book_hash
        assert first.trades == baseline.trades


def test_empty_replay_has_no_fills_or_value() -> None:
    result = replay([], ReplayConfig(BookConfig()), OPTIMISTIC, QuoteOnce())
    assert (result.events, result.pnl, result.position, result.mark_price) == (0, 0, 0, 0)


@pytest.mark.parametrize("timestamp", [-1, 500_000])
def test_replay_rejects_invalid_time_order(timestamp: int) -> None:
    events = [Event(1_000_000, Kind.CANCEL, 1), Event(timestamp, Kind.CANCEL, 2)]
    with pytest.raises(ValueError, match="timestamp"):
        replay(events, ReplayConfig(BookConfig()), OPTIMISTIC)


def test_decisions_are_throttled() -> None:
    events = [Event(index, Kind.CANCEL, 1) for index in range(10)]
    result = replay(events, ReplayConfig(BookConfig(), 3), OPTIMISTIC, QuoteOnce())
    assert result.decisions == 4
    assert result.rejected == 10
