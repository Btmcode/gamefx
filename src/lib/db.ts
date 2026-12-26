import { createClient, type Client, type InValue } from "@libsql/client";
import fs from "fs";
import path from "path";
import crypto from "crypto";
// Şema + seed tek kaynağı (CommonJS JS dosyası, yerel seed scriptiyle paylaşılır)
// eslint-disable-next-line import/no-relative-packages
import seedData from "../../scripts/seedData.js";

const { SCHEMA_SQL, runSeed } = seedData as {
  SCHEMA_SQL: string;
  runSeed: (client: Client) => Promise<void>;
};

/**
 * GameFX veri katmanı — @libsql/client üzerinde asenkron repository.
 *
 * - Yerel geliştirme: `file:data/gamefx.db` (SQLITE_PATH ile değişir)
 * - Vercel: SQLITE_PATH=/tmp/gamefx.db + ilk açılışta otomatik demo-seed
 * - Kalıcı üretim: TURSO_DATABASE_URL + TURSO_AUTH_TOKEN (Turso/libsql uyumlu)
 *   veya aynı SQL şemasıyla herhangi bir SQLite/libsql uzak sunucu.
 */

let clientSingleton: Client | null = null;
let initPromise: Promise<void> | null = null;

export function getClient(): Client {
  if (clientSingleton) return clientSingleton;
  const remote = process.env.TURSO_DATABASE_URL;
  let url: string;
  if (remote) {
    url = remote;
  } else if (process.env.SQLITE_PATH) {
    url = `file:${process.env.SQLITE_PATH}`;
  } else {
    url = `file:${path.join(process.cwd(), "data", "gamefx.db")}`;
  }
  if (url.startsWith("file:/") && url !== "file::memory:") {
    try {
      fs.mkdirSync(path.dirname(url.slice(5)), { recursive: true });
    } catch {
      /* Vercel /tmp zaten var */
    }
  }
  clientSingleton = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  return clientSingleton;
}

/** Şemayı uygula; veritabanı boşsa demo verisini yükle (Vercel uyumu). */
export async function ensureDb(): Promise<Client> {
  const client = getClient();
  if (!initPromise) {
    initPromise = (async () => {
      await client.executeMultiple(SCHEMA_SQL);
      /* Açılış göçleri: mevcut (eski şemalı) veritabanlarına yeni sütunlar ekler.
         Sütun zaten varsa hata yutulur. */
      const migrations = [
        "ALTER TABLE users ADD COLUMN usdt_address TEXT",
        "ALTER TABLE users ADD COLUMN usdt_network TEXT NOT NULL DEFAULT 'TRC20'",
        "ALTER TABLE orders ADD COLUMN pay_method TEXT NOT NULL DEFAULT 'USDT'",
        "ALTER TABLE orders ADD COLUMN usdt_amount REAL",
        "ALTER TABLE orders ADD COLUMN usdt_rate REAL",
        "ALTER TABLE orders ADD COLUMN pay_address TEXT",
        "ALTER TABLE orders ADD COLUMN pay_network TEXT",
        "ALTER TABLE orders ADD COLUMN tx_hash TEXT",
        "ALTER TABLE orders ADD COLUMN payment_reported_at TEXT",
        "ALTER TABLE orders ADD COLUMN payment_confirmed INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE orders ADD COLUMN payment_confirmed_at TEXT",
        "ALTER TABLE orders ADD COLUMN escrow_verified INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE orders ADD COLUMN escrow_verified_at TEXT",
        "ALTER TABLE orders ADD COLUMN escrow_amount_usdt REAL",
        "ALTER TABLE orders ADD COLUMN escrow_released_at TEXT",
        "ALTER TABLE orders ADD COLUMN escrow_release_tx TEXT",
        "ALTER TABLE orders ADD COLUMN fee_usdt REAL",
        "ALTER TABLE orders ADD COLUMN fee_rate REAL",
        "ALTER TABLE orders ADD COLUMN seller_payout_usdt REAL",
        "ALTER TABLE users ADD COLUMN is_verified INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE users ADD COLUMN verified_at TEXT",
        `CREATE TABLE IF NOT EXISTS password_resets (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          token_hash TEXT NOT NULL,
          expires_at TEXT NOT NULL,
          used_at TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )`,
        "CREATE INDEX IF NOT EXISTS idx_password_resets_hash ON password_resets(token_hash)",
        `CREATE TABLE IF NOT EXISTS source_quotes (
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
        )`,
        `CREATE TABLE IF NOT EXISTS trade_orders (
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
        )`,
        "CREATE INDEX IF NOT EXISTS idx_trade_orders_book ON trade_orders(product_key, side, price, created_at)",
        `CREATE TABLE IF NOT EXISTS trades (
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
        )`,
        "CREATE INDEX IF NOT EXISTS idx_trades_product_time ON trades(product_key, created_at DESC)",
        `CREATE TABLE IF NOT EXISTS quote_history (
          id TEXT PRIMARY KEY,
          source TEXT NOT NULL,
          game_slug TEXT NOT NULL,
          product_key TEXT NOT NULL,
          buy_price REAL,
          sell_price REAL,
          captured_at TEXT NOT NULL
        )`,
        "CREATE INDEX IF NOT EXISTS idx_quote_history ON quote_history(product_key, captured_at DESC)",
        `CREATE TABLE IF NOT EXISTS holdings (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          game_slug TEXT NOT NULL,
          product_key TEXT NOT NULL,
          available REAL NOT NULL DEFAULT 0,
          locked REAL NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE(user_id, game_slug, product_key)
        )`,
        "CREATE INDEX IF NOT EXISTS idx_holdings_user ON holdings(user_id, game_slug, product_key)",
      ];
      for (const sql of migrations) {
        try {
          await client.execute(sql);
        } catch {
          /* sütun zaten var */
        }
      }
      /* orders tablosu rebuild'i: listing_id nullable + product_name/game_slug.
         Eski DB'lerde product_name eksikse tabloyu güvenli şekilde yeniden kurar. */
      try {
        const cols = await client.execute("PRAGMA table_info(orders)");
        const hasProduct = cols.rows.some((row) => str((row as Record<string, unknown>).name) === "product_name");
        if (!hasProduct) {
          await client.execute("PRAGMA foreign_keys = OFF");
          await client.executeMultiple(`
            CREATE TABLE orders_new (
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
              created_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            INSERT INTO orders_new (id, listing_id, buyer_id, seller_id, qty, unit_price, total, status, buyer_note, pay_method, usdt_amount, usdt_rate, pay_address, pay_network, tx_hash, payment_reported_at, payment_confirmed, payment_confirmed_at, created_at, updated_at)
            SELECT id, listing_id, buyer_id, seller_id, qty, unit_price, total, status, buyer_note, pay_method, usdt_amount, usdt_rate, pay_address, pay_network, tx_hash, payment_reported_at, payment_confirmed, payment_confirmed_at, created_at, updated_at FROM orders;
            DROP TABLE orders;
            ALTER TABLE orders_new RENAME TO orders;
            CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id, created_at DESC);
            CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id, created_at DESC);
          `);
          await client.execute("PRAGMA foreign_keys = ON");
        }
      } catch {
        /* rebuild başarısızsa eski şema ile devam (listing'li siparişler çalışır) */
        try { await client.execute("PRAGMA foreign_keys = ON"); } catch { /* ignore */ }
      }
      /* orders.product_key: borsa takaslarında bakiye iadesi için */
      try {
        const cols2 = await client.execute("PRAGMA table_info(orders)");
        const hasPk = cols2.rows.some((row) => str((row as Record<string, unknown>).name) === "product_key");
        if (!hasPk) await client.execute("ALTER TABLE orders ADD COLUMN product_key TEXT");
      } catch {
        /* ignore */
      }
      const r = await client.execute("SELECT COUNT(*) AS c FROM games");
      if (Number(r.rows[0].c) === 0) {
        await runSeed(client);
      }
    })().catch((e) => {
      initPromise = null;
      throw e;
    });
  }
  await initPromise;
  return client;
}

export function uid(): string {
  return crypto.randomUUID();
}
const nowIso = () => new Date().toISOString();
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => String(v ?? "");

/* ------------------------------------------------------------------ */
/* Tipler                                                              */
/* ------------------------------------------------------------------ */

export interface UserRow {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  discord: string | null;
  whatsapp: string | null;
  city: string | null;
  usdtAddress: string | null;
  usdtNetwork: string;
  isVerified: boolean;
  verifiedAt: string | null;
  createdAt: string;
}

export interface GameRow {
  id: string;
  slug: string;
  name: string;
  short: string;
  color: string;
  servers: { id: string; slug: string; name: string; gameId: string }[];
}

export interface ListingRow {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerCity: string | null;
  gameId: string;
  gameSlug: string;
  gameName: string;
  gameShort: string;
  gameColor: string;
  serverId: string;
  serverName: string;
  category: string;
  title: string;
  itemName: string;
  icon: string;
  price: number;
  stock: number;
  unitLabel: string;
  description: string | null;
  contactDiscord: string | null;
  contactWhatsapp: string | null;
  status: string;
  views: number;
  createdAt: string;
  updatedAt: string;
  sellerRating: number | null;
  sellerRatingCount: number;
  sellerCompleted: number;
  sellerVerified: boolean;
}

export interface OrderRow {
  id: string;
  listingId: string | null;
  listingTitle: string;
  listingIcon: string;
  productName: string | null;
  productKey: string | null;
  gameSlug: string | null;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  qty: number;
  unitPrice: number;
  total: number;
  status: string;
  buyerNote: string | null;
  payMethod: string;
  usdtAmount: number | null;
  usdtRate: number | null;
  payAddress: string | null;
  payNetwork: string | null;
  txHash: string | null;
  paymentReportedAt: string | null;
  paymentConfirmed: boolean;
  paymentConfirmedAt: string | null;
  escrowVerified: boolean;
  escrowVerifiedAt: string | null;
  escrowAmountUsdt: number | null;
  escrowReleasedAt: string | null;
  escrowReleaseTx: string | null;
  feeUsdt: number | null;
  feeRate: number | null;
  sellerPayoutUsdt: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteRow {
  id: string;
  sellerId: string;
  sellerName: string;
  gameId: string;
  gameSlug: string;
  gameName: string;
  gameShort: string;
  gameColor: string;
  serverId: string;
  serverName: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  note: string | null;
  updatedAt: string;
}

export interface BoardRow {
  gameId: string;
  gameSlug: string;
  gameName: string;
  gameShort: string;
  gameColor: string;
  serverId: string;
  serverName: string;
  bestBuy: number;
  bestSell: number;
  quoteCount: number;
  totalStock: number;
}

export interface SellerStats {
  rating: number | null;
  ratingCount: number;
  completed: number;
  activeListings: number;
}

/* ------------------------------------------------------------------ */
/* Kullanıcılar                                                        */
/* ------------------------------------------------------------------ */

function mapUser(r: Record<string, unknown>): UserRow {
  return {
    id: str(r.id),
    email: str(r.email),
    name: str(r.name),
    passwordHash: str(r.password_hash),
    discord: r.discord ? str(r.discord) : null,
    whatsapp: r.whatsapp ? str(r.whatsapp) : null,
    city: r.city ? str(r.city) : null,
    usdtAddress: r.usdt_address ? str(r.usdt_address) : null,
    isVerified: num(r.is_verified) === 1,
    verifiedAt: r.verified_at ? str(r.verified_at) : null,
    usdtNetwork: r.usdt_network ? str(r.usdt_network) : "TRC20",
    createdAt: str(r.created_at),
  };
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const db = await ensureDb();
  const r = await db.execute({ sql: "SELECT * FROM users WHERE id = ?", args: [id] });
  return r.rows[0] ? mapUser(r.rows[0] as Record<string, unknown>) : null;
}

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  const db = await ensureDb();
  const r = await db.execute({ sql: "SELECT * FROM users WHERE email = ?", args: [email] });
  return r.rows[0] ? mapUser(r.rows[0] as Record<string, unknown>) : null;
}

export async function createUser(data: {
  name: string;
  email: string;
  passwordHash: string;
  discord?: string | null;
  whatsapp?: string | null;
  city?: string | null;
  usdtAddress?: string | null;
  usdtNetwork?: string | null;
}): Promise<UserRow> {
  const db = await ensureDb();
  const id = uid();
  await db.execute({
    sql: "INSERT INTO users (id, email, name, password_hash, discord, whatsapp, city, usdt_address, usdt_network, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    args: [
      id, data.email, data.name, data.passwordHash,
      data.discord ?? null, data.whatsapp ?? null, data.city ?? null,
      data.usdtAddress ?? null, data.usdtNetwork ?? "TRC20", nowIso(),
    ],
  });
  return (await getUserById(id))!;
}

export async function updateUserProfile(
  userId: string,
  fields: {
    name?: string;
    discord?: string | null;
    whatsapp?: string | null;
    city?: string | null;
    usdtAddress?: string | null;
    usdtNetwork?: string;
  }
): Promise<UserRow | null> {
  const db = await ensureDb();
  const cols: Record<string, string> = {
    name: "name",
    discord: "discord",
    whatsapp: "whatsapp",
    city: "city",
    usdtAddress: "usdt_address",
    usdtNetwork: "usdt_network",
  };
  const sets: string[] = [];
  const args: unknown[] = [];
  for (const [key, col] of Object.entries(cols)) {
    if (key in fields) {
      sets.push(`${col} = ?`);
      args.push(fields[key as keyof typeof fields] ?? null);
    }
  }
  if (sets.length) {
    args.push(userId);
    await db.execute({ sql: `UPDATE users SET ${sets.join(", ")} WHERE id = ?`, args: args as never[] });
  }
  return getUserById(userId);
}

/* ------------------------------------------------------------------ */
/* Oyunlar / sunucular                                                 */
/* ------------------------------------------------------------------ */

export async function listGamesWithServers(): Promise<GameRow[]> {
  const db = await ensureDb();
  const g = await db.execute("SELECT * FROM games ORDER BY name");
  const s = await db.execute("SELECT * FROM servers ORDER BY name");
  return g.rows.map((gr) => {
    const grow = gr as Record<string, unknown>;
    return {
      id: str(grow.id),
      slug: str(grow.slug),
      name: str(grow.name),
      short: str(grow.short),
      color: str(grow.color),
      servers: s.rows
        .filter((sr) => str((sr as Record<string, unknown>).game_id) === str(grow.id))
        .map((sr) => {
          const row = sr as Record<string, unknown>;
          return { id: str(row.id), slug: str(row.slug), name: str(row.name), gameId: str(row.game_id) };
        }),
    };
  });
}

export async function countUsers(): Promise<number> {
  const db = await ensureDb();
  const r = await db.execute("SELECT COUNT(*) AS c FROM users");
  return Number(r.rows[0].c);
}

/* ------------------------------------------------------------------ */
/* İlanlar                                                             */
/* ------------------------------------------------------------------ */

const LISTING_SELECT = `
  SELECT l.*, u.name AS seller_name, u.city AS seller_city, u.is_verified AS seller_verified,
         g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
         s.name AS server_name,
         rev.avg_rating AS seller_rating, rev.rating_count AS seller_rating_count,
         COALESCE(oc.completed_count, 0) AS seller_completed
  FROM listings l
  JOIN users u ON u.id = l.seller_id
  JOIN games g ON g.id = l.game_id
  JOIN servers s ON s.id = l.server_id
  LEFT JOIN (SELECT seller_id, AVG(rating) AS avg_rating, COUNT(*) AS rating_count FROM reviews GROUP BY seller_id) rev
    ON rev.seller_id = l.seller_id
  LEFT JOIN (SELECT seller_id, COUNT(*) AS completed_count FROM orders WHERE status = 'COMPLETED' GROUP BY seller_id) oc
    ON oc.seller_id = l.seller_id
`;

function mapListing(r: Record<string, unknown>): ListingRow {
  return {
    id: str(r.id),
    sellerId: str(r.seller_id),
    sellerName: str(r.seller_name),
    sellerCity: r.seller_city ? str(r.seller_city) : null,
    gameId: str(r.game_id),
    gameSlug: str(r.game_slug),
    gameName: str(r.game_name),
    gameShort: str(r.game_short),
    gameColor: str(r.game_color),
    serverId: str(r.server_id),
    serverName: str(r.server_name),
    category: str(r.category),
    title: str(r.title),
    itemName: str(r.item_name),
    icon: str(r.icon),
    price: num(r.price),
    stock: num(r.stock),
    unitLabel: str(r.unit_label),
    description: r.description ? str(r.description) : null,
    contactDiscord: r.contact_discord ? str(r.contact_discord) : null,
    contactWhatsapp: r.contact_whatsapp ? str(r.contact_whatsapp) : null,
    status: str(r.status),
    views: num(r.views),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
    sellerVerified: num(r.seller_verified) === 1,
    sellerRating: r.seller_rating == null ? null : num(r.seller_rating),
    sellerRatingCount: num(r.seller_rating_count),
    sellerCompleted: num(r.seller_completed),
  };
}

export interface ListingFilters {
  gameSlug?: string;
  gameId?: string;
  serverId?: string;
  serverName?: string;
  category?: string;
  q?: string;
  sellerId?: string;
  status?: string;
  sort?: string;
}

export async function listListings(filters: ListingFilters = {}): Promise<ListingRow[]> {
  const db = await ensureDb();
  const where: string[] = [];
  const args: InValue[] = [];
  const status = filters.status ?? "ACTIVE";
  where.push("l.status = ?");
  args.push(status);
  if (filters.gameSlug) { where.push("g.slug = ?"); args.push(filters.gameSlug); }
  if (filters.gameId) { where.push("l.game_id = ?"); args.push(filters.gameId); }
  if (filters.serverId) { where.push("l.server_id = ?"); args.push(filters.serverId); }
  if (filters.serverName) { where.push("s.name = ?"); args.push(filters.serverName); }
  if (filters.category) { where.push("l.category = ?"); args.push(filters.category); }
  if (filters.sellerId) { where.push("l.seller_id = ?"); args.push(filters.sellerId); }
  if (filters.q) {
    where.push("(l.title LIKE ? OR l.item_name LIKE ? OR s.name LIKE ?)");
    args.push(`%${filters.q}%`, `%${filters.q}%`, `%${filters.q}%`);
  }
  const sortMap: Record<string, string> = {
    "price-asc": "l.price ASC",
    "price-desc": "l.price DESC",
    popular: "l.views DESC",
    newest: "l.created_at DESC",
  };
  const order = sortMap[filters.sort ?? "newest"] ?? "l.created_at DESC";
  const r = await db.execute({
    sql: `${LISTING_SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT 200`,
    args,
  });
  return r.rows.map((row) => mapListing(row as Record<string, unknown>));
}

export async function getListingById(id: string | null, incrementViews = false): Promise<ListingRow | null> {
  if (!id) return null;
  const db = await ensureDb();
  if (incrementViews) {
    await db.execute({ sql: "UPDATE listings SET views = views + 1 WHERE id = ?", args: [id] });
  }
  const r = await db.execute({ sql: `${LISTING_SELECT} WHERE l.id = ?`, args: [id] });
  return r.rows[0] ? mapListing(r.rows[0] as Record<string, unknown>) : null;
}

export async function createListing(data: {
  sellerId: string;
  gameId: string;
  serverId: string;
  category: string;
  title: string;
  itemName: string;
  icon: string;
  price: number;
  stock: number;
  unitLabel: string;
  description?: string | null;
  contactDiscord?: string | null;
  contactWhatsapp?: string | null;
}): Promise<ListingRow> {
  const db = await ensureDb();
  const id = uid();
  const t = nowIso();
  await db.execute({
    sql: `INSERT INTO listings (id, seller_id, game_id, server_id, category, title, item_name, icon, price, stock, unit_label, description, contact_discord, contact_whatsapp, status, views, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 0, ?, ?)`,
    args: [
      id, data.sellerId, data.gameId, data.serverId, data.category, data.title, data.itemName,
      data.icon, data.price, data.stock, data.unitLabel, data.description ?? null,
      data.contactDiscord ?? null, data.contactWhatsapp ?? null, t, t,
    ],
  });
  return (await getListingById(id))!;
}

const LISTING_COLS: Record<string, string> = {
  title: "title",
  itemName: "item_name",
  category: "category",
  icon: "icon",
  price: "price",
  stock: "stock",
  unitLabel: "unit_label",
  description: "description",
  contactDiscord: "contact_discord",
  contactWhatsapp: "contact_whatsapp",
  status: "status",
  gameId: "game_id",
  serverId: "server_id",
};

export async function updateListing(id: string, fields: Record<string, unknown>): Promise<void> {
  const db = await ensureDb();
  const sets: string[] = ["updated_at = ?"];
  const args: InValue[] = [nowIso()];
  for (const [key, col] of Object.entries(LISTING_COLS)) {
    if (key in fields) {
      sets.push(`${col} = ?`);
      args.push(fields[key] as InValue);
    }
  }
  args.push(id);
  await db.execute({ sql: `UPDATE listings SET ${sets.join(", ")} WHERE id = ?`, args });
}

export async function deleteListing(id: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({ sql: "DELETE FROM listings WHERE id = ?", args: [id] });
}

/* ------------------------------------------------------------------ */
/* GB teklif tahtası                                                   */
/* ------------------------------------------------------------------ */

function mapQuote(r: Record<string, unknown>): QuoteRow {
  return {
    id: str(r.id),
    sellerId: str(r.seller_id),
    sellerName: str(r.seller_name),
    gameId: str(r.game_id),
    gameSlug: str(r.game_slug),
    gameName: str(r.game_name),
    gameShort: str(r.game_short),
    gameColor: str(r.game_color),
    serverId: str(r.server_id),
    serverName: str(r.server_name),
    buyPrice: num(r.buy_price),
    sellPrice: num(r.sell_price),
    stock: num(r.stock),
    note: r.note ? str(r.note) : null,
    updatedAt: str(r.updated_at),
  };
}

const QUOTE_SELECT = `
  SELECT q.*, u.name AS seller_name,
         g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
         s.name AS server_name
  FROM gb_quotes q
  JOIN users u ON u.id = q.seller_id
  JOIN games g ON g.id = q.game_id
  JOIN servers s ON s.id = q.server_id
`;

export async function listQuotes(filters: { gameSlug?: string; serverName?: string } = {}): Promise<QuoteRow[]> {
  const db = await ensureDb();
  const where: string[] = [];
  const args: InValue[] = [];
  /* Bayat teklifler (7+ gün) tahtada gösterilmez */
  const cutoff = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  where.push("q.updated_at > ?"); args.push(cutoff);
  if (filters.gameSlug) { where.push("g.slug = ?"); args.push(filters.gameSlug); }
  if (filters.serverName) { where.push("s.name = ?"); args.push(filters.serverName); }
  const r = await db.execute({
    sql: `${QUOTE_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY g.name, s.name, q.sell_price ASC`,
    args,
  });
  return r.rows.map((row) => mapQuote(row as Record<string, unknown>));
}

export async function getQuoteBoard(): Promise<BoardRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `
    SELECT g.id AS game_id, g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
           s.id AS server_id, s.name AS server_name,
           MAX(q.buy_price) AS best_buy, MIN(q.sell_price) AS best_sell,
           COUNT(*) AS quote_count, SUM(q.stock) AS total_stock
    FROM gb_quotes q
    JOIN games g ON g.id = q.game_id
    JOIN servers s ON s.id = q.server_id
    WHERE q.updated_at > ?
    GROUP BY s.id
    ORDER BY g.name, s.name
  `,
    args: [new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()],
  });
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    return {
      gameId: str(x.game_id),
      gameSlug: str(x.game_slug),
      gameName: str(x.game_name),
      gameShort: str(x.game_short),
      gameColor: str(x.game_color),
      serverId: str(x.server_id),
      serverName: str(x.server_name),
      bestBuy: num(x.best_buy),
      bestSell: num(x.best_sell),
      quoteCount: num(x.quote_count),
      totalStock: num(x.total_stock),
    };
  });
}

export async function upsertQuote(data: {
  sellerId: string;
  gameId: string;
  serverId: string;
  buyPrice: number;
  sellPrice: number;
  stock: number;
  note?: string | null;
}): Promise<QuoteRow> {
  const db = await ensureDb();
  const t = nowIso();
  await db.execute({
    sql: `INSERT INTO gb_quotes (id, seller_id, game_id, server_id, buy_price, sell_price, stock, note, updated_at, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(seller_id, game_id, server_id) DO UPDATE SET
            buy_price = excluded.buy_price, sell_price = excluded.sell_price,
            stock = excluded.stock, note = excluded.note, updated_at = excluded.updated_at`,
    args: [uid(), data.sellerId, data.gameId, data.serverId, data.buyPrice, data.sellPrice, data.stock, data.note ?? null, t, t],
  });
  const r = await db.execute({
    sql: `${QUOTE_SELECT} WHERE q.seller_id = ? AND q.game_id = ? AND q.server_id = ?`,
    args: [data.sellerId, data.gameId, data.serverId],
  });
  return mapQuote(r.rows[0] as Record<string, unknown>);
}

export async function deleteQuote(sellerId: string, gameId: string, serverId: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "DELETE FROM gb_quotes WHERE seller_id = ? AND game_id = ? AND server_id = ?",
    args: [sellerId, gameId, serverId],
  });
}

/* ------------------------------------------------------------------ */
/* Siparişler / mesajlar / yorumlar                                    */
/* ------------------------------------------------------------------ */

const ORDER_SELECT = `
  SELECT o.*, l.title AS listing_title, l.icon AS listing_icon,
         b.name AS buyer_name, s.name AS seller_name
  FROM orders o
  LEFT JOIN listings l ON l.id = o.listing_id
  JOIN users b ON b.id = o.buyer_id
  JOIN users s ON s.id = o.seller_id
`;

function mapOrder(r: Record<string, unknown>): OrderRow {
  return {
    id: str(r.id),
    listingId: r.listing_id ? str(r.listing_id) : null,
    listingTitle: r.listing_title ? str(r.listing_title) : r.product_name ? str(r.product_name) : "Borsa işlemi",
    listingIcon: r.listing_icon ? str(r.listing_icon) : "item",
    productName: r.product_name ? str(r.product_name) : null,
    productKey: r.product_key ? str(r.product_key) : null,
    gameSlug: r.game_slug ? str(r.game_slug) : null,
    buyerId: str(r.buyer_id),
    buyerName: str(r.buyer_name),
    sellerId: str(r.seller_id),
    sellerName: str(r.seller_name),
    qty: num(r.qty),
    unitPrice: num(r.unit_price),
    total: num(r.total),
    status: str(r.status),
    buyerNote: r.buyer_note ? str(r.buyer_note) : null,
    payMethod: r.pay_method ? str(r.pay_method) : "USDT",
    usdtAmount: r.usdt_amount == null ? null : num(r.usdt_amount),
    usdtRate: r.usdt_rate == null ? null : num(r.usdt_rate),
    payAddress: r.pay_address ? str(r.pay_address) : null,
    payNetwork: r.pay_network ? str(r.pay_network) : null,
    txHash: r.tx_hash ? str(r.tx_hash) : null,
    paymentReportedAt: r.payment_reported_at ? str(r.payment_reported_at) : null,
    paymentConfirmed: num(r.payment_confirmed) === 1,
    paymentConfirmedAt: r.payment_confirmed_at ? str(r.payment_confirmed_at) : null,
    escrowVerified: num(r.escrow_verified) === 1,
    escrowVerifiedAt: r.escrow_verified_at ? str(r.escrow_verified_at) : null,
    escrowAmountUsdt: r.escrow_amount_usdt == null ? null : num(r.escrow_amount_usdt),
    escrowReleasedAt: r.escrow_released_at ? str(r.escrow_released_at) : null,
    escrowReleaseTx: r.escrow_release_tx ? str(r.escrow_release_tx) : null,
    feeUsdt: r.fee_usdt == null ? null : num(r.fee_usdt),
    feeRate: r.fee_rate == null ? null : num(r.fee_rate),
    sellerPayoutUsdt: r.seller_payout_usdt == null ? null : num(r.seller_payout_usdt),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  };
}

/** Sipariş oluşturur; stok kontrolünü transaction içinde yapar. Hata fırlatır (mesajı kullanıcıya uygun). */
export async function createOrder(data: {
  buyerId: string;
  listingId: string;
  qty: number;
  note?: string | null;
  usdtAmount?: number | null;
  usdtRate?: number | null;
  payAddress?: string | null;
  payNetwork?: string | null;
}): Promise<OrderRow> {
  const db = await ensureDb();
  const tx = await db.transaction("write");
  try {
    const lr = await tx.execute({
      sql: "SELECT id, seller_id, price, stock, status FROM listings WHERE id = ?",
      args: [data.listingId],
    });
    if (!lr.rows[0]) throw new Error("İlan bulunamadı.");
    const l = lr.rows[0] as Record<string, unknown>;
    if (str(l.status) !== "ACTIVE") throw new Error("Bu ilan şu an satışa kapalı.");
    if (str(l.seller_id) === data.buyerId) throw new Error("Kendi ilanınıza sipariş oluşturamazsınız.");
    if (num(l.stock) < data.qty) throw new Error("Stok yetersiz.");
    const unitPrice = num(l.price);
    const total = Math.round(unitPrice * data.qty * 100) / 100;
    const id = uid();
    const t = nowIso();
    await tx.execute({
      sql: `INSERT INTO orders (id, listing_id, buyer_id, seller_id, qty, unit_price, total, status, buyer_note, pay_method, usdt_amount, usdt_rate, pay_address, pay_network, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?, 'USDT', ?, ?, ?, ?, ?, ?)`,
      args: [
        id, data.listingId, data.buyerId, str(l.seller_id), data.qty, unitPrice, total,
        data.note ?? null,
        data.usdtAmount ?? null, data.usdtRate ?? null, data.payAddress ?? null, data.payNetwork ?? null,
        t, t,
      ],
    });
    await tx.commit();
    return (await getOrderById(id))!;
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
}

async function getOrderByIdRaw(id: string): Promise<OrderRow | null> {
  const db = await ensureDb();
  const r = await db.execute({ sql: `${ORDER_SELECT} WHERE o.id = ?`, args: [id] });
  return r.rows[0] ? mapOrder(r.rows[0] as Record<string, unknown>) : null;
}

/**
 * Siparişi iptal eder; borsa takas siparişi ise bakiye kaydını geri yazar
 * (alıcıdan düşülen bakiyeyi iade eder, satıcıya kullanılabilir bakiye olarak döner).
 */
export async function cancelOrderWithRevert(order: OrderRow): Promise<void> {
  const db = await ensureDb();
  const tx = await db.transaction("write");
  const t = nowIso();
  try {
    await tx.execute({
      sql: "UPDATE orders SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND status NOT IN ('COMPLETED', 'CANCELLED')",
      args: [t, order.id],
    });
    if (order.productKey && order.gameSlug) {
      await tx.execute({
        sql: "UPDATE holdings SET available = MAX(0, available - ?), updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [order.qty, t, order.buyerId, order.gameSlug, order.productKey],
      });
      const s = await tx.execute({
        sql: "SELECT id FROM holdings WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [order.sellerId, order.gameSlug, order.productKey],
      });
      if (s.rows[0]) {
        await tx.execute({
          sql: "UPDATE holdings SET available = available + ?, updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
          args: [order.qty, t, order.sellerId, order.gameSlug, order.productKey],
        });
      } else {
        await tx.execute({
          sql: "INSERT INTO holdings (id, user_id, game_slug, product_key, available, locked, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
          args: [uid(), order.sellerId, order.gameSlug, order.productKey, order.qty, t],
        });
      }
    }
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
}

/**
 * Zaman aşımı geçişleri (lazy): PENDING 48 saatte otomatik iptal (bakiye iadesi ile),
 * DELIVERED 3 günde otomatik tamamlama.
 */
async function applyOrderTimeouts(order: OrderRow): Promise<OrderRow> {
  const ageMs = (iso: string) => Date.now() - new Date(iso).getTime();
  try {
    if (order.status === "PENDING" && ageMs(order.createdAt) > 48 * 3600 * 1000) {
      await cancelOrderWithRevert(order);
      return { ...order, status: "CANCELLED" };
    }
    if (order.status === "DELIVERED" && ageMs(order.updatedAt) > 3 * 24 * 3600 * 1000) {
      await completeOrder(order.id);
      const fresh = await getOrderByIdRaw(order.id);
      return fresh ?? { ...order, status: "COMPLETED" };
    }
  } catch {
    /* ignore — geçiş bir sonraki okumada tekrar denenir */
  }
  return order;
}

export async function getOrderById(id: string): Promise<OrderRow | null> {
  const raw = await getOrderByIdRaw(id);
  return raw ? applyOrderTimeouts(raw) : null;
}

export async function listOrders(userId: string, role: "BUY" | "SELL"): Promise<OrderRow[]> {
  const db = await ensureDb();
  const col = role === "BUY" ? "o.buyer_id" : "o.seller_id";
  const r = await db.execute({
    sql: `${ORDER_SELECT} WHERE ${col} = ? ORDER BY o.created_at DESC`,
    args: [userId],
  });
  const orders = r.rows.map((row) => mapOrder(row as Record<string, unknown>));
  const out: OrderRow[] = [];
  for (const o of orders) out.push(await applyOrderTimeouts(o));
  return out;
}

/** Alıcı, USDT ödemesini yaptığını tx hash ile bildirir. */
export async function reportOrderPayment(orderId: string, txHash: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE orders SET tx_hash = ?, payment_reported_at = ?, status = 'PAID', updated_at = ? WHERE id = ?",
    args: [txHash, nowIso(), nowIso(), orderId],
  });
}

export async function setOrderStatus(id: string, status: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE orders SET status = ?, updated_at = ? WHERE id = ?",
    args: [status, nowIso(), id],
  });
}

/** Satıcı ödemeyi aldığını onaylar (cüzdanında/explorer'da doğruladıktan sonra). */
export async function confirmOrderPayment(orderId: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE orders SET payment_confirmed = 1, payment_confirmed_at = ?, status = 'DELIVERING', updated_at = ? WHERE id = ?",
    args: [nowIso(), nowIso(), orderId],
  });
}

/** Siparişi tamamlanmış işaretler ve stoktan düşer. */
export async function completeOrder(id: string): Promise<void> {
  const db = await ensureDb();
  const tx = await db.transaction("write");
  try {
    const or_ = await tx.execute({
      sql: "SELECT listing_id, qty, status FROM orders WHERE id = ?",
      args: [id],
    });
    if (!or_.rows[0]) throw new Error("Sipariş bulunamadı.");
    const o = or_.rows[0] as Record<string, unknown>;
    if (str(o.status) === "COMPLETED") { await tx.commit(); return; }
    const t = nowIso();
    await tx.execute({
      sql: "UPDATE orders SET status = 'COMPLETED', updated_at = ?, escrow_released_at = CASE WHEN escrow_verified = 1 AND escrow_released_at IS NULL THEN ? ELSE escrow_released_at END WHERE id = ?",
      args: [t, t, id],
    });
    await tx.execute({
      sql: `UPDATE listings SET stock = MAX(stock - ?, 0),
              status = CASE WHEN stock - ? <= 0 THEN 'SOLD' ELSE status END,
              updated_at = ?
            WHERE id = ?`,
      args: [num(o.qty), num(o.qty), t, str(o.listing_id)],
    });
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
}

export interface MessageRow {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export async function listMessages(orderId: string): Promise<MessageRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id
          WHERE m.order_id = ? ORDER BY m.created_at ASC`,
    args: [orderId],
  });
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    return {
      id: str(x.id),
      orderId: str(x.order_id),
      senderId: str(x.sender_id),
      senderName: str(x.sender_name),
      body: str(x.body),
      createdAt: str(x.created_at),
    };
  });
}

export async function addMessage(orderId: string, senderId: string, body: string): Promise<MessageRow> {
  const db = await ensureDb();
  const id = uid();
  const t = nowIso();
  await db.execute({
    sql: "INSERT INTO messages (id, order_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [id, orderId, senderId, body, t],
  });
  const r = await db.execute({
    sql: `SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?`,
    args: [id],
  });
  const x = r.rows[0] as Record<string, unknown>;
  return { id, orderId, senderId, senderName: str(x.sender_name), body, createdAt: t };
}

export async function getReviewForOrder(orderId: string) {
  const db = await ensureDb();
  const r = await db.execute({ sql: "SELECT * FROM reviews WHERE order_id = ?", args: [orderId] });
  if (!r.rows[0]) return null;
  const x = r.rows[0] as Record<string, unknown>;
  return { id: str(x.id), rating: num(x.rating), comment: x.comment ? str(x.comment) : null, createdAt: str(x.created_at) };
}

export async function createReview(data: {
  orderId: string;
  buyerId: string;
  sellerId: string;
  rating: number;
  comment?: string | null;
}): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "INSERT INTO reviews (id, order_id, buyer_id, seller_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [uid(), data.orderId, data.buyerId, data.sellerId, data.rating, data.comment ?? null, nowIso()],
  });
}

export async function listReviewsForSeller(sellerId: string, limit = 10) {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `SELECT r.rating, r.comment, r.created_at, b.name AS buyer_name, l.title AS listing_title
          FROM reviews r
          JOIN users b ON b.id = r.buyer_id
          JOIN orders o ON o.id = r.order_id
          JOIN listings l ON l.id = o.listing_id
          WHERE r.seller_id = ? ORDER BY r.created_at DESC LIMIT ?`,
    args: [sellerId, limit],
  });
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    return {
      rating: num(x.rating),
      comment: x.comment ? str(x.comment) : null,
      createdAt: str(x.created_at),
      buyerName: str(x.buyer_name),
      listingTitle: str(x.listing_title),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Favoriler / satıcı istatistikleri                                   */
/* ------------------------------------------------------------------ */

export async function toggleFavorite(userId: string, listingId: string): Promise<boolean> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT id FROM favorites WHERE user_id = ? AND listing_id = ?",
    args: [userId, listingId],
  });
  if (r.rows[0]) {
    await db.execute({ sql: "DELETE FROM favorites WHERE id = ?", args: [str((r.rows[0] as Record<string, unknown>).id)] });
    return false;
  }
  await db.execute({
    sql: "INSERT INTO favorites (id, user_id, listing_id, created_at) VALUES (?, ?, ?, ?)",
    args: [uid(), userId, listingId, nowIso()],
  });
  return true;
}

export async function getFavoriteIds(userId: string): Promise<Set<string>> {
  const db = await ensureDb();
  const r = await db.execute({ sql: "SELECT listing_id FROM favorites WHERE user_id = ?", args: [userId] });
  return new Set(r.rows.map((row) => str((row as Record<string, unknown>).listing_id)));
}

export async function listFavorites(userId: string): Promise<ListingRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `${LISTING_SELECT} JOIN favorites f ON f.listing_id = l.id WHERE f.user_id = ? ORDER BY f.created_at DESC`,
    args: [userId],
  });
  return r.rows.map((row) => mapListing(row as Record<string, unknown>));
}

export async function getSellerStats(sellerId: string): Promise<SellerStats> {
  const db = await ensureDb();
  const rev = await db.execute({
    sql: "SELECT AVG(rating) AS a, COUNT(*) AS c FROM reviews WHERE seller_id = ?",
    args: [sellerId],
  });
  const comp = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'COMPLETED'",
    args: [sellerId],
  });
  const act = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM listings WHERE seller_id = ? AND status = 'ACTIVE'",
    args: [sellerId],
  });
  const rx = rev.rows[0] as Record<string, unknown>;
  return {
    rating: rx.a == null ? null : num(rx.a),
    ratingCount: num(rx.c),
    completed: num((comp.rows[0] as Record<string, unknown>).c),
    activeListings: num((act.rows[0] as Record<string, unknown>).c),
  };
}

export async function topSellers(limit = 10) {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `
      SELECT u.id, u.name, u.city,
             AVG(rv.rating) AS avg_rating, COUNT(DISTINCT rv.id) AS rating_count,
             SUM(CASE WHEN o.status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
             (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id AND l.status = 'ACTIVE') AS active_listings
      FROM users u
      LEFT JOIN reviews rv ON rv.seller_id = u.id
      LEFT JOIN orders o ON o.seller_id = u.id AND o.status = 'COMPLETED'
      GROUP BY u.id
      ORDER BY completed DESC, avg_rating DESC
      LIMIT ?
    `,
    args: [limit],
  });
  return r.rows
    .filter((row) => num((row as Record<string, unknown>).completed) > 0 || (row as Record<string, unknown>).avg_rating != null)
    .map((row) => {
      const x = row as Record<string, unknown>;
      return {
        id: str(x.id),
        name: str(x.name),
        city: x.city ? str(x.city) : null,
        rating: x.avg_rating == null ? null : num(x.avg_rating),
        ratingCount: num(x.rating_count),
        completed: num(x.completed),
        activeListings: num(x.active_listings),
      };
    });
}

/* ------------------------------------------------------------------ */
/* Kaynak satıcı fiyatları (src/lib/collector.ts doldurur)             */
/* ------------------------------------------------------------------ */

export interface SourceQuoteRow {
  source: string;
  sourceName: string;
  gameSlug: string;
  serverName: string;
  buyPrice: number | null;
  sellPrice: number | null;
  sourceUrl: string | null;
  fetchedAt: string;
}

export async function upsertSourceQuotes(rows: SourceQuoteRow[]): Promise<void> {
  if (!rows.length) return;
  const db = await ensureDb();
  const tx = await db.transaction("write");
  try {
    for (const r of rows) {
      await tx.execute({
        sql: `INSERT INTO source_quotes (id, source, source_name, game_slug, server_name, buy_price, sell_price, source_url, fetched_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(source, game_slug, server_name) DO UPDATE SET
                source_name = excluded.source_name,
                buy_price = excluded.buy_price,
                sell_price = excluded.sell_price,
                source_url = excluded.source_url,
                fetched_at = excluded.fetched_at`,
        args: [
          `sq-${r.source}-${r.gameSlug}-${r.serverName}`,
          r.source, r.sourceName, r.gameSlug, r.serverName,
          r.buyPrice, r.sellPrice, r.sourceUrl, r.fetchedAt,
        ],
      });
    }
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
}

export async function listSourceQuotes(): Promise<SourceQuoteRow[]> {
  const db = await ensureDb();
  const r = await db.execute(
    "SELECT source, source_name, game_slug, server_name, buy_price, sell_price, source_url, fetched_at FROM source_quotes ORDER BY game_slug, server_name, source_name"
  );
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    return {
      source: str(x.source),
      sourceName: str(x.source_name),
      gameSlug: str(x.game_slug),
      serverName: str(x.server_name),
      buyPrice: x.buy_price == null ? null : num(x.buy_price),
      sellPrice: x.sell_price == null ? null : num(x.sell_price),
      sourceUrl: x.source_url ? str(x.source_url) : null,
      fetchedAt: str(x.fetched_at),
    };
  });
}

/** Kaynağın son başarılı çekim zamanı (ISO) — tazelik kontrolü için. */
export async function getSourceLastFetch(source: string): Promise<string | null> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT MAX(fetched_at) AS m FROM source_quotes WHERE source = ?",
    args: [source],
  });
  const v = (r.rows[0] as Record<string, unknown> | undefined)?.m;
  return v ? str(v) : null;
}

/* ------------------------------------------------------------------ */
/* Borsa terminali: emir defteri + eşleşme motoru                      */
/* Gerçek kullanıcı emirleri eşleşir; her gerçekleşen işlem bir takas  */
/* siparişi (orders) üretir ve USDT akışı sipariş sayfasından sürer.  */
/* Fiyatlar simüle edilmez — yalnızca gerçekleşen işlemlerden türetilir. */
/* ------------------------------------------------------------------ */

export interface TradeOrderRow {
  id: string;
  userId: string;
  gameSlug: string;
  productKey: string;
  productName: string;
  side: string;
  price: number;
  qty: number;
  remaining: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface TradeRow {
  id: string;
  gameSlug: string;
  productKey: string;
  productName: string;
  price: number;
  qty: number;
  buyUserId: string;
  sellUserId: string;
  settlementOrderId: string | null;
  createdAt: string;
}

function mapTradeOrder(r: Record<string, unknown>): TradeOrderRow {
  return {
    id: str(r.id),
    userId: str(r.user_id),
    gameSlug: str(r.game_slug),
    productKey: str(r.product_key),
    productName: str(r.product_name),
    side: str(r.side),
    price: num(r.price),
    qty: num(r.qty),
    remaining: num(r.remaining),
    status: str(r.status),
    createdAt: str(r.created_at),
    updatedAt: str(r.updated_at),
  };
}

function mapTrade(r: Record<string, unknown>): TradeRow {
  return {
    id: str(r.id),
    gameSlug: str(r.game_slug),
    productKey: str(r.product_key),
    productName: str(r.product_name),
    price: num(r.price),
    qty: num(r.qty),
    buyUserId: str(r.buy_user_id),
    sellUserId: str(r.sell_user_id),
    settlementOrderId: r.settlement_order_id ? str(r.settlement_order_id) : null,
    createdAt: str(r.created_at),
  };
}

export interface TradeFill {
  tradeId: string;
  settlementOrderId: string;
  price: number;
  qty: number;
  counterOrderId: string;
  counterUserId: string;
}

/**
 * Limit emir yerleştirir ve defterle eşleştirir (fiyat-zaman önceliği,
 * gerçekleşme fiyatı yapıcının (maker) fiyatıdır). Her dolum için bir
 * işlem kaydı + USDT takas siparişi oluşur. Kendi emriyle eşleşme yok.
 */
export async function placeTradeOrder(
  input: {
    userId: string;
    gameSlug: string;
    productKey: string;
    productName: string;
    side: "BUY" | "SELL";
    price: number;
    qty: number;
  },
  usdtRate: number | null
): Promise<{ order: TradeOrderRow; fills: TradeFill[] }> {
  const db = await ensureDb();
  const tx = await db.transaction("write");
  const fills: TradeFill[] = [];
  const myId = uid();
  const t = nowIso();
  const round8 = (n: number) => Math.round(n * 1e8) / 1e8;
  let myRemaining = round8(input.qty);
  try {
    /* Satış emri bakiye kilitler: sahip olunmayan ürün satılamaz */
    if (input.side === "SELL") {
      const h = await tx.execute({
        sql: "SELECT available FROM holdings WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [input.userId, input.gameSlug, input.productKey],
      });
      const avail = h.rows[0] ? num((h.rows[0] as Record<string, unknown>).available) : 0;
      if (avail < input.qty) {
        throw new Error("Yetersiz bakiye: satış emri için bu üründen yeterli bakiyeniz yok. Önce alım yaparak bakiye edinin.");
      }
      await tx.execute({
        sql: "UPDATE holdings SET available = available - ?, locked = locked + ?, updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [input.qty, input.qty, t, input.userId, input.gameSlug, input.productKey],
      });
    }
    await tx.execute({
      sql: "INSERT INTO trade_orders (id, user_id, game_slug, product_key, product_name, side, price, qty, remaining, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?)",
      args: [myId, input.userId, input.gameSlug, input.productKey, input.productName, input.side, input.price, input.qty, input.qty, t, t],
    });

    const isBuy = input.side === "BUY";
    for (;;) {
      if (myRemaining <= 0) break;
      const makerSide = isBuy ? "SELL" : "BUY";
      const priceCond = isBuy ? "price <= ?" : "price >= ?";
      const orderBy = isBuy ? "price ASC, created_at ASC" : "price DESC, created_at ASC";
      const res = await tx.execute({
        sql: `SELECT * FROM trade_orders WHERE game_slug = ? AND product_key = ? AND side = ? AND status IN ('OPEN', 'PARTIAL') AND user_id != ? AND remaining > 0 AND ${priceCond} ORDER BY ${orderBy} LIMIT 1`,
        args: [input.gameSlug, input.productKey, makerSide, input.userId, input.price],
      });
      const maker = res.rows[0] as Record<string, unknown> | undefined;
      if (!maker) break;

      const makerRemaining = num(maker.remaining);
      const fillQty = round8(Math.min(myRemaining, makerRemaining));
      const execPrice = num(maker.price);
      const total = Math.round(execPrice * fillQty * 100) / 100;
      const buyerId = isBuy ? input.userId : str(maker.user_id);
      const sellerId = isBuy ? str(maker.user_id) : input.userId;
      const buyerOrderId = isBuy ? myId : str(maker.id);
      const sellOrderId = isBuy ? str(maker.id) : myId;

      const sw = await tx.execute({
        sql: "SELECT usdt_address, usdt_network FROM users WHERE id = ?",
        args: [sellerId],
      });
      const swRow = sw.rows[0] as Record<string, unknown> | undefined;
      const payAddress = swRow?.usdt_address ? str(swRow.usdt_address) : null;
      const payNetwork = payAddress ? (swRow?.usdt_network ? str(swRow.usdt_network) : "TRC20") : null;
      const usdtAmount =
        usdtRate && usdtRate > 0 ? Math.round((total / usdtRate) * 1e6) / 1e6 : null;

      const settlementId = uid();
      await tx.execute({
        sql: `INSERT INTO orders (id, listing_id, buyer_id, seller_id, qty, unit_price, total, status, buyer_note, pay_method, usdt_amount, usdt_rate, pay_address, pay_network, product_name, game_slug, product_key, created_at, updated_at)
              VALUES (?, NULL, ?, ?, ?, ?, ?, 'PENDING', NULL, 'USDT', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [settlementId, buyerId, sellerId, fillQty, execPrice, total, usdtAmount, usdtRate, payAddress, payNetwork, input.productName, input.gameSlug, input.productKey, t, t],
      });

      /* Bakiye transferi: satıcının kilidinden düş, alıcının kullanılabilirine ekle */
      await tx.execute({
        sql: "UPDATE holdings SET locked = MAX(0, locked - ?), updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [fillQty, t, sellerId, input.gameSlug, input.productKey],
      });
      const bh = await tx.execute({
        sql: "SELECT id FROM holdings WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [buyerId, input.gameSlug, input.productKey],
      });
      if (bh.rows[0]) {
        await tx.execute({
          sql: "UPDATE holdings SET available = available + ?, updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
          args: [fillQty, t, buyerId, input.gameSlug, input.productKey],
        });
      } else {
        await tx.execute({
          sql: "INSERT INTO holdings (id, user_id, game_slug, product_key, available, locked, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
          args: [uid(), buyerId, input.gameSlug, input.productKey, fillQty, t],
        });
      }

      const tradeId = uid();
      await tx.execute({
        sql: "INSERT INTO trades (id, game_slug, product_key, product_name, price, qty, buy_user_id, sell_user_id, buy_order_id, sell_order_id, settlement_order_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        args: [tradeId, input.gameSlug, input.productKey, input.productName, execPrice, fillQty, buyerId, sellerId, buyerOrderId, sellOrderId, settlementId, t],
      });

      const newMakerRemaining = round8(makerRemaining - fillQty);
      await tx.execute({
        sql: "UPDATE trade_orders SET remaining = ?, status = ?, updated_at = ? WHERE id = ?",
        args: [newMakerRemaining, newMakerRemaining <= 0 ? "FILLED" : "PARTIAL", t, str(maker.id)],
      });

      myRemaining = round8(myRemaining - fillQty);
      fills.push({
        tradeId,
        settlementOrderId: settlementId,
        price: execPrice,
        qty: fillQty,
        counterOrderId: str(maker.id),
        counterUserId: str(maker.user_id),
      });
    }

    const myStatus = myRemaining <= 0 ? "FILLED" : fills.length ? "PARTIAL" : "OPEN";
    await tx.execute({
      sql: "UPDATE trade_orders SET remaining = ?, status = ?, updated_at = ? WHERE id = ?",
      args: [myRemaining, myStatus, t, myId],
    });
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
  const order = await getTradeOrderById(myId);
  return { order: order!, fills };
}

export async function getTradeOrderById(id: string): Promise<TradeOrderRow | null> {
  const db = await ensureDb();
  const r = await db.execute({ sql: "SELECT * FROM trade_orders WHERE id = ?", args: [id] });
  return r.rows[0] ? mapTradeOrder(r.rows[0] as Record<string, unknown>) : null;
}

export async function listMyTradeOrders(userId: string): Promise<TradeOrderRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT * FROM trade_orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 60",
    args: [userId],
  });
  return r.rows.map((row) => mapTradeOrder(row as Record<string, unknown>));
}

export async function cancelTradeOrder(id: string, userId: string): Promise<TradeOrderRow | null> {
  const db = await ensureDb();
  const existing = await getTradeOrderById(id);
  if (!existing || existing.userId !== userId) return existing;
  if (existing.status !== "OPEN" && existing.status !== "PARTIAL") return existing;
  const tx = await db.transaction("write");
  const t = nowIso();
  try {
    await tx.execute({
      sql: "UPDATE trade_orders SET status = 'CANCELLED', updated_at = ? WHERE id = ? AND user_id = ? AND status IN ('OPEN', 'PARTIAL')",
      args: [t, id, userId],
    });
    /* Satış emri iptalinde kilidi bakiyeye geri aç */
    if (existing.side === "SELL" && existing.remaining > 0) {
      await tx.execute({
        sql: "UPDATE holdings SET locked = MAX(0, locked - ?), available = available + ?, updated_at = ? WHERE user_id = ? AND game_slug = ? AND product_key = ?",
        args: [existing.remaining, existing.remaining, t, userId, existing.gameSlug, existing.productKey],
      });
    }
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
  return getTradeOrderById(id);
}

/* ---------------- Bakiye defteri (holdings) ---------------- */

export interface HoldingRow {
  userId: string;
  gameSlug: string;
  productKey: string;
  available: number;
  locked: number;
  updatedAt: string;
}

export async function listHoldings(userId: string): Promise<HoldingRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT * FROM holdings WHERE user_id = ? AND (available > 0 OR locked > 0) ORDER BY game_slug, product_key",
    args: [userId],
  });
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    return {
      userId: str(x.user_id),
      gameSlug: str(x.game_slug),
      productKey: str(x.product_key),
      available: num(x.available),
      locked: num(x.locked),
      updatedAt: str(x.updated_at),
    };
  });
}

export interface BookLevel {
  price: number;
  qty: number;
  count: number;
}

export async function getOrderBook(
  gameSlug: string,
  productKey: string
): Promise<{ bids: BookLevel[]; asks: BookLevel[] }> {
  const db = await ensureDb();
  const q = async (side: string, dir: string): Promise<BookLevel[]> => {
    const r = await db.execute({
      sql: `SELECT price, SUM(remaining) AS qty, COUNT(*) AS cnt FROM trade_orders
            WHERE game_slug = ? AND product_key = ? AND side = ? AND status IN ('OPEN', 'PARTIAL') AND remaining > 0
            GROUP BY price ORDER BY price ${dir} LIMIT 25`,
      args: [gameSlug, productKey, side],
    });
    return r.rows.map((row) => {
      const x = row as Record<string, unknown>;
      return { price: num(x.price), qty: num(x.qty), count: num(x.cnt) };
    });
  };
  const [bids, asks] = await Promise.all([q("BUY", "DESC"), q("SELL", "ASC")]);
  return { bids, asks };
}

export async function listRecentTrades(
  gameSlug: string,
  productKey: string,
  limit = 40
): Promise<TradeRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT * FROM trades WHERE game_slug = ? AND product_key = ? ORDER BY created_at DESC LIMIT ?",
    args: [gameSlug, productKey, limit],
  });
  return r.rows.map((row) => mapTrade(row as Record<string, unknown>));
}

/** Grafik için kronolojik işlem serisi (en eski → en yeni). */
export async function getTradesForChart(
  gameSlug: string,
  productKey: string,
  limit = 1000
): Promise<TradeRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT * FROM trades WHERE game_slug = ? AND product_key = ? ORDER BY created_at DESC LIMIT ?",
    args: [gameSlug, productKey, limit],
  });
  return r.rows.map((row) => mapTrade(row as Record<string, unknown>)).reverse();
}

export interface InstrumentStats {
  lastPrice: number | null;
  lastAt: string | null;
  change24hPct: number | null;
  trades24h: number;
  volume24h: number;
  bestBid: number | null;
  bestAsk: number | null;
}

export async function getInstrumentStats(
  gameSlug: string,
  productKey: string
): Promise<InstrumentStats> {
  const db = await ensureDb();
  const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const last = await db.execute({
    sql: "SELECT price, created_at FROM trades WHERE game_slug = ? AND product_key = ? ORDER BY created_at DESC LIMIT 1",
    args: [gameSlug, productKey],
  });
  const ref = await db.execute({
    sql: "SELECT price FROM trades WHERE game_slug = ? AND product_key = ? AND created_at <= ? ORDER BY created_at DESC LIMIT 1",
    args: [gameSlug, productKey, cutoff],
  });
  const cnt = await db.execute({
    sql: "SELECT COUNT(*) AS c, COALESCE(SUM(price * qty), 0) AS v FROM trades WHERE game_slug = ? AND product_key = ? AND created_at > ?",
    args: [gameSlug, productKey, cutoff],
  });
  const bid = await db.execute({
    sql: "SELECT MAX(price) AS p FROM trade_orders WHERE game_slug = ? AND product_key = ? AND side = 'BUY' AND status IN ('OPEN', 'PARTIAL') AND remaining > 0",
    args: [gameSlug, productKey],
  });
  const ask = await db.execute({
    sql: "SELECT MIN(price) AS p FROM trade_orders WHERE game_slug = ? AND product_key = ? AND side = 'SELL' AND status IN ('OPEN', 'PARTIAL') AND remaining > 0",
    args: [gameSlug, productKey],
  });
  const lastRow = last.rows[0] as Record<string, unknown> | undefined;
  const refRow = ref.rows[0] as Record<string, unknown> | undefined;
  const lastPrice = lastRow ? num(lastRow.price) : null;
  const refPrice = refRow ? num(refRow.price) : null;
  const bidP = (bid.rows[0] as Record<string, unknown> | undefined)?.p;
  const askP = (ask.rows[0] as Record<string, unknown> | undefined)?.p;
  return {
    lastPrice,
    lastAt: lastRow ? str(lastRow.created_at) : null,
    change24hPct:
      lastPrice != null && refPrice != null && refPrice > 0
        ? Math.round(((lastPrice - refPrice) / refPrice) * 10000) / 100
        : null,
    trades24h: num((cnt.rows[0] as Record<string, unknown> | undefined)?.c),
    volume24h: num((cnt.rows[0] as Record<string, unknown> | undefined)?.v),
    bestBid: bidP == null ? null : num(bidP),
    bestAsk: askP == null ? null : num(askP),
  };
}

/* ---------------- Kaynak fiyat geçmişi ---------------- */

export interface QuoteHistoryRow {
  source: string;
  gameSlug: string;
  productKey: string;
  buyPrice: number | null;
  sellPrice: number | null;
  at: string;
}

export async function recordQuoteHistory(rows: QuoteHistoryRow[]): Promise<void> {
  if (!rows.length) return;
  const db = await ensureDb();
  const tx = await db.transaction("write");
  try {
    for (const r of rows) {
      await tx.execute({
        sql: "INSERT INTO quote_history (id, source, game_slug, product_key, buy_price, sell_price, captured_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [uid(), r.source, r.gameSlug, r.productKey, r.buyPrice, r.sellPrice, r.at],
      });
    }
    await tx.commit();
  } catch (e) {
    try { await tx.rollback(); } catch { /* ignore */ }
    throw e;
  }
}

export async function listQuoteHistory(
  gameSlug: string,
  productKey: string,
  limit = 600
): Promise<QuoteHistoryRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT source, game_slug, product_key, buy_price, sell_price, captured_at FROM quote_history WHERE game_slug = ? AND product_key = ? ORDER BY captured_at DESC LIMIT ?",
    args: [gameSlug, productKey, limit],
  });
  return r.rows
    .map((row) => {
      const x = row as Record<string, unknown>;
      return {
        source: str(x.source),
        gameSlug: str(x.game_slug),
        productKey: str(x.product_key),
        buyPrice: x.buy_price == null ? null : num(x.buy_price),
        sellPrice: x.sell_price == null ? null : num(x.sell_price),
        at: str(x.captured_at),
      };
    })
    .reverse();
}

  /* --- Faz 2: emanet (escrow) + şifre sıfırlama --- */
export async function markOrderEscrowVerified(
  orderId: string,
  amountUsdt: number,
  feeUsdt: number,
  payoutUsdt: number,
  feeRate: number
): Promise<void> {
  const db = await ensureDb();
  const t = nowIso();
  await db.execute({
    sql: "UPDATE orders SET escrow_verified = 1, escrow_verified_at = ?, escrow_amount_usdt = ?, fee_usdt = ?, seller_payout_usdt = ?, fee_rate = ?, updated_at = ? WHERE id = ?",
    args: [t, amountUsdt, feeUsdt, payoutUsdt, feeRate, t, orderId],
  });
}

export async function findOrderIdByTxHash(txHash: string): Promise<string | null> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT id FROM orders WHERE lower(tx_hash) = lower(?) LIMIT 1",
    args: [txHash.trim()],
  });
  return r.rows[0] ? str((r.rows[0] as Record<string, unknown>).id) : null;
}

export async function setEscrowReleaseTx(orderId: string, txHash: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE orders SET escrow_release_tx = ?, updated_at = ? WHERE id = ?",
    args: [txHash.trim(), nowIso(), orderId],
  });
}

export async function listDisputedOrders(): Promise<OrderRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `${ORDER_SELECT} WHERE o.status = 'DISPUTED' ORDER BY o.updated_at DESC`,
  });
  return r.rows.map((row) => mapOrder(row as Record<string, unknown>));
}

/** Zincir doğrulaması yapılmış ama emanet fonu henüz gönderilmemiş siparişler. */
export async function listEscrowPayoutsDue(): Promise<OrderRow[]> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: `${ORDER_SELECT} WHERE o.escrow_verified = 1 AND o.escrow_release_tx IS NULL AND o.status IN ('COMPLETED', 'CANCELLED') ORDER BY o.updated_at DESC`,
  });
  return r.rows.map((row) => mapOrder(row as Record<string, unknown>));
}

export async function createPasswordReset(email: string, tokenHash: string, expiresAt: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({ sql: "DELETE FROM password_resets WHERE email = ?", args: [email] });
  await db.execute({
    sql: "INSERT INTO password_resets (id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)",
    args: [uid(), email, tokenHash, expiresAt],
  });
}

/** Token'ı tüketir (tek kullanımlık); geçerliyse hesabın e-postasını döner. */
export async function consumePasswordReset(tokenHash: string): Promise<string | null> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "SELECT id, email, expires_at, used_at FROM password_resets WHERE token_hash = ? LIMIT 1",
    args: [tokenHash],
  });
  if (!r.rows[0]) return null;
  const row = r.rows[0] as Record<string, unknown>;
  if (row.used_at) return null;
  if (new Date(str(row.expires_at)).getTime() < Date.now()) return null;
  await db.execute({
    sql: "UPDATE password_resets SET used_at = ? WHERE id = ?",
    args: [nowIso(), str(row.id)],
  });
  return str(row.email);
}

export async function setUserPasswordByEmail(email: string, passwordHash: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE users SET password_hash = ? WHERE email = ?",
    args: [passwordHash, email],
  });
}


/* --- Faz 3: satıcı doğrulama, itibar, wash-trade tespiti --- */
export async function verifySellerByEmail(email: string): Promise<boolean> {
  const db = await ensureDb();
  const r = await db.execute({
    sql: "UPDATE users SET is_verified = 1, verified_at = ? WHERE email = ?",
    args: [nowIso(), email],
  });
  return (r.rowsAffected ?? 0) > 0;
}

export interface SellerReputation {
  score: number;
  tier: string;
  verified: boolean;
  cancelledAfterPaid: number;
}

/** İtibar puanı (0-100): değerlendirme + hacim + doğrulama - uyuşmazlık kaybı. */
export async function getSellerReputation(userId: string): Promise<SellerReputation> {
  const db = await ensureDb();
  const stats = await getSellerStats(userId);
  const u = await getUserById(userId);
  const c = await db.execute({
    sql: "SELECT COUNT(*) AS c FROM orders WHERE seller_id = ? AND status = 'CANCELLED' AND payment_reported_at IS NOT NULL",
    args: [userId],
  });
  const cancelledAfterPaid = c.rows[0] ? num((c.rows[0] as Record<string, unknown>).c) : 0;
  const verified = !!u?.isVerified;
  const ratingPart = stats.rating != null ? (stats.rating / 5) * 55 : 25;
  const volumePart = (Math.min(stats.completed, 60) / 60) * 30;
  const bonus = verified ? 10 : 0;
  const penalty = Math.min(cancelledAfterPaid * 8, 30);
  const score = Math.max(0, Math.min(100, Math.round(ratingPart + volumePart + bonus - penalty)));
  const tier =
    score >= 85 ? "Elit satıcı" : score >= 65 ? "Güvenilir satıcı" : score >= 40 ? "Yükselen satıcı" : "Yeni satıcı";
  return { score, tier, verified, cancelledAfterPaid };
}

export interface SuspiciousPair {
  userAId: string;
  userBId: string;
  nameA: string;
  nameB: string;
  total: number;
  aToB: number;
  bToA: number;
  volumeTry: number;
  lastAt: string;
}

/**
 * Wash-trade şüphesi: son 7 günde iki hesap arasında iki yönlü, tekrarlı işlemler.
 * Eşleşme motoru kendinden eşleşmeyi zaten engeller; bu, iki hesapla sahte hacmi işaretler.
 */
export async function listSuspiciousPairs(): Promise<SuspiciousPair[]> {
  const db = await ensureDb();
  const r = await db.execute(`
    SELECT min(t.buy_user_id, t.sell_user_id) AS ua,
           max(t.buy_user_id, t.sell_user_id) AS ub,
           ua2.name AS name_a, ub2.name AS name_b,
           COUNT(*) AS total,
           SUM(CASE WHEN t.buy_user_id = min(t.buy_user_id, t.sell_user_id) THEN 1 ELSE 0 END) AS a_buy,
           SUM(t.price * t.qty) AS volume,
           MAX(t.created_at) AS last_at
    FROM trades t
    JOIN users ua2 ON ua2.id = min(t.buy_user_id, t.sell_user_id)
    JOIN users ub2 ON ub2.id = max(t.buy_user_id, t.sell_user_id)
    WHERE t.created_at >= datetime('now', '-7 days')
    GROUP BY ua, ub
    HAVING a_buy >= 2 AND (total - a_buy) >= 2 AND total >= 5
    ORDER BY total DESC
    LIMIT 20
  `);
  return r.rows.map((row) => {
    const x = row as Record<string, unknown>;
    const total = num(x.total);
    const aBuy = num(x.a_buy);
    return {
      userAId: str(x.ua),
      userBId: str(x.ub),
      nameA: str(x.name_a),
      nameB: str(x.name_b),
      total,
      aToB: aBuy,
      bToA: total - aBuy,
      volumeTry: num(x.volume),
      lastAt: str(x.last_at),
    };
  });
}
