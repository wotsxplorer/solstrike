// Apply a .sql file to the Sol Striker Supabase project via the Management API.
//
// Usage:  node scripts/apply-sql.mjs <path-to-sql-file>
//
// Reads SUPABASE_PAT (a Supabase personal access token, sbp_...) and
// SUPABASE_PROJECT_REF from .env.local. No DB password needed — DDL runs
// through POST /v1/projects/{ref}/database/query.
//
// GOTCHA (documented in docs/RESUME.md): Cloudflare in front of the Management
// API blocks some default user agents, so we send a curl-style UA.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnvLocal() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2];
      }
    }
  } catch {
    // no .env.local — rely on the ambient environment
  }
}

async function main() {
  loadEnvLocal();

  const sqlPath = process.argv[2];
  if (!sqlPath) {
    console.error("usage: node scripts/apply-sql.mjs <path-to-sql-file>");
    process.exit(2);
  }

  const pat = process.env.SUPABASE_PAT;
  const ref = process.env.SUPABASE_PROJECT_REF || "jszuoiymdkdengpioatj";
  if (!pat) {
    console.error("Missing SUPABASE_PAT (sbp_...) in .env.local or env.");
    process.exit(2);
  }

  const query = readFileSync(resolve(process.cwd(), sqlPath), "utf8");

  const res = await fetch(
    `https://api.supabase.com/v1/projects/${ref}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        "Content-Type": "application/json",
        "User-Agent": "curl/8.4.0",
      },
      body: JSON.stringify({ query }),
    },
  );

  const text = await res.text();
  if (!res.ok) {
    console.error(`HTTP ${res.status} ${res.statusText}`);
    console.error(text);
    process.exit(1);
  }
  console.log(`OK ${res.status} — applied ${sqlPath}`);
  if (text && text.trim() && text.trim() !== "[]") console.log(text);
}

main().catch((e) => {
  console.error(e?.message || e);
  process.exit(1);
});
