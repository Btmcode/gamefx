/* GameFX yerel seed — node:sqlite yerine libsql (file:) kullanır.
 * Vercel'de uygulama ilk açılışta otomatik seed yapar (src/lib/db.ts).
 */
const { createClient } = require("@libsql/client");
const path = require("path");
const fs = require("fs");
const { runSeed } = require("./seedData.js");

const DB_URL =
  process.env.TURSO_DATABASE_URL ||
  `file:${process.env.SQLITE_PATH || path.join(process.cwd(), "data", "gamefx.db")}`;

(async () => {
  if (DB_URL.startsWith("file:") && DB_URL !== "file::memory:") {
    fs.mkdirSync(path.dirname(DB_URL.slice(5)), { recursive: true });
  }
  const client = createClient({ url: DB_URL, authToken: process.env.TURSO_AUTH_TOKEN });
  console.log("🌱 Seed çalışıyor:", DB_URL);
  await runSeed(client);
  const counts = {};
  for (const t of ["games", "servers", "users", "listings", "gb_quotes", "orders"]) {
    const r = await client.execute(`SELECT COUNT(*) AS c FROM ${t}`);
    counts[t] = Number(r.rows[0].c);
  }
  console.log("✅ Seed tamamlandı:", counts);
  console.log("   Demo hesaplar (şifre: demo1234) — örn: gamefx_demo@gamefx.io, altinpazar@gamefx.io");
  client.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
