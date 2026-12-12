from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

from setuptools import Extension, setup
from setuptools.command.build_ext import build_ext
from setuptools.errors import ExecError


class CMakeExtension(Extension):
    def __init__(self, name: str) -> None:
        super().__init__(name, sources=[])


class OptionalCMakeBuild(build_ext):
    def build_extension(self, ext: Extension) -> None:
        require_native = os.environ.get("CHRONOS_REQUIRE_NATIVE", "").strip() == "1"
        cmake = shutil.which("cmake")
        if cmake is None:
            if require_native:
                raise RuntimeError("CHRONOS_REQUIRE_NATIVE=1 but cmake was not found")
            self.announce("cmake not found; building pure-Python reference wheel", level=2)
            return

        source_dir = Path(__file__).resolve().parent
        build_temp = Path(self.build_temp).resolve() / ext.name
        build_temp.mkdir(parents=True, exist_ok=True)
        ext_fullpath = Path(self.get_ext_fullpath(ext.name)).resolve()
        ext_dir = ext_fullpath.parent
        ext_dir.mkdir(parents=True, exist_ok=True)

        cfg = "Release"
        configure_cmd = [
            cmake,
            "-S",
            str(source_dir),
            "-B",
            str(build_temp),
            f"-DCMAKE_BUILD_TYPE={cfg}",
            f"-DPython_EXECUTABLE={sys.executable}",
            f"-DCMAKE_LIBRARY_OUTPUT_DIRECTORY={ext_dir}",
            f"-DCMAKE_RUNTIME_OUTPUT_DIRECTORY={ext_dir}",
        ]
        build_cmd = [
            cmake,
            "--build",
            str(build_temp),
            "--clean-first",
            "--target",
            "_chronos_native",
            "--config",
            cfg,
            "--parallel",
            "1",
        ]
        try:
            self.spawn(configure_cmd)
            self.spawn(build_cmd)
        except (OSError, ExecError) as error:
            if require_native:
                raise RuntimeError(f"Native extension build failed: {error}") from error
            self.announce(
                f"Native extension unavailable ({error}); continuing with reference wheel",
                level=2,
            )
            return

        candidate = source_dir / "src" / "chronos" / ext_fullpath.name
        if candidate.is_file():
            if candidate.resolve() != ext_fullpath:
                shutil.copy2(candidate, ext_fullpath)
            return
        if require_native:
            raise RuntimeError("Native extension built but binary was not found")


setup(
    ext_modules=[CMakeExtension("chronos._chronos_native")],
    cmdclass={"build_ext": OptionalCMakeBuild},
)
