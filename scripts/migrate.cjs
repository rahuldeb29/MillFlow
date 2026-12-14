require("./load-env.cjs");
const { spawnSync } = require("node:child_process");
const direct = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!direct) throw new Error("Missing database configuration");
const run = spawnSync(process.execPath, [require.resolve("prisma/build/index.js"), "migrate", "deploy"], {
  env: { ...process.env, DATABASE_URL: direct },
  encoding: "utf8",
});
// Never echo CLI connection diagnostics that might include a credential.
const output = (run.stdout || "") + (run.stderr || "");
if (run.status !== 0) console.error("Migration failed", output.match(/\bP\d{4}\b/)?.[0] || "");
else console.log(output.includes("Applying migration") ? "Pending migrations applied." : "Database migrations are current.");
process.exitCode = run.status ?? 1;
