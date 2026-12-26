-- GameFX — Production DDL (PostgreSQL uyumlu; uygulama yerel/Vercel demo'da
-- libsql/SQLite ile aynı şemayı kullanır: scripts/seedData.js -> SCHEMA_SQL)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  discord TEXT,
  whatsapp TEXT,
  city TEXT,
  -- USDT self-custodial ödeme: satıcının kendi cüzdan adresi (3. parti firma yok)
  usdt_address TEXT,
  usdt_network TEXT NOT NULL DEFAULT 'TRC20',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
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
  price DOUBLE PRECISION NOT NULL,
  stock DOUBLE PRECISION NOT NULL DEFAULT 1,
  unit_label TEXT NOT NULL DEFAULT 'adet',
  description TEXT,
  contact_discord TEXT,
  contact_whatsapp TEXT,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  views INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_listings_status_created ON listings(status, created_at DESC);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  qty DOUBLE PRECISION NOT NULL,
  unit_price DOUBLE PRECISION NOT NULL,
  total DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  buyer_note TEXT,
  -- USDT ödeme kaydı: tutar/kur sipariş anında kilitlenir, alıcı tx hash bildirir,
  -- satıcı cüzdanında doğrulayıp onaylar. Platform paraya temas etmez.
  pay_method TEXT NOT NULL DEFAULT 'USDT',
  usdt_amount DOUBLE PRECISION,
  usdt_rate DOUBLE PRECISION,
  pay_address TEXT,
  pay_network TEXT,
  tx_hash TEXT,
  payment_reported_at TIMESTAMPTZ,
  payment_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  payment_confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_messages_order ON messages(order_id, created_at ASC);

CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS gb_quotes (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  server_id TEXT NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  buy_price DOUBLE PRECISION NOT NULL,
  sell_price DOUBLE PRECISION NOT NULL,
  stock DOUBLE PRECISION NOT NULL DEFAULT 0,
  note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(seller_id, game_id, server_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  order_id TEXT UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Kaynak satıcılardan doğrudan çekilen canlı GB fiyatları (src/lib/collector.ts).
-- buy_price/sell_price 1 GB başına TRY; en az biri dolu olmalı (uygulama katmanı).
CREATE TABLE IF NOT EXISTS source_quotes (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  source_name TEXT NOT NULL,
  game_slug TEXT NOT NULL,
  server_name TEXT NOT NULL,
  buy_price DOUBLE PRECISION,
  sell_price DOUBLE PRECISION,
  source_url TEXT,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source, game_slug, server_name)
);
