from __future__ import annotations

import filecmp
import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from build_portable import OUT_DIR, ROOT
from build_tauri import TARGET, TAURI, digest, verify_build
from check_tauri import ARCHIVE, verify
from PyInstaller.archive.readers import CArchiveReader


def crate_notices() -> str:
    result = subprocess.run(
        [
            "cargo",
            "metadata",
            "--format-version",
            "1",
            "--locked",
            "--offline",
            "--filter-platform",
            TARGET,
            "--features",
            "custom-protocol",
        ],
        cwd=TAURI,
        capture_output=True,
        check=True,
    )
    sections = []
    for package in json.loads(result.stdout)["packages"]:
        if not package["source"]:
            continue
        folder = Path(package["manifest_path"]).parent
        sections.append(
            f"{package['name']} {package['version']} - {package['license']}\n"
            f"https://crates.io/crates/{package['name']}/{package['version']}"
        )
        for path in sorted(folder.iterdir()):
            if path.is_file() and path.name.lower().startswith(
                ("license", "licence", "copying", "notice")
            ):
                sections.append(path.read_text(encoding="utf-8"))
    return "\n\n".join(sections)


def check_runtime(portable: Path, archive: CArchiveReader) -> None:
    base = Path(sys.base_prefix)
    dlls = {path.name.lower(): path for path in portable.rglob("*.dll")}
    for path in dlls.values():
        if not any(
            source.is_file() and filecmp.cmp(source, path, shallow=False)
            for source in (base / path.name, base / "DLLs" / path.name)
        ):
            raise RuntimeError(f"Unexpected runtime DLL: {path.name}")
    for entry in archive.toc:
        if entry.lower().endswith(".dll"):
            match = dlls.get(Path(entry).name.lower())
            if match is None or archive.extract(entry) != match.read_bytes():
                raise RuntimeError(f"Unexpected engine DLL: {entry}")


def write_candidate(candidate: Path) -> None:
    release = TAURI / "target" / "release"
    verify_build(TAURI, release)
    engine = release / "chronos-engine.exe"
    source = TAURI / "binaries" / f"chronos-engine-{TARGET}.exe"
    if not filecmp.cmp(engine, source, shallow=False):
        raise RuntimeError("Rebuild Tauri after building the sidecar")
    portable = OUT_DIR / "chronos-desktop"
    archive = CArchiveReader(str(engine))
    check_runtime(portable, archive)
    (binding,) = [key for key in archive.toc if Path(key).match("_chronos_native*.pyd")]
    (native,) = portable.rglob("_chronos_native*.pyd")
    if archive.extract(binding) != native.read_bytes():
        raise RuntimeError("Release bindings differ")
    notices = (portable / "THIRD_PARTY_NOTICES.txt").read_text(encoding="utf-8")
    combined = notices + "\n\nRust build inventory and shipped license files\n" + crate_notices()
    with zipfile.ZipFile(candidate, "w", zipfile.ZIP_DEFLATED) as package:
        for path in (
            release / "chronos-desktop.exe",
            engine,
            ROOT / "LICENSE",
            TAURI.parent / "README.md",
        ):
            package.write(path, path.name)
        package.writestr("THIRD_PARTY_NOTICES.txt", combined)


def main() -> None:
    with tempfile.TemporaryDirectory(dir=OUT_DIR, prefix="Tauri candidate ") as stage:
        candidate = Path(stage) / ARCHIVE.name
        write_candidate(candidate)
        expected = digest(candidate)
        with tempfile.TemporaryDirectory(prefix="Chronos offline ") as temp:
            verify(Path(temp), candidate)
        if digest(candidate) != expected:
            raise RuntimeError("Candidate changed during verification")
        candidate.replace(ARCHIVE)
    print(ARCHIVE)


if __name__ == "__main__":
    main()
