import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type AnyDb =
  | ReturnType<typeof drizzleNeon<typeof schema>>
  | ReturnType<typeof drizzlePostgres<typeof schema>>
  | ReturnType<typeof drizzlePglite<typeof schema>>;

const INIT_SQL = `
CREATE TABLE IF NOT EXISTS "user" (
  "id" text PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "email" text NOT NULL UNIQUE,
  "email_verified" boolean DEFAULT false NOT NULL,
  "image" text,
  "role" text DEFAULT 'user' NOT NULL,
  "is_guest" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "session" (
  "id" text PRIMARY KEY NOT NULL,
  "expires_at" timestamp NOT NULL,
  "token" text NOT NULL UNIQUE,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL,
  "ip_address" text,
  "user_agent" text,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS "account" (
  "id" text PRIMARY KEY NOT NULL,
  "account_id" text NOT NULL,
  "provider_id" text NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "access_token" text,
  "refresh_token" text,
  "id_token" text,
  "access_token_expires_at" timestamp,
  "refresh_token_expires_at" timestamp,
  "scope" text,
  "password" text,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "verification" (
  "id" text PRIMARY KEY NOT NULL,
  "identifier" text NOT NULL,
  "value" text NOT NULL,
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "workspaces" (
  "id" text PRIMARY KEY NOT NULL,
  "owner_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "name" text NOT NULL,
  "read_only" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "folders" (
  "id" text PRIMARY KEY NOT NULL,
  "workspace_id" text NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "parent_id" text,
  "name" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "runs" (
  "id" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "summary" text NOT NULL,
  "seed" integer,
  "event_count" integer NOT NULL,
  "engine" text NOT NULL,
  "classification" text DEFAULT 'simulated' NOT NULL,
  "source" text DEFAULT 'seeded' NOT NULL,
  "owner_id" text REFERENCES "user"("id") ON DELETE CASCADE,
  "first_diff_event" integer,
  "first_diff_ts_ns" integer,
  "opt_pnl" integer NOT NULL,
  "real_pnl" integer NOT NULL,
  "pess_pnl" integer NOT NULL,
  "opt_pess_spread" integer NOT NULL,
  "book_hash" text NOT NULL,
  "trades" integer NOT NULL,
  "rejected" integer NOT NULL,
  "payload" jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
ALTER TABLE "runs" ADD COLUMN IF NOT EXISTS "owner_id" text REFERENCES "user"("id") ON DELETE CASCADE;
CREATE TABLE IF NOT EXISTS "library_items" (
  "id" text PRIMARY KEY NOT NULL,
  "workspace_id" text NOT NULL REFERENCES "workspaces"("id") ON DELETE CASCADE,
  "folder_id" text REFERENCES "folders"("id") ON DELETE SET NULL,
  "run_id" text NOT NULL REFERENCES "runs"("id") ON DELETE CASCADE,
  "kind" text DEFAULT 'replay' NOT NULL,
  "name" text NOT NULL,
  "starred" boolean DEFAULT false NOT NULL,
  "last_opened_at" timestamp DEFAULT now() NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "ai_usage" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "day" text NOT NULL,
  "count" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "ai_usage_user_day_idx" ON "ai_usage" ("user_id", "day");
CREATE TABLE IF NOT EXISTS "rate_limits" (
  "id" text PRIMARY KEY NOT NULL,
  "bucket" text NOT NULL,
  "window_key" text NOT NULL,
  "count" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "rate_limits_bucket_window_idx" ON "rate_limits" ("bucket", "window_key");
CREATE TABLE IF NOT EXISTS "device_codes" (
  "code" text PRIMARY KEY NOT NULL,
  "user_code" text NOT NULL UNIQUE,
  "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
  "token" text UNIQUE,
  "status" text DEFAULT 'pending' NOT NULL,
  "expires_at" timestamp NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);
`;

const globalForDb = globalThis as unknown as {
  chronosDb?: AnyDb;
  chronosPglite?: PGlite;
  chronosDbReady?: Promise<void>;
};

function createDb(): { db: AnyDb; ready: Promise<void> } {
  const url = process.env.DATABASE_URL || "";
  if (url.startsWith("postgres") && url.includes("neon.tech")) {
    const sql = neon(url);
    return { db: drizzleNeon(sql, { schema }), ready: Promise.resolve() };
  }
  if (url.startsWith("postgres") && !url.startsWith("pglite:")) {
    const client = postgres(url, { max: 5, prepare: false });
    const db = drizzlePostgres(client, { schema });
    const ready = client.unsafe(INIT_SQL).then(() => undefined);
    return { db, ready };
  }
  const dataDir =
    url.startsWith("pglite:") && url.length > 7
      ? url.slice(7)
      : path.join(process.cwd(), ".data", "pglite");
  if (dataDir !== "memory") {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const pglite = dataDir === "memory" ? new PGlite() : new PGlite(dataDir);
  globalForDb.chronosPglite = pglite;
  const db = drizzlePglite(pglite, { schema });
  const ready = pglite.exec(INIT_SQL).then(() => undefined);
  return { db, ready };
}

function getOrCreate(): { db: AnyDb; ready: Promise<void> } {
  if (!globalForDb.chronosDb || !globalForDb.chronosDbReady) {
    const created = createDb();
    globalForDb.chronosDb = created.db;
    globalForDb.chronosDbReady = created.ready;
  }
  return { db: globalForDb.chronosDb, ready: globalForDb.chronosDbReady };
}

export const db = getOrCreate().db;

function migrationStatements(): string[] {
  const migrationFile = path.join(process.cwd(), "drizzle", "0000_initial.sql");
  const raw = fs.existsSync(migrationFile) ? fs.readFileSync(migrationFile, "utf-8") : INIT_SQL;
  return raw
    .split(";")
    .map((stmt) => stmt.trim())
    .filter((stmt) => stmt.length > 0);
}

export async function runMigrations(): Promise<void> {
  const url = process.env.DATABASE_URL || "";
  const statements = migrationStatements();
  if (url.startsWith("postgres") && url.includes("neon.tech")) {
    const sqlClient = neon(url);
    for (const stmt of statements) {
      await sqlClient.query(stmt);
    }
    return;
  }
  if (url.startsWith("postgres") && !url.startsWith("pglite:")) {
    const client = postgres(url, { max: 1, prepare: false });
    try {
      for (const stmt of statements) {
        await client.unsafe(stmt);
      }
    } finally {
      await client.end();
    }
    return;
  }
  await ensureDbReady();
}

export async function ensureDbReady(): Promise<void> {
  await getOrCreate().ready;
}

export { schema };
