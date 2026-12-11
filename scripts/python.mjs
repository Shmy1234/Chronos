import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

export function runPython(args) {
  const candidates = [
    ".venv/Scripts/python.exe",
    ".venv/bin/python",
    "artifacts/tools/python/python.exe",
    "python3",
    "python",
  ];
  const interpreter = candidates.find((candidate) => {
    if (candidate.includes("/") && !existsSync(candidate)) return false;
    return (
      spawnSync(candidate, [
        "-c",
        "import sys; sys.exit(sys.version_info < (3, 11))",
      ]).status === 0
    );
  });
  if (!interpreter)
    throw new Error(
      "Python 3.11+ is required. Use the devcontainer or install Python.",
    );
  const result = spawnSync(interpreter, args, {
    stdio: "inherit",
    env: { ...process.env, PYTHONPATH: resolve("src") },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
