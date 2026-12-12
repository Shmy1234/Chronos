from __future__ import annotations

import json
import os
import subprocess
import tempfile
import zipfile
from pathlib import Path

from build_portable import OUT_DIR, check_native


def verify(folder: Path) -> None:
    bundle = folder / "chronos-desktop"
    exe = bundle / "chronos-desktop.exe"
    check_native(bundle)
    notices = (bundle / "THIRD_PARTY_NOTICES.txt").read_text(encoding="utf-8")
    for term in (
        "Microsoft Distributable Code",
        "Apache License",
        "bzip2",
        "OpenSSL",
        "Tcl/Tk",
        "Stefan Krah",
        "liblzma",
        "Wenzel Jakob",
        "Bootloader Exception",
        "Jean-loup Gailly",
    ):
        if term not in notices:
            raise RuntimeError(f"Missing notice: {term}")
    if exe.name not in (bundle / "README.md").read_text(encoding="utf-8"):
        raise RuntimeError("Missing portable usage instructions")
    windows = Path(os.environ["SystemRoot"])
    env = os.environ.copy()
    env.update(PATH=f"{windows / 'System32'};{windows}", PYTHONPATH="", CHRONOS_SMOKE_EXIT="1")
    env.pop("PYTHONHOME", None)

    def run(*args: str, expected: int = 0) -> None:
        result = subprocess.run(
            [str(exe), *args], cwd=folder, env=env, capture_output=True, timeout=240
        )
        if result.returncode != expected or b"Traceback" in result.stderr:
            raise RuntimeError((args, result.returncode, result.stderr))

    run()
    run("--help")
    run("compare", "--input", "missing.csv", expected=1)
    run("invalid", expected=2)
    run("generate", "--events", "2000", "--output", "orders here.csv")
    reports = []
    for engine in ("reference", "native", "auto"):
        output = f"result {engine}.json"
        run(
            "compare",
            "--input",
            "orders here.csv",
            "--engine",
            engine,
            "--output",
            output,
        )
        report = json.loads((folder / output).read_bytes())
        if report.pop("engine") != ("reference" if engine == "reference" else "native"):
            raise RuntimeError(f"Unexpected engine for {engine}")
        reports.append(report)
    if reports[0] != reports[1] or reports[1] != reports[2]:
        raise RuntimeError("Replay mismatch")
    run("generate", "--events", "100000", "--output", "large.csv")
    run("desktop", "--input", "large.csv", "--engine", "native")
    with (folder / "large.csv").open("ab") as stream:
        stream.write(b"1000000000000,X,1\n")
    run("desktop", "--input", "large.csv", expected=1)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="Chronos acceptance ") as temp:
        with zipfile.ZipFile(OUT_DIR / "chronos-desktop-win-x64.zip") as archive:
            archive.extractall(temp)
        verify(Path(temp))
    print("Portable acceptance passed")
