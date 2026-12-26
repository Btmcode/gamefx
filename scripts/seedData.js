/* GameFX — şema + demo veri (tek kaynak).
 * Hem yerel seed scripti (scripts/seed.cjs) hem de uygulama içi
 * otomatik-seed (Vercel /tmp durumunda) bu modülü kullanır.
 *
 * Veri modeli, enucuzgb.com tersine mühendislik analizinden türetilmiştir.
 * Gerçek oyun/sunucu/item ADLARI ve gözlemlenen fiyatlar (olgu) kullanılır;
 * telif haklı görsel/logo KOPYALANMAZ. İlanlar demo hesaplardandır —
 * gerçek kullanıcılar kendi ilanlarını oluşturur.
 */

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  discord TEXT,
  whatsapp TEXT,
  city TEXT,
  usdt_address TEXT,
  usdt_network TEXT NOT NULL DEFAULT 'TRC20',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS games (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short TEXT NOT NULL,
  color TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS servers (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS listings (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'ITEM',
  title TEXT NOT NULL,
  item_name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'item',
  price REAL NOT NULL,
  stock REAL NOT NULL DEFAULT 1,
  unit_label TEXT NOT NULL DEFAULT 'adet',
  description TEXT,
  contact_discord TEXT,
  contact_whatsapp TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_listings_status_created ON listings(status, created_at DESC);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  qty REAL NOT NULL,
  unit_price REAL NOT NULL,
  total REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  buyer_note TEXT,
  pay_method TEXT NOT NULL DEFAULT 'USDT',
  usdt_amount REAL,
  usdt_rate REAL,
  pay_address TEXT,
  pay_network TEXT,
  tx_hash TEXT,
  payment_reported_at TEXT,
  payment_confirmed INTEGER NOT NULL DEFAULT 0,
  payment_confirmed_at TEXT,
  product_name TEXT,
  game_slug TEXT,
  product_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id, created_at DESC);
CREATE TABLE IF NOT EXISTS holdings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  product_key TEXT NOT NULL,
  available REAL NOT NULL DEFAULT 0,
  locked REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, game_slug, product_key)
);
CREATE INDEX IF NOT EXISTS idx_holdings_user ON holdings(user_id, game_slug, product_key);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_order ON messages(order_id, created_at ASC);
CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, listing_id)
);
CREATE TABLE IF NOT EXISTS gb_quotes (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  buy_price REAL NOT NULL,
  sell_price REAL NOT NULL,
  stock REAL NOT NULL DEFAULT 0,
  note TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(seller_id, game_id, server_id)
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  order_id TEXT UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
/* Kaynak satıcı sitelerinden doğrudan çekilen canlı GB fiyatları (bkz. src/lib/collector.ts).
   buy_price/sell_price 1 GB başına TRY; en az biri dolu olmalı (uygulama katmanı doğrular). */
CREATE TABLE IF NOT EXISTS source_quotes (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  source_name TEXT NOT NULL,
  game_slug TEXT NOT NULL,
  server_name TEXT NOT NULL,
  buy_price REAL,
  sell_price REAL,
  source_url TEXT,
  fetched_at TEXT NOT NULL,
  UNIQUE(source, game_slug, server_name)
);
/* Borsa terminali: bekleyen limit emirler (gerçek emir defteri) */
CREATE TABLE IF NOT EXISTS trade_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  product_key TEXT NOT NULL,
  product_name TEXT NOT NULL,
  side TEXT NOT NULL,
  price REAL NOT NULL,
  qty REAL NOT NULL,
  remaining REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_trade_orders_book ON trade_orders(product_key, side, price, created_at);
/* Borsa terminali: gerçekleşen işlemler (mum grafikleri bunlardan üretilir) */
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  game_slug TEXT NOT NULL,
  product_key TEXT NOT NULL,
  product_name TEXT NOT NULL,
  price REAL NOT NULL,
  qty REAL NOT NULL,
  buy_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sell_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  buy_order_id TEXT,
  sell_order_id TEXT,
  settlement_order_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_trades_product_time ON trades(product_key, created_at DESC);
/* Kaynak fiyat geçmişi (toplayıcı her çekimde yazar; grafik çizgisi için) */
CREATE TABLE IF NOT EXISTS quote_history (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  game_slug TEXT NOT NULL,
  product_key TEXT NOT NULL,
  buy_price REAL,
  sell_price REAL,
  captured_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quote_history ON quote_history(product_key, captured_at DESC);
`;

/* bcrypt("demo1234") */
const DEMO_HASH = "$2a$10$ukbbYh4dupZTqXGnJJ9ODu6AnuGeUGcV82kkhBI0eYtUVwV7t1j3S";

const GAMES = [
  { id: "game-ko", slug: "knight-online", name: "Knight Online", short: "KO", color: "#e63946" },
  { id: "game-ro", slug: "rise-online", name: "Rise Online", short: "RO", color: "#4895ef" },
  { id: "game-cs2", slug: "cs2", name: "Counter-Strike 2", short: "CS2", color: "#f0a500" },
  { id: "game-pubgm", slug: "pubg-mobile", name: "PUBG Mobile", short: "PUBGM", color: "#f2a900" },
  { id: "game-lol", slug: "league-of-legends", name: "League of Legends", short: "LoL", color: "#0ac8b9" },
  { id: "game-val", slug: "valorant", name: "Valorant", short: "VAL", color: "#ff4655" },
];

const SERVERS = [
  { id: "srv-atlas", name: "ATLAS", gameId: "game-ko" },
  { id: "srv-oracle", name: "ORACLE", gameId: "game-ko" },
  { id: "srv-luna", name: "LUNA", gameId: "game-ko" },
  { id: "srv-carnac", name: "CARNAC", gameId: "game-ko" },
  { id: "srv-zerobirlesik", name: "ZEROBİRLEŞİK", gameId: "game-ko" },
  { id: "srv-dryads", name: "DRYADS", gameId: "game-ko" },
  { id: "srv-destan", name: "DESTAN", gameId: "game-ko" },
  { id: "srv-minark", name: "MINARK", gameId: "game-ko" },
  { id: "srv-oreads", name: "OREADS", gameId: "game-ko" },
  { id: "srv-gokturk", name: "GÖKTÜRK", gameId: "game-ro" },
  { id: "srv-gordon", name: "GORDON", gameId: "game-ro" },
  { id: "srv-ares", name: "ARES", gameId: "game-ro" },
  { id: "srv-zenon", name: "ZENON", gameId: "game-ro" },
  /* Yeni oyunlarda sunucu yerine platform/bölge (schema gereği tek kayıt) */
  { id: "srv-cs2-steam", name: "Steam", gameId: "game-cs2" },
  { id: "srv-pubgm-mobil", name: "Mobil", gameId: "game-pubgm" },
  { id: "srv-lol-tr", name: "TR", gameId: "game-lol" },
  { id: "srv-val-eu", name: "EU", gameId: "game-val" },
];

/* Satıcılar (demo hesaplar) */
const SELLERS = [
  { id: "user-altinpazar", email: "altinpazar@gamefx.io", name: "AltınPazar", discord: "altinpazar", city: "İstanbul" },
  { id: "user-oyundeposu", email: "oyundeposu@gamefx.io", name: "OyunDeposu", discord: "oyundeposu", city: "Ankara" },
  { id: "user-hizlipazar", email: "hizlipazar@gamefx.io", name: "HızlıPazar", discord: "hizlipazar", city: "İzmir" },
  { id: "user-garantioyun", email: "garanti-oyun@gamefx.io", name: "GarantiOyun", discord: "garanti.oyun", city: "Bursa" },
  { id: "user-efsaneoyun", email: "efsaneoyun@gamefx.io", name: "EfsaneOyun", discord: "efsaneoyun", city: "Antalya" },
  { id: "user-oyunkrali", email: "oyunkrali@gamefx.io", name: "OyunKralı", discord: "oyunkrali", city: "Konya" },
  { id: "user-uludaggolden", email: "uludaggolden@gamefx.io", name: "UludağGolden", discord: "uludaggolden", city: "Bursa" },
  { id: "user-kabasakal", email: "kabasakal@gamefx.io", name: "Kabasakal", discord: "kabasakal", city: "Trabzon" },
  { id: "user-oyunarenasi", email: "oyunarenasi@gamefx.io", name: "OyunArenası", discord: "oyunarenasi", city: "Eskişehir" },
];

const PLAYERS = [
  { id: "user-knightking", email: "knightking@gamefx.io", name: "KnightKing", discord: "knightking", city: "İstanbul" },
  { id: "user-risebaron", email: "risebaron@gamefx.io", name: "RiseBaron", discord: "risebaron", city: "Ankara" },
  { id: "user-goblinslayer", email: "goblinslayer@gamefx.io", name: "GoblinSlayer", discord: "goblinslayer.tr", city: "İzmir" },
  { id: "user-lyna", email: "lyna@gamefx.io", name: "Lyna", discord: "lyna.ko", city: "Bursa" },
  { id: "user-athenako", email: "athenako@gamefx.io", name: "AthenaKO", discord: "athenako", city: "Antalya" },
  { id: "user-deeptrader", email: "deeptrader@gamefx.io", name: "DeepTrader", discord: "deeptrader", city: "İstanbul" },
  { id: "user-demo", email: "gamefx_demo@gamefx.io", name: "GameFX_Demo", discord: "gamefx_demo", city: "İstanbul" },
];

/* Demo TRC20 cüzdan adresi üretir (geçerli formatta, sahte adres — para göndermeyin!) */
function fakeTronWallet(seedStr) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let out = "T";
  let x = h >>> 0;
  for (let i = 0; i < 33; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    out += alphabet[x % alphabet.length];
  }
  return out;
}
const WALLET_USERS = new Set([...SELLERS.map((s) => s.id), "user-demo"]);

/* İlanlar: [sellerId, serverId, category, title, itemName, icon, price, stock, unitLabel] */
const LISTINGS = [
  // GB satış ilanları (satıcılar) — fiyatlar Aralık 2026 gerçek piyasa seviyesine göre:
  // yeni 1M sunucuları (ATLAS/ORACLE/LUNA/CARNAC) ~1.150-1.500 ₺/GB, eski 10M sunucuları ~235-363 ₺/GB.
  ["user-altinpazar", "srv-atlas", "GB", "Gold Bar (GB) — ATLAS", "Gold Bar (GB)", "gb", 1200, 850, "1 GB"],
  ["user-oyundeposu", "srv-oracle", "GB", "Gold Bar (GB) — ORACLE", "Gold Bar (GB)", "gb", 1360, 600, "1 GB"],
  ["user-garantioyun", "srv-luna", "GB", "Gold Bar (GB) — LUNA", "Gold Bar (GB)", "gb", 1150, 400, "1 GB"],
  ["user-oyunarenasi", "srv-carnac", "GB", "Gold Bar (GB) — CARNAC", "Gold Bar (GB)", "gb", 1500, 500, "1 GB"],
  ["user-hizlipazar", "srv-destan", "GB", "Gold Bar (GB) — DESTAN", "Gold Bar (GB)", "gb", 363, 300, "1 GB"],
  ["user-uludaggolden", "srv-zerobirlesik", "GB", "Gold Bar (GB) — ZEROBİRLEŞİK", "Gold Bar (GB)", "gb", 237, 450, "1 GB"],
  ["user-oyunkrali", "srv-minark", "GB", "Gold Bar (GB) — MINARK", "Gold Bar (GB)", "gb", 240, 250, "1 GB"],
  ["user-kabasakal", "srv-dryads", "GB", "Gold Bar (GB) — DRYADS", "Gold Bar (GB)", "gb", 235, 350, "1 GB"],
  ["user-efsaneoyun", "srv-oreads", "GB", "Gold Bar (GB) — OREADS", "Gold Bar (GB)", "gb", 325, 200, "1 GB"],
  ["user-altinpazar", "srv-gokturk", "GB", "Gold Bar (GB) — GÖKTÜRK", "Gold Bar (GB)", "gb", 335, 700, "1 GB"],
  ["user-oyundeposu", "srv-ares", "GB", "Gold Bar (GB) — ARES", "Gold Bar (GB)", "gb", 310, 500, "1 GB"],
  ["user-efsaneoyun", "srv-gordon", "GB", "Gold Bar (GB) — GORDON", "Gold Bar (GB)", "gb", 300, 300, "1 GB"],
  ["user-garantioyun", "srv-zenon", "GB", "Gold Bar (GB) — ZENON", "Gold Bar (GB)", "gb", 320, 400, "1 GB"],
  // Knight Online eşyaları (oyuncular)
  ["user-knightking", "srv-atlas", "ITEM", "+8 Enion Bow — ATLAS", "+8 Enion Bow", "bow", 21500, 1, "adet"],
  ["user-goblinslayer", "srv-carnac", "ITEM", "+7 Lobo Hammer — CARNAC", "+7 Lobo Hammer", "hammer", 27000, 1, "adet"],
  ["user-lyna", "srv-oracle", "ITEM", "Chitin Shield — ORACLE", "Chitin Shield", "shield", 60000, 1, "adet"],
  ["user-deeptrader", "srv-luna", "ITEM", "Hepa's Iron Bow +8 — LUNA", "Hepa's Iron Bow +8", "bow", 42500, 1, "adet"],
  ["user-knightking", "srv-destan", "ITEM", "+8 Smite Hammer — DESTAN", "+8 Smite Hammer", "hammer", 21500, 1, "adet"],
  ["user-athenako", "srv-atlas", "ITEM", "Old Ring of Life — ATLAS", "Old Ring of Life", "ring", 3900, 3, "adet"],
  ["user-goblinslayer", "srv-atlas", "PET", "Gryphon (Pet) — ATLAS", "Gryphon", "pet", 12000, 1, "adet"],
  ["user-lyna", "srv-oracle", "PET", "Snowman (Pet) — ORACLE", "Snowman", "pet", 4500, 2, "adet"],
  ["user-deeptrader", "srv-carnac", "ITEM", "+8 Gigantic Axe — CARNAC", "+8 Gigantic Axe", "axe", 26000, 1, "adet"],
  ["user-knightking", "srv-minark", "ITEM", "Old Ring of Power — MINARK", "Old Ring of Power", "ring", 9800, 1, "adet"],
  // Rise Online eşyaları
  ["user-risebaron", "srv-gokturk", "ITEM", "Asedai Sword +9 — GÖKTÜRK", "Asedai Sword +9", "sword", 18000, 1, "adet"],
  ["user-demo", "srv-ares", "ITEM", "Tarian Shield — ARES", "Tarian Shield", "shield", 22000, 1, "adet"],
  ["user-risebaron", "srv-gordon", "ITEM", "Knight Blade — GORDON", "Knight Blade", "sword", 24000, 1, "adet"],
  ["user-deeptrader", "srv-zenon", "ITEM", "Magic Ring — ZENON", "Magic Ring", "ring", 6200, 2, "adet"],
  ["user-lyna", "srv-gokturk", "PET", "Phoenix Pet — GÖKTÜRK", "Phoenix Pet", "pet", 15000, 1, "adet"],
  // Knight Cash
  ["user-altinpazar", "srv-atlas", "KC", "Knight Cash 100 KC — ATLAS", "Knight Cash (100 KC)", "kc", 65, 40, "100 KC paketi"],
  ["user-oyundeposu", "srv-oracle", "KC", "Knight Cash 500 KC — ORACLE", "Knight Cash (500 KC)", "kc", 315, 12, "500 KC paketi"],
  ["user-garantioyun", "srv-luna", "KC", "Knight Cash 100 KC — LUNA", "Knight Cash (100 KC)", "kc", 63, 25, "100 KC paketi"],
  // CS2 eşyaları (borsa terminali ürünleri)
  ["user-deeptrader", "srv-cs2-steam", "ITEM", "AK-47 | Redline (Field-Tested)", "AK-47 | Redline (Field-Tested)", "item", 4500, 3, "adet"],
  ["user-deeptrader", "srv-cs2-steam", "ITEM", "AWP | Asiimov (Field-Tested)", "AWP | Asiimov (Field-Tested)", "item", 9500, 2, "adet"],
  ["user-altinpazar", "srv-cs2-steam", "ITEM", "Karambit | Doppler (Factory New)", "Karambit | Doppler (Factory New)", "sword", 85000, 1, "adet"],
  ["user-deeptrader", "srv-cs2-steam", "ITEM", "M4A1-S | Hyper Beast (Minimal Wear)", "M4A1-S | Hyper Beast (Minimal Wear)", "item", 6200, 2, "adet"],
  ["user-altinpazar", "srv-cs2-steam", "ITEM", "Sport Gloves | Vice (Minimal Wear)", "Sport Gloves | Vice (Minimal Wear)", "item", 210000, 1, "adet"],
  // PUBG Mobile UC (oyun parası)
  ["user-altinpazar", "srv-pubgm-mobil", "CURRENCY", "PUBG Mobile UC 60", "UC 60", "kc", 34, 200, "60 UC"],
  ["user-altinpazar", "srv-pubgm-mobil", "CURRENCY", "PUBG Mobile UC 325", "UC 325", "kc", 175, 150, "325 UC"],
  ["user-garantioyun", "srv-pubgm-mobil", "CURRENCY", "PUBG Mobile UC 660", "UC 660", "kc", 345, 120, "660 UC"],
  // League of Legends (RP + karakter/hesap)
  ["user-garantioyun", "srv-lol-tr", "CURRENCY", "LoL RP 1380", "RP 1380", "kc", 450, 80, "1380 RP"],
  ["user-garantioyun", "srv-lol-tr", "CURRENCY", "LoL RP 2800", "RP 2800", "kc", 890, 60, "2800 RP"],
  ["user-lyna", "srv-lol-tr", "ACCOUNT", "LoL Hesap — Challenger TR (Tüm Şampiyonlar)", "Challenger Hesap (TR)", "item", 18500, 1, "hesap"],
  // Valorant VP
  ["user-oyundeposu", "srv-val-eu", "CURRENCY", "Valorant VP 475", "VP 475", "kc", 165, 200, "475 VP"],
  ["user-oyundeposu", "srv-val-eu", "CURRENCY", "Valorant VP 1000", "VP 1000", "kc", 330, 150, "1000 VP"],
];

const serverGame = Object.fromEntries(SERVERS.map((s) => [s.id, s.gameId]));

/* deterministic pseudo-random (LCG) */
function lcg(seed) {
  let a = seed >>> 0;
  return function () {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

function iso(daysAgo, hoursAgo = 0) {
  return new Date(Date.now() - daysAgo * 86400000 - hoursAgo * 3600000).toISOString();
}

async function runSeed(client) {
  await client.executeMultiple(`
    DROP TABLE IF EXISTS reviews;
    DROP TABLE IF EXISTS trades;
    DROP TABLE IF EXISTS trade_orders;
    DROP TABLE IF EXISTS quote_history;
    DROP TABLE IF EXISTS source_quotes;
    DROP TABLE IF EXISTS messages;
    DROP TABLE IF EXISTS orders;
    DROP TABLE IF EXISTS favorites;
    DROP TABLE IF EXISTS gb_quotes;
    DROP TABLE IF EXISTS listings;
    DROP TABLE IF EXISTS price_points;
    DROP TABLE IF EXISTS holdings;
    DROP TABLE IF EXISTS trades;
    DROP TABLE IF EXISTS watchlist;
    DROP TABLE IF EXISTS assets;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS servers;
    DROP TABLE IF EXISTS games;
  `);
  await client.executeMultiple(SCHEMA_SQL);

  const exec = (sql, args) => client.execute({ sql, args });

  for (const g of GAMES) {
    await exec("INSERT INTO games (id, slug, name, short, color) VALUES (?, ?, ?, ?, ?)", [g.id, g.slug, g.name, g.short, g.color]);
  }
  for (const s of SERVERS) {
    await exec("INSERT INTO servers (id, slug, name, game_id) VALUES (?, ?, ?, ?)", [
      s.id,
      s.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      s.name,
      s.gameId,
    ]);
  }
  for (const u of [...SELLERS, ...PLAYERS]) {
    await exec(
      "INSERT INTO users (id, email, name, password_hash, discord, whatsapp, city, usdt_address, usdt_network, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        u.id, u.email, u.name, DEMO_HASH, u.discord,
        "0555 000 0" + u.id.length + u.id.charCodeAt(2) % 10 + u.id.charCodeAt(3) % 10,
        u.city,
        WALLET_USERS.has(u.id) ? fakeTronWallet(u.id) : null,
        "TRC20",
        iso(120, u.id.length),
      ]
    );
  }

  let li = 0;
  for (const [sellerId, serverId, category, title, itemName, icon, price, stock, unitLabel] of LISTINGS) {
    li++;
    await exec(
      `INSERT INTO listings (id, seller_id, game_id, server_id, category, title, item_name, icon, price, stock, unit_label, description, contact_discord, status, views, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?, ?)`,
      [
        "lst-" + li,
        sellerId,
        serverGame[serverId],
        serverId,
        category,
        title,
        itemName,
        icon,
        price,
        stock,
        unitLabel,
        "Temiz teslimat, hızlı iletişim. Detaylar için mesajlaşın.",
        null,
        40 + ((li * 37) % 900),
        iso(Math.floor(li / 4), li % 24),
        iso(Math.floor(li / 4), li % 24),
      ]
    );
  }

  /* GB teklif tahtası: satıcıların alış/satış teklifleri */
  const rng = lcg(987654321);
  const koSellers = SERVERS.filter((s) => s.gameId === "game-ko");
  const roSellers = SERVERS.filter((s) => s.gameId === "game-ro");
  const sellerPool = SELLERS.map((s) => s.id);
  let qi = 0;
  const quoteFor = async (server, base, count) => {
    const start = Math.floor(rng() * sellerPool.length);
    for (let k = 0; k < count; k++) {
      const sellerId = sellerPool[(start + k * 3) % sellerPool.length];
      const sell = Math.round(base * (1 + (rng() - 0.4) * 0.025) * 100) / 100;
      const buy = Math.round(sell * (1 - 0.015 - rng() * 0.02) * 100) / 100;
      qi++;
      await exec(
        "INSERT INTO gb_quotes (id, seller_id, game_id, server_id, buy_price, sell_price, stock, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ["q-" + qi, sellerId, server.gameId, server.id, buy, sell, 100 + Math.floor(rng() * 800), iso(0, qi % 20), iso(6, qi % 20)]
      );
    }
  };
  /* Aralık 2026 gerçek piyasa seviyeleri (satış ₺/GB, sunucuya göre) */
  const BASE_BY_SERVER = {
    "srv-atlas": 1200, "srv-oracle": 1360, "srv-luna": 1150, "srv-carnac": 1500,
    "srv-zerobirlesik": 237, "srv-dryads": 235, "srv-destan": 363, "srv-minark": 240, "srv-oreads": 325,
    "srv-gokturk": 335, "srv-gordon": 300, "srv-ares": 310, "srv-zenon": 320,
  };
  for (const s of koSellers) await quoteFor(s, BASE_BY_SERVER[s.id] ?? 1200, 3);
  for (const s of roSellers) await quoteFor(s, BASE_BY_SERVER[s.id] ?? 310, 2);

  /* Demo geçmiş: tamamlanmış siparişler + yorumlar + mesajlar */
  const orders = [
    // [id, listingId, buyer, seller, qty, status, daysAgo]
    ["ord-1", "lst-1", "user-knightking", "user-altinpazar", 100, "COMPLETED", 5],
    ["ord-2", "lst-14", "user-lyna", "user-knightking", 1, "COMPLETED", 3],
    ["ord-3", "lst-24", "user-deeptrader", "user-risebaron", 1, "COMPLETED", 2],
    ["ord-4", "lst-16", "user-goblinslayer", "user-lyna", 1, "PENDING", 0],
  ];
  const listingPrice = Object.fromEntries(LISTINGS.map((l, i) => ["lst-" + (i + 1), l[6]]));
  const userById = Object.fromEntries([...SELLERS, ...PLAYERS].map((u) => [u.id, u]));
  for (const [id, listingId, buyerId, sellerId, qty, status, daysAgo] of orders) {
    const unit = listingPrice[listingId];
    const total = Math.round(qty * unit * 100) / 100;
    const hasWallet = WALLET_USERS.has(sellerId);
    await exec(
      `INSERT INTO orders (id, listing_id, buyer_id, seller_id, qty, unit_price, total, status, buyer_note,
         pay_method, usdt_amount, usdt_rate, pay_address, pay_network, tx_hash, payment_reported_at, payment_confirmed, payment_confirmed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'USDT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, listingId, buyerId, sellerId, qty, unit, total, status, "Merhaba, ilan için yazıyorum.",
        hasWallet ? Math.round((total / 38) * 1e6) / 1e6 : null,
        hasWallet ? 38 : null,
        hasWallet ? fakeTronWallet(sellerId) : null,
        hasWallet ? "TRC20" : null,
        status === "COMPLETED" ? "demo" + id.replace("-", "") + "txhashornek00000000000000000001" : null,
        status === "COMPLETED" ? iso(daysAgo, 3) : null,
        status === "COMPLETED" ? 1 : 0,
        status === "COMPLETED" ? iso(daysAgo, 2) : null,
        iso(daysAgo, 3), iso(daysAgo, 2),
      ]
    );
  }
  const reviews = [
    ["rev-1", "ord-1", "user-knightking", "user-altinpazar", 5, "GB'ler 5 dakikada teslim edildi, sorunsuz."],
    ["rev-2", "ord-2", "user-lyna", "user-knightking", 4, "Yayın temizdi, iletişim hızlıydı."],
    ["rev-3", "ord-3", "user-deeptrader", "user-risebaron", 5, "Güvenilir satıcı, tavsiye ederim."],
  ];
  for (const r of reviews) {
    await exec("INSERT INTO reviews (id, order_id, buyer_id, seller_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [...r, iso(2, 5)]);
  }
  const messages = [
    ["msg-1", "ord-1", "user-knightking", "Merhaba, 100 GB alım için sipariş oluşturdum."],
    ["msg-2", "ord-1", "user-altinpazar", "Merhaba, GC'ye geçtim bile. İyi oyunlar!"],
  ];
  for (const m of messages) {
    await exec("INSERT INTO messages (id, order_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)", [...m, iso(5, 2)]);
  }
  await exec("INSERT INTO favorites (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)", ["fav-1", "user-demo", "lst-14", iso(1, 4)]);
  await exec("INSERT INTO favorites (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)", ["fav-2", "user-demo", "lst-1", iso(1, 3)]);

  /* Borsa terminali demo geçmişi: son 14 güne yayılmış işlemler (demo hesaplar arası)
     + defterde bekleyen açık emirler. Bunlar demo ortam kayıtlarıdır; canlı emirler
     gerçek kullanıcılar arasında oluşur ve mumlar onlardan da beslenir. */
  const tradeRng = lcg(42424242);
  const userPool = [...SELLERS, ...PLAYERS].map((u) => u.id);
  const pickUser = (exclude) => {
    let u = userPool[Math.floor(tradeRng() * userPool.length)];
    while (u === exclude) u = userPool[Math.floor(tradeRng() * userPool.length)];
    return u;
  };
  const INSTRUMENTS_SEED = [
    // GB çiftleri: [gameSlug, productKey, productName, basePrice, qtyMax]
    ...SERVERS.filter((s) => s.gameId === "game-ko" || s.gameId === "game-ro").map((s) => [
      s.gameId === "game-ko" ? "knight-online" : "rise-online",
      `GB:${s.name}`,
      `Gold Bar (GB) — ${s.name}`,
      BASE_BY_SERVER[s.id] ?? 300,
      400,
    ]),
    ["cs2", "AK-47 | REDLINE", "AK-47 | Redline (Field-Tested)", 4500, 1],
    ["cs2", "AWP | ASIIMOV", "AWP | Asiimov (Field-Tested)", 9500, 1],
    ["cs2", "KARAMBIT | DOPPLER", "Karambit | Doppler (Factory New)", 85000, 1],
    ["cs2", "M4A1-S | HYPER BEAST", "M4A1-S | Hyper Beast (Minimal Wear)", 6200, 1],
    ["cs2", "SPORT GLOVES | VICE", "Sport Gloves | Vice (Minimal Wear)", 210000, 1],
    ["pubg-mobile", "UC 60", "PUBG Mobile UC 60", 34, 20],
    ["pubg-mobile", "UC 325", "PUBG Mobile UC 325", 175, 12],
    ["pubg-mobile", "UC 660", "PUBG Mobile UC 660", 345, 8],
    ["league-of-legends", "RP 1380", "LoL RP 1380", 450, 10],
    ["league-of-legends", "RP 2800", "LoL RP 2800", 890, 6],
    ["league-of-legends", "LOL HESAP CHALLENGER", "LoL Hesap — Challenger TR", 18500, 1],
    ["valorant", "VP 475", "Valorant VP 475", 165, 20],
    ["valorant", "VP 1000", "Valorant VP 1000", 330, 12],
  ];
  let ti = 0;
  for (const [gameSlug, productKey, productName, base, qtyMax] of INSTRUMENTS_SEED) {
    let drift = 0;
    const days = productKey.startsWith("GB:") ? 14 : 10;
    for (let d = days - 1; d >= 0; d--) {
      const n = productKey.startsWith("GB:") ? 1 + Math.floor(tradeRng() * 3) : 1 + Math.floor(tradeRng() * 2);
      for (let k = 0; k < n; k++) {
        drift = Math.max(-0.07, Math.min(0.07, drift + (tradeRng() - 0.5) * 0.03));
        const price = Math.round(base * (1 + drift) * 100) / 100;
        const qty = qtyMax <= 1 ? 1 : 1 + Math.floor(tradeRng() * qtyMax);
        const sellerId = pickUser(null);
        const buyerId = pickUser(sellerId);
        ti++;
        await exec(
          "INSERT INTO trades (id, game_slug, product_key, product_name, price, qty, buy_user_id, sell_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ["trd-" + ti, gameSlug, productKey, productName, price, qty, buyerId, sellerId, iso(d, Math.floor(tradeRng() * 20))]
        );
      }
    }
    /* Açık emirler: GB çiftlerinde alış+satış likiditesi, diğer ürünlerde satış emri */
    const isGb = productKey.startsWith("GB:");
    const openOrders = isGb
      ? [
          ["SELL", Math.round(base * 1.006 * 100) / 100, 100 + Math.floor(tradeRng() * 400)],
          ["SELL", Math.round(base * 1.014 * 100) / 100, 100 + Math.floor(tradeRng() * 400)],
          ["BUY", Math.round(base * 0.994 * 100) / 100, 100 + Math.floor(tradeRng() * 300)],
          ["BUY", Math.round(base * 0.986 * 100) / 100, 100 + Math.floor(tradeRng() * 300)],
        ]
      : [["SELL", base, 1 + Math.floor(tradeRng() * 3)]];
    for (const [side, price, qty] of openOrders) {
      ti++;
      await exec(
        "INSERT INTO trade_orders (id, user_id, game_slug, product_key, product_name, side, price, qty, remaining, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)",
        ["to-" + ti, pickUser(null), gameSlug, productKey, productName, side, price, qty, qty, iso(0, Math.floor(tradeRng() * 10)), iso(0, 1)]
      );
    }
  }
  /* Demo bakiyeleri: açık satış emirlerindeki kilit + kullanılabilir bakiye */
  await exec(
    "INSERT INTO holdings (id, user_id, game_slug, product_key, available, locked, updated_at) SELECT 'h-seed-' || user_id || '-' || game_slug || '-' || product_key, user_id, game_slug, product_key, CASE WHEN product_key LIKE 'GB:%' THEN 5000 ELSE 5 END, SUM(remaining), ? FROM trade_orders WHERE side = 'SELL' AND status IN ('OPEN', 'PARTIAL') GROUP BY user_id, game_slug, product_key",
    [iso(0, 0)]
  );
  void userById;
}

module.exports = { SCHEMA_SQL, runSeed, DEMO_HASH };
