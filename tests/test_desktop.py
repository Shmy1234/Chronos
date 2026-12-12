import threading
import tkinter as tk
from pathlib import Path

import pytest

from chronos.desktop import (
    HAS_TK,
    DesktopApp,
    ReplayController,
    chart_series,
    index_from_x,
    sample,
    scale_series,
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

    # Toggling play at the end restarts from frame 0
    assert ctrl.toggle_play() is True
    assert ctrl.index == 0

    # Error recovery preserves existing report and index, pauses playback
    ctrl.seek(3)
    ctrl.playing = True

    def bad_loader() -> object:
        raise ValueError("corrupt CSV row")

    assert ctrl.load_report(bad_loader) is False  # type: ignore[arg-type]
    assert ctrl.playing is False
    assert ctrl.index == 3
    assert ctrl.report is report
    assert ctrl.last_error == "corrupt CSV row"

    # Successful reload clears error and resets to frame 0
    assert ctrl.load_report(lambda: sample("reference")) is True
    assert ctrl.index == 0
    assert ctrl.last_error is None

    # Empty report cannot play
    empty_ctrl = ReplayController(comparison_report([]))
    assert empty_ctrl.toggle_play() is False


@pytest.mark.skipif(not HAS_TK, reason="Tk not available")
def test_desktop_app_widget_playback_and_seek() -> None:
    try:
        root = tk.Tk()
    except tk.TclError:
        pytest.skip("Display unavailable")
    try:
        app = DesktopApp(root, sample("reference"), "reference")
        root.update()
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
        root.destroy()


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


@pytest.mark.skipif(not HAS_TK, reason="Tk not available")
def test_desktop_app_async_large_log_cancel_and_error_recovery(tmp_path: Path) -> None:
    try:
        root = tk.Tk()
    except tk.TclError:
        pytest.skip("Display unavailable")
    try:
        app = DesktopApp(root, sample("reference"), "reference")
        root.update()

        # 1. Async load of a 1,500-event synthetic CSV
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

        # 2. Cancel mid-load preserves the 1,500-event report and current index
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

        # 3. Async error preserves the 1,500-event report and records error
        def bad_async() -> ComparisonReport:
            raise ValueError("bad row 42")

        err_task = app.load_async(bad_async, label="bad.csv", notify_error=False)
        assert err_task.done_event.wait(timeout=5.0)
        app._poll_load(notify_error=False)
        assert app.controller.report["event_count"] == 1_500
        assert app.controller.index == 2
        assert app.controller.last_error == "bad row 42"
    finally:
        root.destroy()
