import { ensureRunsSeeded } from "../src/server/runs/loader";
import { ensureGuestWorkspace } from "../src/server/runs/seed";

async function main() {
  await ensureRunsSeeded();
  await ensureGuestWorkspace(false);
  console.log("Seeded Chronos runs and guest workspace.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
