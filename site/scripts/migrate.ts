import { runMigrations } from "../src/server/db";

async function main() {
  await runMigrations();
  console.log("Database migrations applied.");
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
