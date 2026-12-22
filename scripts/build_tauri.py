from __future__ import annotations

import hashlib
import json
import subprocess
from pathlib import Path

TAURI = Path(__file__).resolve().parents[1] / "desktop" / "src-tauri"
TARGET = "x86_64-pc-windows-msvc"
LAUNCHER = "chronos-desktop.exe"
ENGINE = "chronos-engine.exe"


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inputs(crate: Path) -> dict[str, str]:
    paths = [crate / name for name in ("Cargo.toml", "Cargo.lock", "build.rs", "tauri.conf.json")]
    paths.append(crate / "binaries" / f"chronos-engine-{TARGET}.exe")
    for folder in (crate.parent / "ui", crate / "src", crate / "capabilities", crate / "icons"):
        paths.extend(path for path in folder.rglob("*") if path.is_file())
    return {path.relative_to(crate.parent).as_posix(): digest(path) for path in paths}


def receipt(crate: Path) -> Path:
    return crate / "target" / "chronos-release.json"


def verify_build(crate: Path, folder: Path) -> None:
    record = json.loads(receipt(crate).read_bytes())
    if inputs(crate) != record["inputs"]:
        raise RuntimeError("Stale Tauri inputs. Run scripts/build_tauri.py")
    for name in (LAUNCHER, ENGINE):
        if digest(folder / name) != record[name]:
            raise RuntimeError(f"Unexpected Tauri artifact: {name}")


def build(crate: Path) -> None:
    receipt(crate).unlink(missing_ok=True)
    target = crate / "target"
    release = target / "release"
    before = inputs(crate)
    flags = ["--release", "--locked", "--offline", "--target-dir", str(target)]
    subprocess.run(["cargo", "clean", "-p", "chronos-desktop", *flags], cwd=crate, check=True)
    for name in (LAUNCHER, ENGINE):
        (release / name).unlink(missing_ok=True)
    subprocess.run(
        ["cargo", "build", *flags, "--features", "custom-protocol"], cwd=crate, check=True
    )
    if inputs(crate) != before:
        raise RuntimeError("Tauri inputs changed during build")
    if digest(release / ENGINE) != before[f"src-tauri/binaries/chronos-engine-{TARGET}.exe"]:
        raise RuntimeError("Unexpected sidecar")
    record = {
        "inputs": before,
        LAUNCHER: digest(release / LAUNCHER),
        ENGINE: digest(release / ENGINE),
    }
    receipt(crate).write_text(json.dumps(record, indent=2), encoding="utf-8")


if __name__ == "__main__":
    build(TAURI)
