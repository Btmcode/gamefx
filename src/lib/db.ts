import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import path from "path";
import crypto from "crypto";

/**
 * GameFX veri katmanı — Node'un yerleşik `node:sqlite` modülü üzerine kurulu
 * ince bir repository katmanı. Sıfır harici bağımlılık; yerel geliştirmede
 * ve preview ortamında kurulum gerektirmez.
 *
 * Production'da PostgreSQL'e geçiş için tablo yapısı (DDL) birebir taşınabilir;
 * bkz. docs/schema.sql.
 */

const DB_PATH =
  process.env.DATABASE_PATH ||
  path.join(process.cwd(), "data", "gamefx.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  cash REAL NOT NULL DEFAULT 100000,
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
CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  symbol TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'item',
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  base_price REAL NOT NULL,
  price REAL NOT NULL,
  prev_price REAL NOT NULL,
  volume REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS price_points (
  id TEXT PRIMARY KEY,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  price REAL NOT NULL,
  t TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_pp_asset_t ON price_points(asset_id, t);
CREATE TABLE IF NOT EXISTS holdings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  qty REAL NOT NULL,
  avg_price REAL NOT NULL,
  UNIQUE(user_id, asset_id)
);
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  side TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  total REAL NOT NULL,
  t TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_trades_user_t ON trades(user_id, t);
CREATE TABLE IF NOT EXISTS watchlist (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  UNIQUE(user_id, asset_id)
);
`;

type GlobalWithDb = typeof globalThis & { __gamefxDb?: DatabaseSync };

function createDb(): DatabaseSync {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

export const db: DatabaseSync =
  (globalThis as GlobalWithDb).__gamefxDb ??
  (() => {
    const inst = createDb();
    if (process.env.NODE_ENV !== "production") {
      (globalThis as GlobalWithDb).__gamefxDb = inst;
    }
    return inst;
  })();

export function withTransaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      /* ignore */
    }
    throw err;
  }
}

export function uid(): string {
  return crypto.randomUUID();
}

/* ------------------------------------------------------------------ */
/* Tipler                                                              */
/* ------------------------------------------------------------------ */

export interface UserRow {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  cash: number;
  createdAt: string;
}

export interface GameRow {
  id: string;
  slug: string;
  name: string;
  short: string;
  color: string;
}

export interface ServerRow {
  id: string;
  slug: string;
  name: string;
  gameId: string;
}

export interface AssetRow {
  id: string;
  symbol: string;
  name: string;
  kind: string;
  icon: string;
  gameId: string;
  serverId: string;
  basePrice: number;
  price: number;
  prevPrice: number;
  volume: number;
  updatedAt: string;
  gameSlug: string;
  gameName: string;
  gameShort: string;
  gameColor: string;
  serverName: string;
}

export interface HoldingRow {
  id: string;
  userId: string;
  assetId: string;
  qty: number;
  avgPrice: number;
}

export interface TradeRow {
  id: string;
  userId: string;
  assetId: string;
  side: string;
  qty: number;
  price: number;
  total: number;
  t: string;
}

/* ------------------------------------------------------------------ */
/* Yardımcılar                                                         */
/* ------------------------------------------------------------------ */

// node:sqlite null-prototype objeler döner; düz objeye çevir.
function plain<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

function mapUser(r: Record<string, unknown>): UserRow {
  return {
    id: String(r.id),
    email: String(r.email),
    name: String(r.name),
    passwordHash: String(r.password_hash),
    cash: Number(r.cash),
    createdAt: String(r.created_at),
  };
}

function mapAsset(r: Record<string, unknown>): AssetRow {
  return {
    id: String(r.id),
    symbol: String(r.symbol),
    name: String(r.name),
    kind: String(r.kind),
    icon: String(r.icon),
    gameId: String(r.game_id),
    serverId: String(r.server_id),
    basePrice: Number(r.base_price),
    price: Number(r.price),
    prevPrice: Number(r.prev_price),
    volume: Number(r.volume),
    updatedAt: String(r.updated_at),
    gameSlug: String(r.game_slug),
    gameName: String(r.game_name),
    gameShort: String(r.game_short),
    gameColor: String(r.game_color),
    serverName: String(r.server_name),
  };
}

const ASSET_SELECT = `
  SELECT a.*,
         g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
         s.name AS server_name
  FROM assets a
  JOIN games g ON g.id = a.game_id
  JOIN servers s ON s.id = a.server_id
`;

/* ------------------------------------------------------------------ */
/* Kullanıcılar                                                        */
/* ------------------------------------------------------------------ */

export function getUserById(id: string): UserRow | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  return row ? mapUser(row as Record<string, unknown>) : null;
}

export function getUserByEmail(email: string): UserRow | null {
  const row = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  return row ? mapUser(row as Record<string, unknown>) : null;
}

export function createUser(data: { name: string; email: string; passwordHash: string }): UserRow {
  const id = uid();
  db.prepare("INSERT INTO users (id, email, name, password_hash, cash) VALUES (?, ?, ?, ?, 100000)").run(
    id,
    data.email,
    data.name,
    data.passwordHash
  );
  return getUserById(id)!;
}

export function setUserCash(userId: string, cash: number): void {
  db.prepare("UPDATE users SET cash = ? WHERE id = ?").run(Math.round(cash * 100) / 100, userId);
}

/* ------------------------------------------------------------------ */
/* Oyunlar / Sunucular                                                 */
/* ------------------------------------------------------------------ */

export function listGamesWithServers(): (GameRow & { servers: ServerRow[] })[] {
  const games = db.prepare("SELECT * FROM games ORDER BY name").all() as Record<string, unknown>[];
  const servers = db.prepare("SELECT * FROM servers ORDER BY name").all() as Record<string, unknown>[];
  return games.map((g) => ({
    id: String(g.id),
    slug: String(g.slug),
    name: String(g.name),
    short: String(g.short),
    color: String(g.color),
    servers: servers
      .filter((s) => s.game_id === g.id)
      .map((s) => ({
        id: String(s.id),
        slug: String(s.slug),
        name: String(s.name),
        gameId: String(s.game_id),
      })),
  }));
}

/* ------------------------------------------------------------------ */
/* Varlıklar                                                           */
/* ------------------------------------------------------------------ */

export function listAssets(filters?: { gameSlug?: string; serverName?: string; kind?: string }): AssetRow[] {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters?.gameSlug) {
    where.push("g.slug = ?");
    params.push(filters.gameSlug);
  }
  if (filters?.serverName) {
    where.push("s.name = ?");
    params.push(filters.serverName);
  }
  if (filters?.kind) {
    where.push("a.kind = ?");
    params.push(filters.kind);
  }
  const sql = ASSET_SELECT + (where.length ? ` WHERE ${where.join(" AND ")}` : "") + " ORDER BY a.price DESC";
  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map((r) => mapAsset(r));
}

export function getAssetBySymbol(symbol: string): AssetRow | null {
  const row = db.prepare(ASSET_SELECT + " WHERE a.symbol = ?").get(symbol);
  return row ? mapAsset(row as Record<string, unknown>) : null;
}

export function getAssetById(id: string): AssetRow | null {
  const row = db.prepare(ASSET_SELECT + " WHERE a.id = ?").get(id);
  return row ? mapAsset(row as Record<string, unknown>) : null;
}

export function updateAssetTick(assetId: string, price: number, prevPrice: number, volume: number): void {
  db.prepare(
    "UPDATE assets SET price = ?, prev_price = ?, volume = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(price, prevPrice, volume, assetId);
}

export function insertPricePoint(assetId: string, price: number): void {
  db.prepare("INSERT INTO price_points (id, asset_id, price) VALUES (?, ?, ?)").run(uid(), assetId, price);
}

export function getHistory(assetId: string, limit = 240): { price: number; t: string }[] {
  const rows = db
    .prepare("SELECT price, t FROM price_points WHERE asset_id = ? ORDER BY t DESC LIMIT ?")
    .all(assetId, limit) as Record<string, unknown>[];
  return rows
    .reverse()
    .map((r) => ({ price: Number(r.price), t: String(r.t) }));
}

export function cullHistory(assetId: string, cap: number): void {
  const countRow = db.prepare("SELECT COUNT(*) AS c FROM price_points WHERE asset_id = ?").get(assetId) as Record<
    string,
    unknown
  >;
  const count = Number(countRow.c);
  if (count > cap) {
    db.prepare(
      `DELETE FROM price_points WHERE asset_id = ? AND id IN (
         SELECT id FROM price_points WHERE asset_id = ? ORDER BY t ASC LIMIT ?
       )`
    ).run(assetId, assetId, count - cap);
  }
}

/* ------------------------------------------------------------------ */
/* Portföy / İşlemler                                                  */
/* ------------------------------------------------------------------ */

export function getHolding(userId: string, assetId: string): HoldingRow | null {
  const row = db
    .prepare("SELECT * FROM holdings WHERE user_id = ? AND asset_id = ?")
    .get(userId, assetId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    assetId: String(row.asset_id),
    qty: Number(row.qty),
    avgPrice: Number(row.avg_price),
  };
}

export function upsertHolding(userId: string, assetId: string, qty: number, avgPrice: number): HoldingRow {
  const existing = getHolding(userId, assetId);
  if (existing) {
    db.prepare("UPDATE holdings SET qty = ?, avg_price = ? WHERE id = ?").run(
      qty,
      Math.round(avgPrice * 100) / 100,
      existing.id
    );
  } else {
    db.prepare("INSERT INTO holdings (id, user_id, asset_id, qty, avg_price) VALUES (?, ?, ?, ?, ?)").run(
      uid(),
      userId,
      assetId,
      qty,
      Math.round(avgPrice * 100) / 100
    );
  }
  return getHolding(userId, assetId)!;
}

export function deleteHolding(id: string): void {
  db.prepare("DELETE FROM holdings WHERE id = ?").run(id);
}

export interface HoldingWithAsset extends HoldingRow {
  asset: AssetRow;
}

export function listHoldings(userId: string): HoldingWithAsset[] {
  const rows = db
    .prepare(
      `SELECT h.id, h.user_id, h.asset_id, h.qty, h.avg_price,
              a.symbol, a.name, a.kind, a.icon, a.game_id, a.server_id,
              a.base_price, a.price, a.prev_price, a.volume, a.updated_at,
              g.slug AS game_slug, g.name AS game_name, g.short AS game_short, g.color AS game_color,
              s.name AS server_name
       FROM holdings h
       JOIN assets a ON a.id = h.asset_id
       JOIN games g ON g.id = a.game_id
       JOIN servers s ON s.id = a.server_id
       WHERE h.user_id = ?
       ORDER BY a.name ASC`
    )
    .all(userId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    assetId: String(r.asset_id),
    qty: Number(r.qty),
    avgPrice: Number(r.avg_price),
    asset: mapAsset(r),
  }));
}

export function createTrade(data: {
  userId: string;
  assetId: string;
  side: "BUY" | "SELL";
  qty: number;
  price: number;
  total: number;
}): TradeRow {
  const id = uid();
  const tRow = db
    .prepare(
      "INSERT INTO trades (id, user_id, asset_id, side, qty, price, total) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING t"
    )
    .get(id, data.userId, data.assetId, data.side, data.qty, data.price, data.total) as Record<string, unknown>;
  return {
    id,
    userId: data.userId,
    assetId: data.assetId,
    side: data.side,
    qty: data.qty,
    price: data.price,
    total: data.total,
    t: String(tRow.t),
  };
}

export function listUserTrades(userId: string, limit = 15): (TradeRow & { assetName: string; assetSymbol: string })[] {
  const rows = db
    .prepare(
      `SELECT t.*, a.name AS asset_name, a.symbol AS asset_symbol
       FROM trades t JOIN assets a ON a.id = t.asset_id
       WHERE t.user_id = ? ORDER BY t.t DESC LIMIT ?`
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    assetId: String(r.asset_id),
    side: String(r.side),
    qty: Number(r.qty),
    price: Number(r.price),
    total: Number(r.total),
    t: String(r.t),
    assetName: String(r.asset_name),
    assetSymbol: String(r.asset_symbol),
  }));
}

export function listAssetTrades(assetId: string, limit = 8): (TradeRow & { userName: string })[] {
  const rows = db
    .prepare(
      `SELECT t.*, u.name AS user_name
       FROM trades t JOIN users u ON u.id = t.user_id
       WHERE t.asset_id = ? ORDER BY t.t DESC LIMIT ?`
    )
    .all(assetId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    assetId: String(r.asset_id),
    side: String(r.side),
    qty: Number(r.qty),
    price: Number(r.price),
    total: Number(r.total),
    t: String(r.t),
    userName: String(r.user_name),
  }));
}

/* ------------------------------------------------------------------ */
/* Liderlik                                                            */
/* ------------------------------------------------------------------ */

export function leaderboard(limit = 25): { name: string; equity: number; positions: number }[] {
  const rows = db
    .prepare(
      `SELECT u.name AS name, u.cash AS cash,
              COALESCE(SUM(h.qty * a.price), 0) AS positions
       FROM users u
       LEFT JOIN holdings h ON h.user_id = u.id
       LEFT JOIN assets a ON a.id = h.asset_id
       GROUP BY u.id
       ORDER BY (u.cash + COALESCE(SUM(h.qty * a.price), 0)) DESC
       LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => {
    const positions = Number(r.positions);
    return { name: String(r.name), equity: Number(r.cash) + positions, positions };
  });
}
