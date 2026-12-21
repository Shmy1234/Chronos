from __future__ import annotations

import json
import os
import subprocess
import tempfile
import zipfile
from pathlib import Path

from package_tauri import ARCHIVE, OUT_DIR


def verify(folder: Path) -> None:
    with zipfile.ZipFile(ARCHIVE) as package:
        package.extractall(folder)
    with zipfile.ZipFile(OUT_DIR / "chronos-desktop-win-x64.zip") as package:
        package.extractall(folder / "Tk")
    engine = folder / "chronos-engine.exe"
    tk = folder / "Tk" / "chronos-desktop" / "chronos-desktop.exe"
    notices = (folder / "THIRD_PARTY_NOTICES.txt").read_text(encoding="utf-8")
    for term in ("Bootloader Exception", "Wenzel Jakob", "tauri ", "webview2-com ", "rustls "):
        if term not in notices:
            raise RuntimeError(f"Missing notice: {term}")
    windows = Path(os.environ["SystemRoot"])
    env = os.environ.copy()
    env.update(PATH=f"{windows / 'System32'};{windows}", PYTHONPATH="", CHRONOS_SMOKE_EXIT="1")
    env.pop("PYTHONHOME", None)

    def run(program: Path, *args: str, expected: int = 0) -> bytes:
        result = subprocess.run(
            [program, *args], cwd=folder, env=env, capture_output=True, timeout=240
        )
        if result.returncode != expected or b"Traceback" in result.stderr:
            raise RuntimeError((args, result.returncode, result.stderr))
        return result.stderr if expected else result.stdout

    csv = folder / "local orders.csv"
    csv.write_text("private-row", encoding="utf-8")
    error = run(engine, "--input", str(csv), expected=1)
    if b"private-row" in error or b"Invalid Chronos CSV" not in error:
        raise RuntimeError("Invalid CSV handling")
    run(tk, "desktop", "--input", str(csv), expected=1)
    sample = ("--seed", "7", "--events", "2000")
    run(tk, "generate", *sample, "--output", str(csv))
    run(tk, "desktop", "--engine", "native", "--input", str(csv))
    output = folder / "oracle.json"
    run(tk, "compare", "--engine", "reference", "--input", str(csv), "--output", str(output))
    oracle = json.loads(output.read_bytes())
    if oracle.pop("engine") != "reference":
        raise RuntimeError("Expected reference")
    for args, seed in ((sample, 7), (("--input", str(csv)), None)):
        oracle["seed"] = seed
        for mode in ("auto", "native", "reference"):
            report = json.loads(run(engine, *args, "--engine", mode))
            if report.pop("engine") != ("reference" if mode == "reference" else "native"):
                raise RuntimeError(f"Wrong engine: {mode}")
            if report != oracle:
                raise RuntimeError(f"Replay mismatch: {mode}, seed {seed}")
    print(f"Verified 2,000 events and {len(oracle['frames'])} frames in {folder}")


if __name__ == "__main__":
    verify(Path(tempfile.mkdtemp(prefix="Chronos offline ")))
