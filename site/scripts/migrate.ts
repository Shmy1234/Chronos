import { ensureDbReady } from "../src/server/db";

async function main() {
  await ensureDbReady();
  console.log("Database schema ready.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
