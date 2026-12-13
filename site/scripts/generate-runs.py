import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))

from chronos.generator import GeneratorConfig, generate
from chronos.report import comparison_report

GRID = [
    ("seed-1-500", 1, 500, "Seed 1 short tape", "Warmup and early queue divergence over 500 events."),
    ("seed-1-2000", 1, 2000, "Seed 1 standard replay", "Baseline 2,000-event replay comparing three latency models."),
    ("seed-2-2000", 2, 2000, "Seed 2 balanced book", "Moderate mid-price drift with narrow optimistic-pessimistic spread."),
    ("seed-3-2000", 3, 2000, "Seed 3 bursty arrivals", "Hawkes excitation clusters testing queue position sensitivity."),
    ("seed-4-2000", 4, 2000, "Seed 4 trend drift", "Directional price walk showing adverse selection under 500 us latency."),
    ("seed-5-2000", 5, 2000, "Seed 5 heavy cancels", "High cancel churn where exact vs volume queue rules diverge."),
    ("seed-6-2000", 6, 2000, "Seed 6 tight spread", "Frequent top-of-book turnover across 2,000 integer-tick events."),
    ("seed-7-500", 7, 500, "Seed 7 quick fixture", "Compact 500-event replay highlighting first fill disagreement."),
    ("seed-7-2000", 7, 2000, "Seed 7 wide divergence", "Largest optimistic-to-pessimistic P&L gap in the 2,000-event grid."),
    ("seed-7-8000", 7, 8000, "Seed 7 extended session", "Full 8,000-event session for long-horizon latency sensitivity."),
    ("seed-8-2000", 8, 2000, "Seed 8 late reversal", "Late-session inventory swing under passive quoting."),
    ("seed-1-8000", 1, 8000, "Seed 1 extended session", "Extended 8,000-event benchmark tape for cross-model parity."),
]


def first_difference_index(frames: list[dict[str, object]]) -> int | None:
    for idx, frame in enumerate(frames):
        models = frame["models"]
        if not isinstance(models, list) or len(models) < 2:
            continue
        pnls = {m["pnl"] for m in models}
        fills = {m["fills"] for m in models}
        positions = {m["position"] for m in models}
        if len(pnls) > 1 or len(fills) > 1 or len(positions) > 1:
            return idx
    return None


def sample_frames(frames: list[dict[str, object]], max_frames: int = 120) -> list[dict[str, object]]:
    if len(frames) <= max_frames:
        return frames
    step = (len(frames) - 1) / (max_frames - 1)
    indices = sorted({round(i * step) for i in range(max_frames)})
    return [frames[i] for i in indices]


def main() -> None:
    out_dir = ROOT / "site" / "data" / "runs"
    out_dir.mkdir(parents=True, exist_ok=True)
    manifest: list[dict[str, object]] = []

    for slug, seed, events_count, title, summary in GRID:
        events = generate(GeneratorConfig(seed=seed, events=events_count))
        report = comparison_report(events, seed=seed, engine="reference")
        frames = report["frames"]
        first_diff = first_difference_index(frames)
        sampled = sample_frames(frames, 100)
        if first_diff is not None and all(f["event_index"] != frames[first_diff]["event_index"] for f in sampled):
            sampled.append(frames[first_diff])
            sampled.sort(key=lambda f: f["event_index"])

        models = report["models"]
        opt_pnl = models[0]["pnl"]
        real_pnl = models[1]["pnl"]
        pess_pnl = models[2]["pnl"]

        payload = {
            "id": slug,
            "title": title,
            "summary": summary,
            "schema_version": report["schema_version"],
            "seed": seed,
            "event_count": report["event_count"],
            "engine": report["engine"],
            "classification": report["classification"],
            "first_diff_event": frames[first_diff]["event_index"] if first_diff is not None else None,
            "first_diff_ts_ns": frames[first_diff]["ts_ns"] if first_diff is not None else None,
            "opt_pess_spread": opt_pnl - pess_pnl,
            "models": models,
            "frames": sampled,
        }
        (out_dir / f"{slug}.json").write_text(
            json.dumps(payload, separators=(",", ":")) + "\n", encoding="utf-8"
        )
        manifest.append(
            {
                "id": slug,
                "title": title,
                "summary": summary,
                "seed": seed,
                "event_count": report["event_count"],
                "engine": report["engine"],
                "classification": report["classification"],
                "first_diff_event": payload["first_diff_event"],
                "first_diff_ts_ns": payload["first_diff_ts_ns"],
                "opt_pnl": opt_pnl,
                "real_pnl": real_pnl,
                "pess_pnl": pess_pnl,
                "opt_pess_spread": opt_pnl - pess_pnl,
                "book_hash": models[0]["book_hash"],
                "trades": models[0]["trades"],
                "rejected": models[0]["rejected"],
            }
        )

    (out_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Generated {len(manifest)} runs in {out_dir}")


if __name__ == "__main__":
    main()
