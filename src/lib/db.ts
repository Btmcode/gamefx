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
      ];
      for (const sql of migrations) {
        try {
          await client.execute(sql);
        } catch {
          /* sütun zaten var */
        }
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
}

export interface OrderRow {
  id: string;
  listingId: string;
  listingTitle: string;
  listingIcon: string;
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
  SELECT l.*, u.name AS seller_name, u.city AS seller_city,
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

export async function getListingById(id: string, incrementViews = false): Promise<ListingRow | null> {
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
  const r = await db.execute(`
    SELECT g.id AS game_id, g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
           s.id AS server_id, s.name AS server_name,
           MAX(q.buy_price) AS best_buy, MIN(q.sell_price) AS best_sell,
           COUNT(*) AS quote_count, SUM(q.stock) AS total_stock
    FROM gb_quotes q
    JOIN games g ON g.id = q.game_id
    JOIN servers s ON s.id = q.server_id
    GROUP BY s.id
    ORDER BY g.name, s.name
  `);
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
  JOIN listings l ON l.id = o.listing_id
  JOIN users b ON b.id = o.buyer_id
  JOIN users s ON s.id = o.seller_id
`;

function mapOrder(r: Record<string, unknown>): OrderRow {
  return {
    id: str(r.id),
    listingId: str(r.listing_id),
    listingTitle: str(r.listing_title),
    listingIcon: str(r.listing_icon),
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

export async function getOrderById(id: string): Promise<OrderRow | null> {
  const db = await ensureDb();
  const r = await db.execute({ sql: `${ORDER_SELECT} WHERE o.id = ?`, args: [id] });
  return r.rows[0] ? mapOrder(r.rows[0] as Record<string, unknown>) : null;
}

export async function listOrders(userId: string, role: "BUY" | "SELL"): Promise<OrderRow[]> {
  const db = await ensureDb();
  const col = role === "BUY" ? "o.buyer_id" : "o.seller_id";
  const r = await db.execute({
    sql: `${ORDER_SELECT} WHERE ${col} = ? ORDER BY o.created_at DESC`,
    args: [userId],
  });
  return r.rows.map((row) => mapOrder(row as Record<string, unknown>));
}

/** Alıcı, USDT ödemesini yaptığını tx hash ile bildirir. */
export async function reportOrderPayment(orderId: string, txHash: string): Promise<void> {
  const db = await ensureDb();
  await db.execute({
    sql: "UPDATE orders SET tx_hash = ?, payment_reported_at = ?, updated_at = ? WHERE id = ?",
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
    sql: "UPDATE orders SET payment_confirmed = 1, payment_confirmed_at = ?, updated_at = ? WHERE id = ?",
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
      sql: "UPDATE orders SET status = 'COMPLETED', updated_at = ? WHERE id = ?",
      args: [t, id],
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
