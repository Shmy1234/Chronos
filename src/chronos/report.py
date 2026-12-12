from collections.abc import Sequence
from typing import TypedDict

from chronos.engine import resolve_engine
from chronos.log_io import required_capacity
from chronos.model import FILL_MODELS, FillModel, ReplayConfig, ReplayFrame, ReplayResult
from chronos.reference_replay import trace_replay
from chronos.strategy import PassiveQuoter
from chronos.types import BookConfig, Event


class ModelSummary(TypedDict):
    name: str
    latency_ns: int
    queue_rule: str
    position: int
    cash: int
    mark_price: int
    pnl: int
    fills: int
    book_hash: str
    rejected: int
    trades: int


class FrameReport(TypedDict):
    event_index: int
    ts_ns: int
    action: str
    order_id: int
    status: str
    bids: list[list[int]]
    asks: list[list[int]]
    trades: list[dict[str, int | str]]
    models: list[ModelSummary]


class ComparisonReport(TypedDict):
    schema_version: int
    seed: int | None
    event_count: int
    engine: str
    classification: str
    models: list[ModelSummary]
    frames: list[FrameReport]


def summarize(result: ReplayResult, model: FillModel) -> ModelSummary:
    return ModelSummary(
        name=model.name,
        latency_ns=model.latency_ns,
        queue_rule=model.queue_rule.value,
        position=result.position,
        cash=result.cash,
        mark_price=result.mark_price,
        pnl=result.pnl,
        fills=len(result.fills),
        book_hash=f"{result.book_hash:016x}",
        rejected=result.rejected,
        trades=result.trades,
    )


def _frame_report(frames: Sequence[ReplayFrame]) -> FrameReport:
    frame = frames[0]
    return FrameReport(
        event_index=frame.event_index,
        ts_ns=frame.ts_ns,
        action=frame.event.kind.name,
        order_id=frame.event.order_id,
        status=frame.status.name,
        bids=[[level.price, level.qty] for level in frame.bids],
        asks=[[level.price, level.qty] for level in frame.asks],
        trades=[
            {
                "maker_id": trade.maker_id,
                "price": trade.price,
                "qty": trade.qty,
                "side": trade.maker_side.name.lower(),
            }
            for trade in reversed(frame.trades)
        ],
        models=[
            summarize(item.result, model) for item, model in zip(frames, FILL_MODELS, strict=True)
        ],
    )


def comparison_report(
    events: Sequence[Event], seed: int | None = None, engine: str = "auto"
) -> ComparisonReport:
    selected = resolve_engine(engine)
    config = ReplayConfig(BookConfig(max_orders=required_capacity(events)), engine=selected)
    runs = [trace_replay(events, config, model, PassiveQuoter()) for model in FILL_MODELS]
    return ComparisonReport(
        schema_version=1,
        seed=seed,
        event_count=len(events),
        engine=selected,
        classification="simulated",
        models=[summarize(run[0], model) for run, model in zip(runs, FILL_MODELS, strict=True)],
        frames=[_frame_report(frames) for frames in zip(*(run[1] for run in runs), strict=True)],
    )
