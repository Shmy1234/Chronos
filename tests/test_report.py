import json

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
