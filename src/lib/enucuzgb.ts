/**
 * EnUcuzGB Fiyat Geçmişi API v1 istemcisi (sunucu tarafı).
 *
 * Dokümantasyon: https://www.enucuzgb.com/api/docs/prices
 * - Kimlik: `X-API-Key` başlığı zorunlu (anahtar yalnızca sunucuda, env'den okunur).
 * - Anahtarlar herkese açık verilmiyor; EnUcuzGB ekibi seçilmiş hesaplara elle açıyor.
 *   Anahtarı olan hesap profil sayfasından (`/profil/api-erisim`) görüntüleyebilir.
 * - Plan limitleri: Basic 15, Pro 120, Enterprise 300 istek/dakika (v1+v2 ortak sayaç).
 * - Fiyatlar ~30 sn'de bir güncellenir; bu istemci 30 sn Next fetch önbelleği kullanır.
 *
 * Anahtar tanımlı DEĞİLSE tüm fonksiyonlar boş döner ve sayfalar veritabanındaki
 * kullanıcı teklifleriyle çalışmaya devam eder (graceful fallback).
 *
 * Telif: API'nin döndürdüğü kaynak logoları (image_url) KULLANILMAZ; yalnızca
 * kaynak adı (metin) ve fiyat verisi gösterilir.
 */

const BASE = process.env.ENUCUZGB_API_BASE || "https://www.enucuzgb.com/api/v1";

export function hasLivePrices(): boolean {
  return !!process.env.ENUCUZGB_API_KEY;
}

/** GameFX oyun slug -> EnUcuzGB API oyun kodu */
export const GAME_CODE_BY_SLUG: Record<string, string> = {
  "knight-online": "knight",
  "rise-online": "rise",
  "rise-mobile": "risemobile",
};

export interface LiveQuote {
  source: string;
  sourceDisplayName: string;
  buyPrice: number;
  sellPrice: number;
  capturedAt: string | null;
  sourceRefreshedAt: string | null;
}

export interface LiveBoardRow {
  gameCode: string;
  serverName: string;
  bestBuy: number;
  bestSell: number;
  sourceCount: number;
  capturedAt: string | null;
}

type RawRow = Record<string, unknown>;

async function apiGet(path: string, params: Record<string, string>, revalidate = 30): Promise<unknown> {
  const key = process.env.ENUCUZGB_API_KEY;
  if (!key) return null;
  try {
    const url = new URL(`${BASE}${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url.toString(), {
      headers: { "X-API-Key": key, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      next: { revalidate },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { success?: boolean; data?: unknown };
    if (!json?.success) return null;
    return json.data ?? null;
  } catch {
    return null;
  }
}

function toPrice(row: RawRow, decField: string, intField: string): number | null {
  const intVal = row[intField];
  if (typeof intVal === "number" && intVal > 0) return intVal / 10000;
  const dec = row[decField];
  if (typeof dec === "string" || typeof dec === "number") {
    const n = parseFloat(String(dec));
    if (isFinite(n) && n > 0 && n < 9000) return n;
  }
  return null;
}

function mapQuote(row: RawRow): LiveQuote | null {
  if (Number(row.status) === 0) return null;
  const buy = toPrice(row, "buy_price", "buy_price_int");
  const sell = toPrice(row, "sell_price", "sell_price_int");
  if (buy == null || sell == null) return null;
  return {
    source: String(row.source ?? ""),
    sourceDisplayName: String(row.source_display_name ?? row.gorunenisim ?? row.source ?? "Kaynak"),
    buyPrice: buy,
    sellPrice: sell,
    capturedAt: row.captured_at ? String(row.captured_at) : null,
    sourceRefreshedAt: row.source_refreshed_at ? String(row.source_refreshed_at) : null,
  };
}

function normalizeServerName(s: string): string {
  return s
    .toUpperCase()
    .replace(/[İI]/g, "I")
    .replace(/[^A-Z0-9]/g, "");
}

/**
 * Bizim sunucu adımızı API kataloğundaki kanonik adla eşleştirir.
 * (Örn. bizim "ATLAS" adımız API'de farklı isimle geçiyorsa eşleşme bulunamayabilir;
 *  bu durumda ham adla denemek yerine boş döneriz ve sayfa DB tahtasına düşer.)
 */
async function resolveServerName(gameCode: string, wanted: string): Promise<string | null> {
  const data = await apiGet("/catalog/servers", { game: gameCode }, 600);
  if (!Array.isArray(data)) return null;
  const target = normalizeServerName(wanted);
  for (const row of data as RawRow[]) {
    const name = row.server_name ? String(row.server_name) : "";
    if (name && normalizeServerName(name) === target) return name;
  }
  return null;
}

/** Belirli oyun+sunucudaki tüm canlı kaynak teklifleri (en ucuz satış önce sıralı gelir). */
export async function fetchLiveCompare(gameSlug: string, serverName: string): Promise<LiveQuote[]> {
  const gameCode = GAME_CODE_BY_SLUG[gameSlug];
  if (!gameCode || !hasLivePrices()) return [];
  const canonical = (await resolveServerName(gameCode, serverName)) ?? serverName;
  const data = await apiGet("/prices/compare", { game: gameCode, server: canonical }, 30);
  if (!Array.isArray(data)) return [];
  return (data as RawRow[])
    .map(mapQuote)
    .filter((q): q is LiveQuote => q !== null)
    .sort((a, b) => a.sellPrice - b.sellPrice || b.buyPrice - a.buyPrice);
}

/** Oyunun tüm sunucularındaki güncel fiyatlardan en iyi alış/satış özeti üretir. */
export async function fetchLiveBoard(gameSlug: string): Promise<LiveBoardRow[]> {
  const gameCode = GAME_CODE_BY_SLUG[gameSlug];
  if (!gameCode || !hasLivePrices()) return [];
  const data = await apiGet("/prices/current", { game: gameCode }, 30);
  if (!Array.isArray(data)) return [];
  const byServer = new Map<string, LiveBoardRow>();
  for (const row of data as RawRow[]) {
    const q = mapQuote(row);
    const serverName = String(row.server_name ?? row.server ?? "");
    if (!q || !serverName) continue;
    const cur = byServer.get(serverName);
    if (!cur) {
      byServer.set(serverName, {
        gameCode,
        serverName,
        bestBuy: q.buyPrice,
        bestSell: q.sellPrice,
        sourceCount: 1,
        capturedAt: q.capturedAt,
      });
    } else {
      cur.bestBuy = Math.max(cur.bestBuy, q.buyPrice);
      cur.bestSell = Math.min(cur.bestSell, q.sellPrice);
      cur.sourceCount += 1;
      if (q.capturedAt && (!cur.capturedAt || q.capturedAt > cur.capturedAt)) {
        cur.capturedAt = q.capturedAt;
      }
    }
  }
  return [...byServer.values()].sort((a, b) => a.serverName.localeCompare(b.serverName, "tr"));
}
