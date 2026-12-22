from __future__ import annotations

import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import check_tauri
import package_tauri
from build_tauri import ENGINE, LAUNCHER, TAURI, digest, receipt, verify_build
from build_portable import OUT_DIR


class PackagingTests(unittest.TestCase):
    def setUp(self) -> None:
        stage = tempfile.TemporaryDirectory(prefix="Chronos substitution ")
        self.addCleanup(stage.cleanup)
        root = Path(stage.name)
        self.crate = root / "desktop" / "src-tauri"
        self.release = self.crate / "target" / "release"
        self.release.mkdir(parents=True)
        for name in ("Cargo.toml", "Cargo.lock", "build.rs", "tauri.conf.json"):
            shutil.copy2(TAURI / name, self.crate)
        for name in ("src", "icons", "capabilities", "binaries"):
            shutil.copytree(TAURI / name, self.crate / name)
        shutil.copytree(TAURI.parent / "ui", self.crate.parent / "ui")
        shutil.copy2(receipt(TAURI), receipt(self.crate))
        for name in (ENGINE, LAUNCHER):
            shutil.copy2(TAURI / "target" / "release" / name, self.release)
        verify_build(self.crate, self.release)
        self.archive = root / "good.zip"
        shutil.copy2(check_tauri.ARCHIVE, self.archive)
        self.enterContext(patch.object(package_tauri, "ARCHIVE", self.archive))
        self.enterContext(patch.object(package_tauri, "TAURI", self.crate))
        self.enterContext(patch.object(check_tauri, "TAURI", self.crate))

    def rejected(self, message: str) -> None:
        original = digest(self.archive)
        with self.assertRaisesRegex(RuntimeError, message):
            package_tauri.main()
        self.assertEqual(digest(self.archive), original)

    def test_substitution(self) -> None:
        shutil.copy2(OUT_DIR / "chronos-desktop" / LAUNCHER, self.release)
        self.rejected("Unexpected Tauri artifact")
        bad = self.archive.with_name("substitution.zip")
        with zipfile.ZipFile(bad, "w") as package:
            for name in (LAUNCHER, ENGINE):
                package.write(self.release / name, name)
        with self.assertRaisesRegex(RuntimeError, "Unexpected Tauri artifact"):
            check_tauri.verify(self.archive.parent / "bad extraction", bad)

    def test_broken_launcher(self) -> None:
        (self.release / LAUNCHER).write_bytes(b"broken")
        self.rejected("Unexpected Tauri artifact")

    def test_stale_ui(self) -> None:
        (self.crate.parent / "ui" / "app.js").write_bytes(b"changed")
        self.rejected("Stale Tauri inputs")

    def test_failed_smoke(self) -> None:
        with (
            patch.object(package_tauri, "write_candidate", lambda path: path.write_bytes(b"new")),
            patch.object(package_tauri, "verify", side_effect=RuntimeError("failed smoke")),
        ):
            self.rejected("failed smoke")


if __name__ == "__main__":
    unittest.main()
