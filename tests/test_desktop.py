import threading
import tkinter as tk
from collections.abc import Iterator
from pathlib import Path

import pytest

from chronos.desktop import (
    EMPTY_TEXT,
    MODEL_COLORS,
    DesktopApp,
    ReplayController,
    chart_series,
    desktop_report,
    first_difference,
    index_from_x,
    sample,
    scale_series,
    screen,
    start_async_load,
)
from chronos.generator import GeneratorConfig, generate
from chronos.log_io import read_log, write_log
from chronos.report import ComparisonReport, comparison_report


def test_chart_series_and_scaling_handle_normal_and_degenerate_inputs() -> None:
    report = sample("reference")
    series = chart_series(report)
    assert set(series) == {"optimistic", "realistic", "pessimistic"}
    assert all(len(values) == len(report["frames"]) for values in series.values())

    scaled, zero_y = scale_series(series, width=300, height=120, pad=12)
    assert set(scaled) == set(series)
    assert 12.0 <= zero_y <= 108.0
    for pts in scaled.values():
        assert len(pts) == len(report["frames"])
        assert pts[0][0] == pytest.approx(12.0)
        assert pts[-1][0] == pytest.approx(288.0)

    empty_scaled, empty_zero = scale_series({}, width=200, height=100)
    assert empty_scaled == {}
    assert empty_zero == pytest.approx(50.0)


def test_index_from_x_clamps_and_maps_coordinates() -> None:
    assert index_from_x(0.0, count=6, width=224, pad=12) == 0
    assert index_from_x(12.0, count=6, width=224, pad=12) == 0
    assert index_from_x(112.0, count=6, width=224, pad=12) == 2
    assert index_from_x(212.0, count=6, width=224, pad=12) == 5
    assert index_from_x(999.0, count=6, width=224, pad=12) == 5
    assert index_from_x(50.0, count=1, width=200, pad=12) == 0


def test_replay_controller_playback_seek_and_error_recovery() -> None:
    report = sample("reference")
    ctrl = ReplayController(report, interval_ms=50)
    assert ctrl.last_index == 5
    assert ctrl.seek(-3) == 0
    assert ctrl.seek(99) == 5
    assert ctrl.seek(2) == 2

    assert ctrl.toggle_play() is True
    assert ctrl.step() is True
    assert ctrl.index == 3
    assert ctrl.step() is True
    assert ctrl.index == 4
    assert ctrl.step() is True
    assert ctrl.index == 5
    assert ctrl.playing is False
    assert ctrl.step() is False

    assert ctrl.toggle_play() is True
    assert ctrl.index == 0

    ctrl.seek(3)
    ctrl.playing = True

    def bad_loader() -> ComparisonReport:
        raise ValueError("corrupt CSV row")

    assert ctrl.load_report(bad_loader) is False
    assert ctrl.playing is False
    assert ctrl.index == 3
    assert ctrl.report is report
    assert ctrl.last_error == "corrupt CSV row"

    assert ctrl.load_report(lambda: sample("reference")) is True
    assert ctrl.index == 0
    assert ctrl.last_error is None

    empty_ctrl = ReplayController(comparison_report([]))
    assert empty_ctrl.toggle_play() is False


@pytest.fixture(scope="module")
def desktop_root() -> Iterator[tk.Tk]:
    root = tk.Tk()
    try:
        yield root
    finally:
        root.destroy()


def test_desktop_app_widget_playback_and_seek(desktop_root: tk.Tk) -> None:
    root = desktop_root
    try:
        app = DesktopApp(root, sample("reference"), "reference")
        root.update()
        app.play_button.focus_force()
        root.update()
        app.play_button.event_generate("<space>")
        assert app.controller.playing
        app.toggle_play()
        root.focus_force()
        root.update()
        for key, index in [
            ("End", app.controller.last_index),
            ("Home", 0),
            ("Right", 1),
            ("Left", 0),
        ]:
            root.event_generate(f"<{key}>")
            assert app.controller.index == index
        app.show(2)
        assert app.controller.index == 2
        assert "Frame 3 / 6" in str(app.status_label.cget("text"))
        app.toggle_play()
        assert app.controller.playing is True
        app._tick()
        assert app.controller.index == 3
        app.load_sample()
        assert app.controller.index == 0
        assert app.controller.playing is False
    finally:
        for child in root.winfo_children():
            child.destroy()


def test_start_async_load_success_cancel_and_error() -> None:
    task = start_async_load(lambda: sample("reference"))
    assert task.done_event.wait(timeout=5.0)
    assert task.error is None
    assert task.report is not None
    assert task.report["event_count"] == 6

    def failing_loader() -> ComparisonReport:
        raise ValueError("malformed synthetic log")

    err_task = start_async_load(failing_loader)
    assert err_task.done_event.wait(timeout=5.0)
    assert err_task.report is None
    assert err_task.error == "malformed synthetic log"

    gate = threading.Event()

    def slow_loader() -> ComparisonReport:
        gate.wait(timeout=5.0)
        return sample("reference")

    cancel_task = start_async_load(slow_loader)
    cancel_task.cancel()
    gate.set()
    assert cancel_task.done_event.wait(timeout=5.0)
    assert cancel_task.cancelled is True
    assert cancel_task.report is None
    assert cancel_task.error is None


def test_desktop_app_async_large_log_cancel_and_error_recovery(
    tmp_path: Path, desktop_root: tk.Tk
) -> None:
    root = desktop_root
    try:
        app = DesktopApp(root, sample("reference"), "reference")
        root.update()

        csv_path = tmp_path / "large.csv"
        csv_path.write_text(
            write_log(generate(GeneratorConfig(seed=11, events=1_500))), encoding="utf-8"
        )
        task = app.load_async(
            lambda: comparison_report(
                read_log(csv_path.read_text(encoding="utf-8")), engine="reference"
            ),
            label=csv_path.name,
            notify_error=False,
        )
        assert task.done_event.wait(timeout=10.0)
        app._poll_load(notify_error=False)
        assert app.controller.report["event_count"] == 1_500
        assert app.controller.last_error is None

        app.show(2)
        gate = threading.Event()
        app.load_async(
            lambda: (gate.wait(timeout=5.0), sample("reference"))[1],
            label="slow.csv",
            notify_error=False,
        )
        app.cancel_load()
        gate.set()
        assert app.controller.report["event_count"] == 1_500
        assert app.controller.index == 2
        assert app.controller.last_error == "Load cancelled"

        def bad_async() -> ComparisonReport:
            raise ValueError("bad row 42")

        err_task = app.load_async(bad_async, label="bad.csv", notify_error=False)
        assert err_task.done_event.wait(timeout=5.0)
        app._poll_load(notify_error=False)
        assert app.controller.report["event_count"] == 1_500
        assert app.controller.index == 2
        assert app.controller.last_error == "bad row 42"
    finally:
        for child in root.winfo_children():
            child.destroy()


def test_desktop_rejects_oversized_logs_before_replay(tmp_path: Path) -> None:
    path = tmp_path / "large.csv"
    for data, message in [
        (b"0,X,1\n" * 100001, "100,000"),
        (b"x" * (8388608 + 1), "8 MiB"),
        (b"0,X,1000001", "Remap"),
    ]:
        path.write_bytes(data)
        with pytest.raises(ValueError, match=message):
            desktop_report(path, "reference")


def test_equal_pnl_does_not_hide_fill_divergence() -> None:
    report = sample("reference")
    for model in report["frames"][0]["models"]:
        model["pnl"] = 0
        model["position"] = 0
        model["fills"] = 0
    report["frames"][0]["models"][1]["fills"] = 1
    assert first_difference(report) == 0


def test_depth_matches_and_models_follow_frame() -> None:
    report = sample("reference")
    first = screen(report, 0)
    assert "101 x 2" in first
    assert "Maker #" not in first
    traded = screen(report, 3)
    assert "Maker #3" in traded
    assert all(name in traded for name in ("optimistic", "realistic", "pessimistic"))
    assert screen(comparison_report([], engine="reference"), 0) == EMPTY_TEXT


def test_bad_csv_keeps_private_data_out_of_desktop_errors(tmp_path: Path) -> None:
    path = tmp_path / "orders.csv"
    path.write_text("private-data", encoding="utf-8")
    ctrl = ReplayController(sample("reference"))
    ctrl.seek(2)
    previous = ctrl.report
    assert not ctrl.load_report(lambda: desktop_report(path, "reference"))
    assert ctrl.last_error
    assert "private-data" not in ctrl.last_error
    assert ctrl.report is previous
    assert ctrl.index == 2
    assert ctrl.load_report(lambda: sample("reference"))
    assert ctrl.last_error is None


def test_empty_state_names_both_first_actions(desktop_root: tk.Tk) -> None:
    app = DesktopApp(desktop_root, comparison_report([], engine="reference"), "reference")
    desktop_root.update()
    assert "Open CSV" in app.view.get("1.0", "end")
    assert "Sample" in app.view.get("1.0", "end")
    assert desktop_root.minsize() == (1040, 560)
    assert len(set(MODEL_COLORS.values())) == 3
    assert "#4cc9f0" not in MODEL_COLORS.values()
