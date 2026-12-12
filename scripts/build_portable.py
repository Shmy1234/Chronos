from __future__ import annotations

import filecmp
import importlib.metadata
import shutil
import subprocess
import sys
import sysconfig
from pathlib import Path

import pefile

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "artifacts" / "release"
WORK_DIR = ROOT / "artifacts" / "portable_build"
ENTRY = WORK_DIR / "entry_desktop.py"


def check_native(folder: Path) -> Path:
    modules = list(folder.rglob("_chronos_native*.pyd"))
    expected = "_chronos_native" + sysconfig.get_config_var("EXT_SUFFIX")
    if len(modules) != 1 or modules[0].name != expected:
        raise RuntimeError(f"Expected exactly one {expected}, found {modules}")
    with pefile.PE(str(modules[0])) as binary:
        imports = {
            item.dll.decode().lower()
            for table in ("DIRECTORY_ENTRY_IMPORT", "DIRECTORY_ENTRY_DELAY_IMPORT")
            for item in getattr(binary, table, [])
        }
        allowed = {"python311.dll", "kernel32.dll", "advapi32.dll", "user32.dll"}
        if (
            binary.FILE_HEADER.Machine != 0x8664
            or "python311.dll" not in imports
            or imports - allowed
        ):
            raise RuntimeError(
                f"Unexpected native architecture or runtime imports: {sorted(imports)}"
            )
    return modules[0]


def build_release() -> Path:
    if sys.platform != "win32" or sys.version_info[:3] != (3, 11, 9):
        raise RuntimeError("Portable runtime notices target Windows CPython 3.11.9")
    build = WORK_DIR / "release-cmake"
    subprocess.run(
        [
            "cmake",
            "-S",
            str(ROOT),
            "-B",
            str(build),
            "-A",
            "x64",
            f"-DPython_EXECUTABLE={sys.executable}",
            "-DCMAKE_MSVC_RUNTIME_LIBRARY=MultiThreaded",
        ],
        check=True,
    )
    subprocess.run(
        [
            "cmake",
            "--build",
            str(build),
            "--config",
            "Release",
            "--clean-first",
            "--target",
            "_chronos_native",
            "--parallel",
            "1",
        ],
        check=True,
    )
    native = check_native(ROOT / "src" / "chronos")
    copy = WORK_DIR / native.name
    shutil.copy2(native, copy)
    return copy


def notices() -> str:
    sections = [
        "Chronos - Apache 2.0 (see LICENSE)\n"
        "CPython 3.11.9 including Microsoft Distributable Code (VCRUNTIME140.dll), "
        "bzip2, OpenSSL 3.0.13 (libcrypto-3.dll, Apache 2.0, Copyright 1998-2024 "
        "The OpenSSL Project Authors), Tcl/Tk 8.6.12",
        (Path(sys.base_prefix) / "LICENSE.txt").read_text(encoding="utf-8"),
    ]
    for name, file in [
        ("libmpdec (_decimal)", "mpdecimal"),
        ("XZ 5.2.5 liblzma (_lzma)", "xz"),
        ("zlib 1.3.1", "zlib"),
    ]:
        sections.extend(
            [name, (ROOT / "docs" / "portable" / f"{file}.txt").read_text(encoding="utf-8")]
        )
    for name, file in [("pybind11", "LICENSE"), ("PyInstaller", "COPYING.txt")]:
        dist = importlib.metadata.distribution(name)
        (path,) = [
            entry for entry in dist.files or [] if entry.name == file and "licenses" in entry.parts
        ]
        sections.extend([f"{name} {dist.version}", path.read_text(encoding="utf-8")])
    return "\n\n".join(sections)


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

    release = build_release()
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
    cmd.append(str(ENTRY))

    subprocess.run(cmd, check=True)
    bundle_dir = OUT_DIR / "chronos-desktop"
    exe = bundle_dir / "chronos-desktop.exe"
    if not exe.exists():
        raise SystemExit(f"Expected portable executable not found: {exe}")
    bundled = check_native(bundle_dir)
    if not filecmp.cmp(release, bundled, shallow=False):
        raise RuntimeError("Bundled native module differs from Release build")
    shutil.copy2(ROOT / "LICENSE", bundle_dir)
    shutil.copy2(ROOT / "docs" / "portable" / "README.md", bundle_dir)
    (bundle_dir / "THIRD_PARTY_NOTICES.txt").write_text(notices(), encoding="utf-8")
    subprocess.run(
        [
            str(exe),
            "demo",
            "--engine",
            "native",
            "--events",
            "100",
            "--output",
            str(WORK_DIR / "smoke.json"),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    zip_base = OUT_DIR / "chronos-desktop-win-x64"
    archive = shutil.make_archive(
        str(zip_base), "zip", root_dir=OUT_DIR, base_dir="chronos-desktop"
    )
    print(f"Built portable bundle: {exe}")
    print(f"Built portable archive: {archive}")


if __name__ == "__main__":
    main()
