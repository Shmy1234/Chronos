import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { runPython } from "./python.mjs";

const generateOnly = process.argv.includes("--generate-only");
const noOpen = process.argv.includes("--no-open");
const workload = process.argv
  .slice(2)
  .filter((arg) => !["--generate-only", "--no-open"].includes(arg));

try {
  process.stdout.write(
    "Preparing seeded market replay and three simulated execution models...\n",
  );
  runPython([
    "-m",
    "chronos",
    "demo",
    ...workload,
    "--output",
    "dashboard/public/demo.json",
  ]);
  if (!generateOnly) {
    if (!existsSync("node_modules/vite/bin/vite.js")) {
      const npm = process.env.npm_execpath;
      if (!npm)
        throw new Error(
          "Run npm run demo, or install dependencies with npm ci first.",
        );
      const install = spawnSync(
        process.execPath,
        [npm, "ci", "--cache", "artifacts/npm-cache"],
        { stdio: "inherit" },
      );
      if (install.status !== 0) process.exit(install.status ?? 1);
    }
    process.stdout.write("Opening Chronos at http://127.0.0.1:5173\n");
    const args = [
      resolve("node_modules/vite/bin/vite.js"),
      "--host",
      "127.0.0.1",
      "--port",
      "5173",
      "--strictPort",
    ];
    if (!noOpen) args.push("--open");
    const server = spawnSync(process.execPath, args, { stdio: "inherit" });
    process.exit(server.status ?? 1);
  }
} catch (error) {
  process.stderr.write(
    `chronos: ${error instanceof Error ? error.message : error}\n`,
  );
  process.exitCode = 1;
}
