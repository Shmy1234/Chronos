import json
import sys
from pathlib import Path

import pytest

import chronos.engine as engine_module
from chronos.__main__ import main


def run_cli(monkeypatch: pytest.MonkeyPatch, *args: str) -> None:
    monkeypatch.setattr(sys, "argv", ["chronos", *args])
    main()


def test_generate_and_compare_workflow(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    log, report = tmp_path / "events.csv", tmp_path / "report.json"
    run_cli(monkeypatch, "generate", "--seed", "7", "--events", "100", "--output", str(log))
    run_cli(monkeypatch, "compare", "--input", str(log), "--output", str(report))
    result = json.loads(report.read_text())
    assert result["event_count"] == 100
    assert result["seed"] is None
    assert len(result["models"]) == 3
    assert len({model["book_hash"] for model in result["models"]}) == 1


def test_demo_command_reproduces_the_report(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    first, second = tmp_path / "first.json", tmp_path / "second.json"
    for path in (first, second):
        run_cli(monkeypatch, "demo", "--events", "100", "--output", str(path))
    assert first.read_bytes() == second.read_bytes()


def test_bad_input_exits_with_actionable_error(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / "bad.csv"
    path.write_text("0,X,1,extra\n")
    with pytest.raises(SystemExit) as error:
        run_cli(
            monkeypatch, "compare", "--input", str(path), "--output", str(tmp_path / "out.json")
        )
    assert error.value.code == 1
    assert "bad event line" in capsys.readouterr().err


@pytest.mark.parametrize("bad_events", ["0", "-5", "abc"])
def test_cli_rejects_nonpositive_or_noninteger_events(
    bad_events: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(SystemExit) as error:
        run_cli(monkeypatch, "demo", "--events", bad_events)
    assert error.value.code == 2
    assert capsys.readouterr().err


def test_cli_compare_requires_input_and_reports_missing_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    with pytest.raises(SystemExit) as missing_arg:
        run_cli(monkeypatch, "compare")
    assert missing_arg.value.code == 2
    assert "compare requires --input" in capsys.readouterr().err

    absent = tmp_path / "does-not-exist.csv"
    with pytest.raises(SystemExit) as missing_file:
        run_cli(
            monkeypatch, "compare", "--input", str(absent), "--output", str(tmp_path / "out.json")
        )
    assert missing_file.value.code == 1
    assert "chronos:" in capsys.readouterr().err


def test_cli_engine_selection_and_unavailable_native_message(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "ref.json"
    run_cli(monkeypatch, "demo", "--events", "50", "--engine", "reference", "--output", str(out))
    data = json.loads(out.read_text(encoding="utf-8"))
    assert data["engine"] == "reference"

    monkeypatch.setattr(engine_module, "find_spec", lambda _: None)
    with pytest.raises(SystemExit) as error:
        run_cli(
            monkeypatch,
            "demo",
            "--events",
            "50",
            "--engine",
            "native",
            "--output",
            str(tmp_path / "native.json"),
        )
    assert error.value.code == 1
    assert "native binding unavailable" in capsys.readouterr().err


def test_resolve_engine_rejects_unknown_name() -> None:
    with pytest.raises(ValueError, match="engine must be"):
        engine_module.resolve_engine("gpu")
