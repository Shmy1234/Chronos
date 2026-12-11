from collections.abc import Sequence

import pytest

from chronos.generator import GeneratorConfig, generate
from chronos.model import (
    FILL_MODELS,
    OPTIMISTIC,
    PESSIMISTIC,
    Action,
    ActionKind,
    FillModel,
    QueueRule,
    ReplayConfig,
    Tick,
)
from chronos.reference_replay import replay, trace_replay
from chronos.strategy import PassiveQuoter
from chronos.types import MAX_INTEGER, BookConfig, Event, Kind, Side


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


class ScriptedStrategy:
    def __init__(self, script: dict[int, Sequence[Action]]) -> None:
        self._script = script

    def on_tick(self, tick: Tick) -> Sequence[Action]:
        return self._script.get(tick.ts_ns, ())


def test_latency_boundary_blocks_trade_before_arrival_and_allows_at_arrival() -> None:
    model = FillModel("delayed", 100_000, QueueRule.IGNORE)
    strategy = ScriptedStrategy({0: (Action(ActionKind.LIMIT, Side.BUY, 100, 2),)})
    events = [
        Event(0, Kind.ADD, 1, Side.BUY, 100, 5),
        Event(99_999, Kind.MARKET, 2, Side.SELL, 0, 2),
        Event(100_000, Kind.MARKET, 3, Side.SELL, 0, 2),
    ]
    result = replay(events, ReplayConfig(BookConfig(), decision_interval_ns=1), model, strategy)
    assert len(result.fills) == 1
    assert (result.fills[0].ts_ns, result.fills[0].price, result.fills[0].qty) == (100_000, 100, 2)
    assert (result.position, result.cash) == (2, -200)


def test_volume_queue_drains_ahead_progressively_before_partial_fill() -> None:
    strategy = ScriptedStrategy({0: (Action(ActionKind.LIMIT, Side.BUY, 100, 4),)})
    events = [
        Event(0, Kind.ADD, 1, Side.BUY, 100, 5),
        Event(550_000, Kind.ADD, 2, Side.BUY, 100, 5),
        Event(600_000, Kind.MARKET, 3, Side.SELL, 0, 3),
        Event(700_000, Kind.MARKET, 4, Side.SELL, 0, 4),
    ]
    result = replay(
        events, ReplayConfig(BookConfig(), decision_interval_ns=1), PESSIMISTIC, strategy
    )
    assert len(result.fills) == 1
    assert (result.fills[0].ts_ns, result.fills[0].qty) == (700_000, 2)
    assert (result.position, result.cash) == (2, -200)
    assert result.pnl == result.cash + result.position * result.mark_price


def test_trade_through_fills_virtual_buy_and_sell_across_all_models() -> None:
    strategy = ScriptedStrategy(
        {
            0: (
                Action(ActionKind.LIMIT, Side.BUY, 100, 2),
                Action(ActionKind.LIMIT, Side.SELL, 104, 2),
            )
        }
    )
    events = [
        Event(0, Kind.ADD, 1, Side.BUY, 100, 5),
        Event(10, Kind.ADD, 2, Side.BUY, 99, 5),
        Event(20, Kind.ADD, 3, Side.SELL, 104, 5),
        Event(30, Kind.ADD, 4, Side.SELL, 105, 5),
        Event(1_000_000, Kind.MARKET, 5, Side.SELL, 0, 7),
        Event(2_000_000, Kind.MARKET, 6, Side.BUY, 0, 7),
    ]
    config = ReplayConfig(BookConfig(), decision_interval_ns=1)
    for model in FILL_MODELS:
        result = replay(events, config, model, strategy)
        assert result.position == 0
        assert result.cash == 8
        assert result.pnl == 8


def test_virtual_market_and_cancel_all_preserve_market_hash() -> None:
    strategy = ScriptedStrategy(
        {
            10: (Action(ActionKind.MARKET, Side.BUY, 0, 3),),
            20: (Action(ActionKind.LIMIT, Side.BUY, 100, 2),),
            30: (Action(ActionKind.CANCEL_ALL),),
        }
    )
    events = [
        Event(0, Kind.ADD, 1, Side.BUY, 100, 5),
        Event(10, Kind.ADD, 2, Side.SELL, 102, 2),
        Event(15, Kind.ADD, 3, Side.SELL, 103, 5),
        Event(20, Kind.ADD, 4, Side.BUY, 99, 5),
        Event(30, Kind.ADD, 5, Side.SELL, 104, 5),
        Event(40, Kind.MARKET, 6, Side.SELL, 0, 2),
    ]
    config = ReplayConfig(BookConfig(), decision_interval_ns=1)
    baseline = replay(events, config, OPTIMISTIC)
    result = replay(events, config, OPTIMISTIC, strategy)
    assert result.book_hash == baseline.book_hash
    assert result.position == 2
    assert result.cash == -204


def test_passive_quoter_limits_and_trace_replay_accounting_invariants() -> None:
    quoter = PassiveQuoter(lot_size=2, position_limit=4)
    one_sided = quoter.on_tick(Tick(0, 100, 5, 0, 0, 100, 0, 0))
    assert [a.kind for a in one_sided] == [ActionKind.CANCEL_ALL]
    at_long = quoter.on_tick(Tick(1, 100, 5, 102, 5, 101, 4, 0))
    assert [a.side for a in at_long if a.kind is ActionKind.LIMIT] == [Side.SELL]
    at_short = quoter.on_tick(Tick(2, 100, 5, 102, 5, 101, -4, 0))
    assert [a.side for a in at_short if a.kind is ActionKind.LIMIT] == [Side.BUY]

    events = generate(GeneratorConfig(seed=7, events=400))
    config = ReplayConfig(BookConfig())
    traces = [trace_replay(events, config, model, PassiveQuoter())[1] for model in FILL_MODELS]
    assert len({len(frames) for frames in traces}) == 1
    for triplet in zip(*traces, strict=True):
        assert len({frame.result.book_hash for frame in triplet}) == 1
        for frame in triplet:
            res = frame.result
            assert res.pnl == res.cash + res.position * res.mark_price


def test_fill_model_and_replay_bounds_reject_invalid_values() -> None:
    with pytest.raises(ValueError, match="latency"):
        FillModel("negative", -1, QueueRule.IGNORE)
    with pytest.raises(ValueError, match="depth"):
        ReplayConfig(BookConfig(), max_depth=0)
    with pytest.raises(ValueError, match="timestamp"):
        replay([Event(MAX_INTEGER + 1, Kind.CANCEL, 1)], ReplayConfig(BookConfig()), OPTIMISTIC)
