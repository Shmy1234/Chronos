from __future__ import annotations

import json
import os
import subprocess
import tempfile
import zipfile
from pathlib import Path

from build_portable import OUT_DIR
from build_tauri import LAUNCHER, TAURI, verify_build

ARCHIVE = OUT_DIR / "chronos-tauri-win-x64.zip"


def check_window(folder: Path, env: dict[str, str]) -> None:
    system = Path(os.environ["SystemRoot"]) / "System32"
    shell = system / "WindowsPowerShell" / "v1.0" / "powershell.exe"
    script = Path(__file__).resolve().with_name("check_window.ps1")
    env = env.copy()
    env.pop("CHRONOS_SMOKE_EXIT", None)
    env["WEBVIEW2_USER_DATA_FOLDER"] = str(folder / "local profile")
    env["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (
        "--force-renderer-accessibility --disable-background-networking "
        '--host-resolver-rules="MAP * ~NOTFOUND"'
    )
    process = subprocess.Popen([folder / LAUNCHER], cwd=folder, env=env)
    try:
        subprocess.run(
            [
                shell,
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-File",
                script,
                str(process.pid),
                folder,
            ],
            env=env,
            cwd=folder,
            check=True,
            timeout=150,
        )
    finally:
        if process.poll() is None:
            try:
                subprocess.run(
                    [system / "taskkill.exe", "/PID", str(process.pid), "/T", "/F"],
                    timeout=10,
                    capture_output=True,
                )
            finally:
                if process.poll() is None:
                    process.kill()
                process.wait(timeout=10)


def verify(folder: Path, candidate: Path = ARCHIVE) -> None:
    with zipfile.ZipFile(candidate) as package:
        package.extractall(folder)
    verify_build(TAURI, folder)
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
    check_window(folder, env)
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
    verify_build(TAURI, folder)
    print(f"Verified 2,000 events and {len(oracle['frames'])} frames in {folder}")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="Chronos offline ") as temp:
        verify(Path(temp))
