/* GameFX seed — enucuzgb.com tersine mühendislik analizinden türetilmiş katalog.
 * Gerçek oyun/sunucu/item ADLARI ve fiyat verileri (olgu) kullanılır.
 * Telif haklı görseller/logolar KULLANILMAZ; ikonlar uygulama içi SVG'tir.
 * Node'un yerleşik node:sqlite modülünü kullanır (Node >= 22).
 */
const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "data", "gamefx.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL, cash REAL NOT NULL DEFAULT 100000, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS games (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, short TEXT NOT NULL, color TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS servers (id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL, game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS assets (id TEXT PRIMARY KEY, symbol TEXT UNIQUE NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, icon TEXT NOT NULL DEFAULT 'item', game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE, server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE, base_price REAL NOT NULL, price REAL NOT NULL, prev_price REAL NOT NULL, volume REAL NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS price_points (id TEXT PRIMARY KEY, asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, price REAL NOT NULL, t TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS idx_pp_asset_t ON price_points(asset_id, t);
CREATE TABLE IF NOT EXISTS holdings (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, qty REAL NOT NULL, avg_price REAL NOT NULL, UNIQUE(user_id, asset_id));
CREATE TABLE IF NOT EXISTS trades (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, side TEXT NOT NULL, qty REAL NOT NULL, price REAL NOT NULL, total REAL NOT NULL, t TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS watchlist (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE, UNIQUE(user_id, asset_id));
`);

const uid = () => crypto.randomUUID();

/* ---------- deterministic RNG (mulberry32) ---------- */
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randn(rng) {
  let u = 0,
    v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function asciiCode(name) {
  return name
    .toUpperCase()
    .replace(/İ/g, "I")
    .replace(/Ö/g, "O")
    .replace(/Ü/g, "U")
    .replace(/Ç/g, "C")
    .replace(/Ş/g, "S")
    .replace(/Ğ/g, "G")
    .replace(/[^A-Z0-9]/g, "");
}
function slugify(s) {
  return s
    .toLowerCase()
    .replace(/İ/g, "i")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ---------- catalog (reverse-engineered from enucuzgb.com) ---------- */
const GAMES = [
  { slug: "knight-online", name: "Knight Online", short: "KO", color: "#e63946" },
  { slug: "rise-online", name: "Rise Online", short: "RO", color: "#4895ef" },
];

const SERVERS = [
  { name: "ATLAS", gameSlug: "knight-online" },
  { name: "ORACLE", gameSlug: "knight-online" },
  { name: "LUNA", gameSlug: "knight-online" },
  { name: "CARNAC", gameSlug: "knight-online" },
  { name: "ZEROBİRLEŞİK", gameSlug: "knight-online" },
  { name: "DRYADS", gameSlug: "knight-online" },
  { name: "DESTAN", gameSlug: "knight-online" },
  { name: "MINARK", gameSlug: "knight-online" },
  { name: "OREADS", gameSlug: "knight-online" },
  { name: "GÖKTÜRK", gameSlug: "rise-online" },
  { name: "GORDON", gameSlug: "rise-online" },
  { name: "ARES", gameSlug: "rise-online" },
  { name: "ZENON", gameSlug: "rise-online" },
];

const TEMPLATES = {
  "knight-online": [
    { name: "Gold Bar (GB)", kind: "GB", icon: "gb", base: 42 },
    { name: "+8 Enion Bow", kind: "WEAPON", icon: "bow", base: 21500 },
    { name: "+8 Smite Hammer", kind: "WEAPON", icon: "hammer", base: 21500 },
    { name: "+7 Lobo Hammer", kind: "WEAPON", icon: "hammer", base: 27000 },
    { name: "+8 Gigantic Axe", kind: "WEAPON", icon: "axe", base: 26000 },
    { name: "Hepa's Iron Bow +8", kind: "WEAPON", icon: "bow", base: 42500 },
    { name: "Chitin Shield", kind: "SHIELD", icon: "shield", base: 60000 },
    { name: "+7 Rogue Shell", kind: "SHIELD", icon: "shield", base: 31000 },
    { name: "Old Ring of Life", kind: "ACCESSORY", icon: "ring", base: 3900 },
    { name: "Old Belt of Power", kind: "ACCESSORY", icon: "belt", base: 5200 },
    { name: "Stats Earring", kind: "ACCESSORY", icon: "earring", base: 7400 },
    { name: "Old Ring of Power", kind: "ACCESSORY", icon: "ring", base: 9800 },
    { name: "Cockatrice", kind: "PET", icon: "pet", base: 2000 },
    { name: "Snowman", kind: "PET", icon: "pet", base: 4500 },
    { name: "Gryphon", kind: "PET", icon: "pet", base: 12000 },
  ],
  "rise-online": [
    { name: "Gold Bar (GB)", kind: "GB", icon: "gb", base: 30 },
    { name: "Asedai Sword +9", kind: "WEAPON", icon: "sword", base: 18000 },
    { name: "Tarian Shield", kind: "SHIELD", icon: "shield", base: 22000 },
    { name: "Druid Staff +9", kind: "WEAPON", icon: "staff", base: 16500 },
    { name: "Knight Blade", kind: "WEAPON", icon: "sword", base: 24000 },
    { name: "Magic Ring", kind: "ACCESSORY", icon: "ring", base: 6200 },
    { name: "Guardian Belt", kind: "ACCESSORY", icon: "belt", base: 4800 },
    { name: "Battle Pet", kind: "PET", icon: "pet", base: 9000 },
    { name: "Phoenix Pet", kind: "PET", icon: "pet", base: 15000 },
  ],
};

function buildSpecs(server, rng) {
  const tpls = TEMPLATES[server.gameSlug];
  const code = asciiCode(server.name);
  const mult = 0.9 + rng() * 0.28;
  const out = [];
  const gb = tpls[0];
  out.push({
    symbol: `${server.short}-${code}-GB`,
    name: gb.name,
    kind: gb.kind,
    icon: gb.icon,
    basePrice: Math.round(gb.base * mult),
  });
  const rest = tpls.slice(1);
  const shuffled = [...rest].sort(() => rng() - 0.5).slice(0, 7);
  for (const t of shuffled) {
    out.push({
      symbol: `${server.short}-${code}-${asciiCode(t.name).slice(0, 10)}`,
      name: t.name,
      kind: t.kind,
      icon: t.icon,
      basePrice: Math.round(t.base * mult),
    });
  }
  return out;
}

function buildHistory(base, end, n, rng) {
  const pts = [];
  const now = Date.now();
  for (let i = 0; i < n; i++) {
    const frac = n === 1 ? 1 : i / (n - 1);
    const target = base + (end - base) * frac;
    const price = Math.max(0.01, target * (1 + randn(rng) * 0.012));
    pts.push({
      price: Math.round(price * 100) / 100,
      t: new Date(now - (n - 1 - i) * 5 * 60 * 1000).toISOString(),
    });
  }
  return pts;
}

const DEMO_USERS = [
  "KnightKing",
  "RiseBaron",
  "GoblinSlayer",
  "Lyna",
  "AthenaKO",
  "DeepTrader",
  "NoobMaster",
  "GameFX_Demo",
];

function main() {
  console.log("🧹 Temizleniyor...");
  db.exec("DELETE FROM trades; DELETE FROM holdings; DELETE FROM watchlist; DELETE FROM price_points; DELETE FROM assets; DELETE FROM servers; DELETE FROM games; DELETE FROM users;");

  console.log("🎮 Oyunlar ve sunucular ekleniyor...");
  const gameIds = {};
  const insGame = db.prepare("INSERT INTO games (id, slug, name, short, color) VALUES (?, ?, ?, ?, ?)");
  for (const g of GAMES) {
    const id = uid();
    gameIds[g.slug] = { id, short: g.short };
    insGame.run(id, g.slug, g.name, g.short, g.color);
  }

  const insServer = db.prepare("INSERT INTO servers (id, slug, name, game_id) VALUES (?, ?, ?, ?)");
  const insAsset = db.prepare(
    "INSERT INTO assets (id, symbol, name, kind, icon, game_id, server_id, base_price, price, prev_price, volume) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)"
  );
  const insPoint = db.prepare("INSERT INTO price_points (id, asset_id, price, t) VALUES (?, ?, ?, ?)");

  let assetCount = 0;
  const allAssetRows = [];
  db.exec("BEGIN");
  try {
    for (const s of SERVERS) {
      const game = gameIds[s.gameSlug];
      const serverId = uid();
      insServer.run(serverId, slugify(s.name + "-" + s.gameSlug), s.name, game.id);
      const rng = mulberry32(hashStr(s.name + s.gameSlug));
      const specs = buildSpecs({ ...s, short: game.short }, rng);
      for (const spec of specs) {
        const price = Math.round(spec.basePrice * (1 + randn(rng) * 0.04) * 100) / 100;
        const assetId = uid();
        insAsset.run(assetId, spec.symbol, spec.name, spec.kind, spec.icon, game.id, serverId, spec.basePrice, price, spec.basePrice);
        const hist = buildHistory(spec.basePrice, price, 120, rng);
        for (const p of hist) insPoint.run(uid(), assetId, p.price, p.t);
        allAssetRows.push({ id: assetId, price, symbol: spec.symbol });
        assetCount++;
      }
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  console.log(`   ✅ ${assetCount} varlık + fiyat geçmişi oluşturuldu`);

  console.log("👤 Demo kullanıcılar ve portföyler ekleniyor...");
  const pwHash = bcrypt.hashSync("demo1234", 10);
  const insUser = db.prepare("INSERT INTO users (id, email, name, password_hash, cash) VALUES (?, ?, ?, ?, ?)");
  const insHolding = db.prepare("INSERT INTO holdings (id, user_id, asset_id, qty, avg_price) VALUES (?, ?, ?, ?, ?)");
  const insTrade = db.prepare("INSERT INTO trades (id, user_id, asset_id, side, qty, price, total) VALUES (?, ?, ?, 'BUY', ?, ?, ?)");
  const insWatch = db.prepare("INSERT OR IGNORE INTO watchlist (id, user_id, asset_id) VALUES (?, ?, ?)");

  db.exec("BEGIN");
  try {
    for (const uname of DEMO_USERS) {
      const rng = mulberry32(hashStr(uname));
      const cash = Math.round(50000 + rng() * 180000);
      const userId = uid();
      insUser.run(userId, uname.toLowerCase() + "@gamefx.io", uname, pwHash, cash);
      const picks = [...allAssetRows].sort(() => rng() - 0.5).slice(0, 4 + Math.floor(rng() * 3));
      for (const a of picks) {
        const qty = Math.max(1, Math.round((cash * (0.05 + rng() * 0.12)) / a.price));
        const avg = Math.round(a.price * (0.9 + rng() * 0.2) * 100) / 100;
        const total = Math.round(qty * avg * 100) / 100;
        insHolding.run(uid(), userId, a.id, qty, avg);
        insTrade.run(uid(), userId, a.id, qty, avg, total);
      }
      if (uname === "GameFX_Demo") {
        for (const a of allAssetRows.slice(0, 4)) insWatch.run(uid(), userId, a.id);
      }
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  console.log(`   ✅ ${DEMO_USERS.length} demo kullanıcı oluşturuldu (şifre: demo1234)`);
  console.log("\n🎉 Seed tamamlandı!");
}

main();
db.close();
