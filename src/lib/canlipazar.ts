/**
 * EnUcuzGB Canlı Pazar API v2 istemcisi (sunucu tarafı) — USKO oyun içi canlı ilanlar.
 *
 * Dokümantasyon: https://www.enucuzgb.com/api/docs/market
 * - Base: https://www.enucuzgb.com/api/v2/
 * - Kimlik: `X-API-Key` başlığı. v2 kapsamı ("Canlı Pazar" yetkisi) ayrıca açılır;
 *   yalnızca v1 anahtarı olan hesap 403 forbidden alır.
 * - `server` parametresi kanal kodu kabul eder (örn. ATLAS-3) veya aile adı (ATLAS);
 *   anahtarın onaylı olduğu kanallar dışındaki istekler 403 server_forbidden döner.
 * - Canlı ilanlar ~30-60 sn'de bir sorgulanmalı; istemci 30 sn Next fetch önbelleği kullanır.
 * - Limitler v1 ile ortaktır: Basic 15, Pro 120, Enterprise 300 istek/dakika.
 *
 * Anahtar tanımlı değilse fonksiyonlar boş döner (sayfa "kapalı" durumu gösterir).
 *
 * Telif: API'nin döndürdüğü item ikon görselleri (item_icon_url) KULLANILMAZ;
 * yalnızca item adı, fiyat, tüccar adı ve koordinatlar (metin) gösterilir.
 */

function v2Base(): string {
  const b = process.env.ENUCUZGB_API_BASE || "https://www.enucuzgb.com/api/v1";
  // /api/v1 -> /api/v2 türet (env yalnızca v1 base tanımlıysa)
  return b.replace(/\/api\/v1\/?$/, "/api/v2");
}

export function hasLiveMarket(): boolean {
  return !!process.env.ENUCUZGB_API_KEY;
}

/** GameFX KO sunucusu -> EnUcuzGB canlı pazar kanalı/aile kodu */
export const CHANNEL_BY_SERVER: Record<string, string> = {
  ATLAS: "ATLAS-3",
  ORACLE: "ORACLE-3",
  LUNA: "LUNA-3",
  CARNAC: "CARNAC-3",
  ZEROBİRLEŞİK: "ZERO",
  DRYADS: "DRYADS",
  DESTAN: "DESTAN",
  MINARK: "MINARK",
  OREADS: "OREADS",
};

export interface LiveMarketListing {
  itemId: string | null;
  itemName: string;
  username: string;
  server: string;
  price: number | null;
  merchantType: string;
  type: string;
  posX: number | null;
  posZ: number | null;
  createdAt: string | null;
}

export interface LiveMarketResult {
  rows: LiveMarketListing[];
  /** Boş değilse kullanıcıya gösterilecek hata açıklaması (örn. yetkisiz kanal) */
  error: string | null;
}

type RawRow = Record<string, unknown>;

async function apiGetV2(
  path: string,
  params: Record<string, string>,
  revalidate = 30
): Promise<{ data: unknown; error: string | null }> {
  const key = process.env.ENUCUZGB_API_KEY;
  if (!key) return { data: null, error: "API anahtarı tanımlı değil." };
  try {
    const url = new URL(`${v2Base()}${path}`);
    for (const [k, v] of Object.entries(params)) {
      if (v) url.searchParams.set(k, v);
    }
    const res = await fetch(url.toString(), {
      headers: { "X-API-Key": key, Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
      next: { revalidate },
    });
    if (res.status === 403) {
      const txt = await res.text().catch(() => "");
      if (/server_forbidden/i.test(txt)) {
        return { data: null, error: "Bu kanal, API anahtarınızda onaylı değil (server_forbidden)." };
      }
      return { data: null, error: "API anahtarınızda Canlı Pazar (v2) kapsamı yok (403 forbidden). EnUcuzGB ekibinden v2 yetkisi isteyin." };
    }
    if (res.status === 429) {
      return { data: null, error: "İstek limiti aşıldı (429). Bir dakika sonra tekrar deneyin." };
    }
    if (!res.ok) return { data: null, error: `Canlı pazar isteği başarısız (HTTP ${res.status}).` };
    const json = (await res.json()) as { success?: boolean; data?: unknown };
    if (!json?.success) return { data: null, error: "Canlı pazar yanıtı alınamadı." };
    return { data: json.data ?? null, error: null };
  } catch {
    return { data: null, error: "Canlı pazar servisine ulaşılamadı." };
  }
}

function numOrNull(v: unknown): number | null {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return isFinite(n) ? n : null;
}

/** Canlı ilanları getirir. `server` kanal kodu (örn. ATLAS-3) veya aile adı olabilir. */
export async function fetchLiveListings(opts: {
  server?: string;
  query?: string;
  type?: "sell" | "buy";
  sort?: "price_asc" | "price_desc" | "time_desc";
  page?: number;
  limit?: number;
}): Promise<LiveMarketResult> {
  const { data, error } = await apiGetV2("/market/live", {
    server: opts.server ?? "",
    query: opts.query ?? "",
    type: opts.type ?? "sell",
    sort: opts.sort ?? "price_asc",
    page: String(opts.page ?? 1),
    limit: String(opts.limit ?? 50),
  });
  if (error) return { rows: [], error };
  if (!Array.isArray(data)) return { rows: [], error: null };

  const rows: LiveMarketListing[] = (data as RawRow[])
    .map((r) => ({
      itemId: r.item_id != null ? String(r.item_id) : null,
      itemName: String(r.item_name ?? "Bilinmeyen eşya"),
      username: String(r.username ?? "—"),
      server: String(r.server ?? opts.server ?? ""),
      price: numOrNull(r.price),
      merchantType: String(r.merchant_type ?? ""),
      type: String(r.type ?? opts.type ?? "sell"),
      posX: numOrNull(r.pos_x),
      posZ: numOrNull(r.pos_z),
      createdAt: r.created_at ? String(r.created_at) : null,
    }))
    .sort((a, b) => {
      if (a.price != null && b.price != null) return a.price - b.price;
      return 0;
    });
  return { rows, error: null };
}

export interface ItemSearchHit {
  itemId: string;
  itemName: string;
  itemType: string;
}

/** Eşya adı -> item_id çözümü (tam eşleşme `name`, alt dize `name_like`). */
export async function searchItems(name: string, exact = true): Promise<ItemSearchHit[]> {
  const param: Record<string, string> = exact ? { name } : { name_like: name };
  const { data } = await apiGetV2("/items", param);
  if (!Array.isArray(data)) return [];
  return (data as RawRow[]).map((r) => ({
    itemId: String(r.item_id ?? ""),
    itemName: String(r.item_name ?? ""),
    itemType: String(r.item_type ?? ""),
  }));
}

export interface ItemHistoryRow {
  date: string;
  avgPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  listingsCount: number | null;
}

/** Günlük fiyat geçmişi (item_id zorunlu). */
export async function fetchItemHistory(itemId: string, server?: string): Promise<ItemHistoryRow[]> {
  const { data } = await apiGetV2("/market/history", {
    item_id: itemId,
    server: server ?? "",
    type: "sell",
  });
  if (!Array.isArray(data)) return [];
  return (data as RawRow[]).map((r) => ({
    date: String(r.date ?? ""),
    avgPrice: numOrNull(r.avg_price),
    minPrice: numOrNull(r.min_price),
    maxPrice: numOrNull(r.max_price),
    listingsCount: numOrNull(r.listings_count),
  }));
}
