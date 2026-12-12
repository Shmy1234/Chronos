"""Build a portable Windows desktop distribution of Chronos using PyInstaller."""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "artifacts" / "portable"
WORK_DIR = ROOT / "artifacts" / "portable_build"
ENTRY = WORK_DIR / "entry_desktop.py"


def main() -> None:
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ENTRY.write_text(
        "import sys\n"
        "from chronos.__main__ import main\n"
        "if len(sys.argv) == 1:\n"
        "    sys.argv.append('desktop')\n"
        "main()\n",
        encoding="utf-8",
    )

    native_bins = list((ROOT / "src" / "chronos").glob("_chronos_native*.pyd"))
    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--clean",
        "--onedir",
        "--name",
        "chronos-desktop",
        "--distpath",
        str(OUT_DIR),
        "--workpath",
        str(WORK_DIR / "work"),
        "--specpath",
        str(WORK_DIR),
        "--paths",
        str(ROOT / "src"),
        "--hidden-import",
        "chronos._chronos_native",
    ]
    for binary in native_bins:
        cmd.extend(["--add-binary", f"{binary};chronos"])
    cmd.append(str(ENTRY))

    subprocess.run(cmd, check=True)
    bundle_dir = OUT_DIR / "chronos-desktop"
    exe = bundle_dir / "chronos-desktop.exe"
    if not exe.exists():
        raise SystemExit(f"Expected portable executable not found: {exe}")
    for doc_name in ("LICENSE", "README.md"):
        src = ROOT / doc_name
        if src.exists():
            shutil.copy2(src, bundle_dir / doc_name)
    (bundle_dir / "THIRD_PARTY_NOTICES.txt").write_text(
        "Chronos Portable Distribution - Bundled Runtime Notices\n"
        "=======================================================\n\n"
        "- Chronos: Apache License 2.0 (see LICENSE)\n"
        "- Python 3.11 runtime: Python Software Foundation License 2.0 (PSF-2.0)\n"
        "- Tcl/Tk runtime: Tcl/Tk License (BSD-style)\n"
        "- pybind11: BSD-3-Clause License\n"
        "- PyInstaller bootloader: GPL-2.0 with PyInstaller bootloader exception\n",
        encoding="utf-8",
    )
    zip_base = OUT_DIR / "chronos-desktop-win-x64"
    archive = shutil.make_archive(str(zip_base), "zip", root_dir=OUT_DIR, base_dir="chronos-desktop")
    print(f"Built portable bundle: {exe}")
    print(f"Built portable archive: {archive}")


if __name__ == "__main__":
    main()
