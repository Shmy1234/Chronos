import json

from chronos.desktop import first_difference, sample, screen
from chronos.generator import GeneratorConfig, generate
from chronos.report import comparison_report


def test_report_is_repeatable_and_accounts_for_all_models() -> None:
    events = generate(GeneratorConfig(seed=7, events=300))
    report = comparison_report(events, seed=7)
    assert report == comparison_report(events, seed=7)
    assert report["event_count"] == 300
    models = report["models"]
    assert [model["name"] for model in models] == ["optimistic", "realistic", "pessimistic"]
    assert len({model["book_hash"] for model in models}) == 1
    for model in models:
        assert model["pnl"] == model["cash"] + model["position"] * model["mark_price"]
    frames = report["frames"]
    assert frames[-1]["event_index"] == 300
    assert frames[-1]["models"][0]["pnl"] == models[0]["pnl"]
    assert json.loads(json.dumps(report)) == report


def test_empty_report_is_explicit() -> None:
    report = comparison_report([], seed=1)
    assert report["frames"] == []
    assert all(model["fills"] == 0 for model in report["models"])


def test_priority_fixture_exposes_partial_fill_and_cancel() -> None:

    report = sample("reference")
    frames = report["frames"]
    assert [(t["maker_id"], t["qty"]) for t in reversed(frames[3]["trades"])] == [
        (3, 1),
        (1, 2),
        (2, 1),
    ]
    assert frames[3]["asks"] == [[101, 3]]
    assert frames[4]["asks"] == []
    assert frames[4]["status"] == "OK"
    assert frames[5]["status"] == "UNKNOWN_ORDER"
    assert "CANCEL #2" in screen(report, 4)
    assert "UNKNOWN_ORDER" in screen(report, 5)
    assert "No events" in screen(comparison_report([]), 0)


def test_first_difference_uses_earliest_sample_with_different_outcomes() -> None:
    report = sample("reference")
    assert first_difference(report) is None
    report["frames"][2]["models"][1]["fills"] += 1
    report["frames"][3]["models"][0]["pnl"] += 1
    assert first_difference(report) == 2
