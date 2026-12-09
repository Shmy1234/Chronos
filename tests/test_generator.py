from collections import Counter

from chronos.generator import GeneratorConfig, Rng, generate
from chronos.types import Kind


def test_splitmix64_matches_published_first_output_for_seed_zero() -> None:
    assert Rng(0).next_u64() == 0xE220A8397B1DCDAF


def test_same_seed_gives_identical_events_and_other_seed_differs() -> None:
    first = generate(GeneratorConfig(seed=7, events=500))
    assert first == generate(GeneratorConfig(seed=7, events=500))
    assert first != generate(GeneratorConfig(seed=8, events=500))


def test_event_count_time_order_and_unique_new_ids() -> None:
    events = generate(GeneratorConfig(seed=1, events=2_000))
    assert len(events) == 2_000
    assert all(a.ts_ns <= b.ts_ns for a, b in zip(events, events[1:], strict=False))
    new_ids = [e.order_id for e in events if e.kind in (Kind.ADD, Kind.MARKET, Kind.IOC)]
    assert len(new_ids) == len(set(new_ids))
    assert all(e.price > 0 for e in events if e.kind in (Kind.ADD, Kind.IOC, Kind.MODIFY))
    assert all(e.qty > 0 for e in events if e.kind is not Kind.CANCEL)


def test_every_event_kind_appears_and_flow_is_bursty() -> None:
    events = generate(GeneratorConfig(seed=1, events=3_000))
    assert set(Counter(e.kind for e in events)) == set(Kind)
    gaps = sorted(b.ts_ns - a.ts_ns for a, b in zip(events, events[1:], strict=False))
    assert gaps[-1] > 10 * gaps[len(gaps) // 2]


def test_warmup_events_are_adds() -> None:
    events = generate(GeneratorConfig(seed=3, events=100, warmup=40))
    assert all(e.kind is Kind.ADD for e in events[:40])
