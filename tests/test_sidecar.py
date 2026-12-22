import sys
from pathlib import Path

import pytest
from desktop.sidecar import chronos_sidecar


def test_invalid_csv_is_private_and_recoverable(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    path = tmp_path / "local orders.csv"
    path.write_text("private-row", encoding="utf-8")
    monkeypatch.setattr(sys, "argv", ["engine", "--input", str(path), "--engine", "reference"])
    assert chronos_sidecar.main() == 1
    message = capsys.readouterr().err
    assert "private-row" not in message
    assert "Invalid Chronos CSV" in message
    path.write_text("1,A,1,B,100,5", encoding="utf-8")
    assert chronos_sidecar.main() == 0
