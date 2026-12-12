import tkinter as tk

import pytest

from chronos.desktop import (
    HAS_TK,
    DesktopApp,
    ReplayController,
    chart_series,
    index_from_x,
    sample,
    scale_series,
)
from chronos.report import comparison_report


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
