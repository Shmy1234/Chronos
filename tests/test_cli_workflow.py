import json
import sys
from pathlib import Path

import pytest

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
