import platform
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIDECAR_DIR = Path(__file__).resolve().parent
BINARIES_DIR = ROOT / "desktop" / "src-tauri" / "binaries"


def target_triple() -> str:
    machine = platform.machine().lower()
    if sys.platform == "win32":
        return "x86_64-pc-windows-msvc"
    if sys.platform == "darwin":
        return "aarch64-apple-darwin" if "arm" in machine else "x86_64-apple-darwin"
    return "x86_64-unknown-linux-gnu"


def main() -> int:
    BINARIES_DIR.mkdir(parents=True, exist_ok=True)
    triple = target_triple()
    ext = ".exe" if sys.platform == "win32" else ""
    out_name = f"chronos-engine-{triple}{ext}"
    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--onefile",
        "--clean",
        "--name",
        f"chronos-engine-{triple}",
        "--paths",
        str(ROOT / "src"),
        str(SIDECAR_DIR / "chronos_sidecar.py"),
    ]
    result = subprocess.run(cmd, cwd=SIDECAR_DIR, check=False)
    if result.returncode != 0:
        return result.returncode
    built = SIDECAR_DIR / "dist" / out_name
    if not built.exists():
        sys.stderr.write(f"Expected sidecar binary at {built}\n")
        return 1
    shutil.copy2(built, BINARIES_DIR / out_name)
    print(f"Copied sidecar to {BINARIES_DIR / out_name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
