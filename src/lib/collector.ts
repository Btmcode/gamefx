/**
 * Kaynak satıcılardan doğrudan canlı GB fiyatı toplama (EnUcuzGB'ye ihtiyaç yok).
 *
 * EnUcuzGB'nin yaptığı işin aynısı, kendi tarafımızda: satıcıların herkese açık
 * fiyat sayfaları belirli aralıklarla (5 dk) sunucu tarafından çekilir, fiyatlar
 * 1 GB başına TRY'ye normalize edilip `source_quotes` tablosuna yazılır.
 *
 * Politika kontrolleri (26.12.2026'da doğrulandı):
 * - Kopazar (kopazar.com): robots.txt'inde "toplu fiyat çıkarımı ile rakip
 *   katalog/fiyat listesi kurmak yasaktır" bildirimi var → BİLEREK HARİÇ.
 * - ByNoGame, OyunEks, KlasGame: robots.txt `Allow: /` (yalnızca hesap/panel
 *   yolları kapalı), anti-extraction bildirimi yok → dahil.
 * - Tüm çekimlerde dürüst User-Agent kullanılır, 5 dk tazeleme sınırı vardır,
 *   403/429 durumunda ısrar edilmez (son başarılı değerler tabloda kalır).
 *
 * Kill-switch: EXTERNAL_SOURCES_DISABLED=1 → toplayıcı tamamen kapanır.
 *
 * Birim dönüşümü: satıcılar 1M / 10M / 100M birimleriyle fiyatlıyor;
 * 1 GB = 100M → çarpan = 100 / birimM.
 *
 * DİKKAT (OyunEks etiketleri): kartlardaki "SELL" = ziyaretçinin siteye satışı
 * (satıcının ALIŞ teklifi), "BUY" = ziyaretçinin siteden alışı (satıcının
 * SATIŞ teklifi). Yani SELL→buyPrice, BUY→sellPrice olarak eşlenir;
 * doğrulama (buy < sell) ters eşlemeyi yakalar.
 */

import {
  upsertSourceQuotes,
  getSourceLastFetch,
  recordQuoteHistory,
  type SourceQuoteRow,
} from "@/lib/db";

const UA = "GameFX-Borsa/1.0 (+https://gamefx.vercel.app/borsa)";
const FRESH_MS = 5 * 60 * 1000;

export interface ParsedQuote {
  serverName: string;
  buyPrice: number | null;
  sellPrice: number | null;
}

/** "1.200,50" | "15,00" | "120" | "24,30" → number */
export function parseTrNumber(s: string): number | null {
  const t = s.trim().replace(/\s/g, "");
  if (!t) return null;
  const normalized = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = parseFloat(normalized);
  return isFinite(n) ? n : null;
}

/** Ham HTML → düz metin (script/style atılır, etiketler boşluğa çevrilir). */
export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&#8217;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const SERVER_ALIAS: Record<string, string> = {
  ZERO: "ZEROBİRLEŞİK",
  ZEROBIRLESIK: "ZEROBİRLEŞİK",
  ZEROBIRLEŞIK: "ZEROBİRLEŞİK",
  GOKTURK: "GÖKTÜRK",
};

export function canonicalServer(raw: string): string {
  /* Varsayılan (locale-bağımsız) uppercase: 'i'→'I'. tr-TR kullanılmaz,
     çünkü "Galantis"→"GALANTİS" olur ve allowlist'lerle eşleşmez.
     Zaten büyük yazılmış İ'leri de I'ya katlarız (MINARK vb. DB adlarıyla uyum). */
  const up = raw.trim().toUpperCase().replace(/İ/g, "I");
  return SERVER_ALIAS[up] ?? up;
}

const KO_SERVERS = new Set([
  "ATLAS", "ORACLE", "LUNA", "CARNAC", "ZEROBİRLEŞİK", "ZERO",
  "DRYADS", "DESTAN", "MINARK", "OREADS", "ZION",
]);
const RISE_SERVERS = new Set([
  "AARVAD", "GALANTIS", "GÖKTÜRK", "GOKTURK", "GORDON", "ARES", "ZENON",
]);

/** Fiyat çifti doğrulaması: buy < sell, aralık makul, 9999 yer tutucusu değil. */
function validPrices(buy: number | null, sell: number | null): boolean {
  if (buy == null && sell == null) return false;
  for (const p of [buy, sell]) {
    if (p != null && !(p > 10 && p < 9999)) return false;
  }
  if (buy != null && sell != null && !(buy < sell)) return false;
  return true;
}

function perGb(price: number, unitM: number): number {
  return Math.round((price * (100 / unitM)) * 100) / 100;
}

/* ------------------------------------------------------------------ */
/* ByNoGame — KO kategori sayfası (10M birim, alış+satış TL)           */
/* Kart metni: "Knight Online Atlas Gold Bar GB (10 M) ... 120TL       */
/*             Şimdi Al 103 TL'den Bize Sat"                            */
/* ------------------------------------------------------------------ */
export function parseByNoGame(html: string): ParsedQuote[] {
  const text = htmlToText(html);
  const out = new Map<string, ParsedQuote>();
  const re = /([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+Gold Bar GB\s*\((\d+)\s*M\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const server = canonicalServer(m[1]);
    if (!KO_SERVERS.has(server) || out.has(server)) continue;
    const unitM = parseInt(m[2], 10);
    if (![1, 10, 100].includes(unitM)) continue;
    const window = text.slice(m.index, m.index + 500);

    const buyM = window.match(/([\d.,]+)\s*TL[^0-9]{0,4}den Bize Sat/i);
    const buyRaw = buyM ? parseTrNumber(buyM[1]) : null;

    let sellRaw: number | null = null;
    const priceRe = /([\d.,]+)\s*TL\b/g;
    let pm: RegExpExecArray | null;
    while ((pm = priceRe.exec(window)) !== null) {
      if (buyM && pm.index === window.indexOf(buyM[0])) continue;
      sellRaw = parseTrNumber(pm[1]);
      break;
    }

    const buy = buyRaw != null ? perGb(buyRaw, unitM) : null;
    const sell = sellRaw != null ? perGb(sellRaw, unitM) : null;
    if (!validPrices(buy, sell)) continue;
    out.set(server, { serverName: server, buyPrice: buy, sellPrice: sell });
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------ */
/* OyunEks — KO + Rise kategori sayfaları                              */
/* Kart metni: "Atlas GB (1M) Knight Online Goldbar SELL 10,50 TL      */
/*             BUY 12,00 TL"  (SELL→alışımız, BUY→satışımız; bkz. üst)  */
/* ------------------------------------------------------------------ */
export function parseOyuneks(html: string, gameSlug: string): ParsedQuote[] {
  const text = htmlToText(html);
  const allowed = gameSlug === "rise-online" ? RISE_SERVERS : KO_SERVERS;
  const out = new Map<string, ParsedQuote>();
  const re =
    /([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(?:GB|Gold)\s*\(?(\d+)M\)?[^0-9]{0,120}?SELL\s*([\d.,]+)\s*TL[^0-9]{0,60}?BUY\s*([\d.,]+)\s*TL/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const server = canonicalServer(m[1]);
    if (!allowed.has(server) || out.has(server)) continue;
    const unitM = parseInt(m[2], 10);
    if (![1, 10, 100].includes(unitM)) continue;
    const buyRaw = parseTrNumber(m[3]); // SELL etiketi = satıcının alış teklifi
    const sellRaw = parseTrNumber(m[4]); // BUY etiketi = satıcının satış teklifi
    const buy = buyRaw != null ? perGb(buyRaw, unitM) : null;
    const sell = sellRaw != null ? perGb(sellRaw, unitM) : null;
    if (!validPrices(buy, sell)) continue;
    out.set(server, { serverName: server, buyPrice: buy, sellPrice: sell });
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------ */
/* KlasGame — /goldbar hub sayfası (Rise: Alış/Satış ₺ tablosu, 1M)     */
/* Satır metni: "Rise Online World Galantis Gold - 1M 1.000.000 Coins  */
/*   ... Alış 3,25 ₺ Satış 3,45 ₺ Stokta"                               */
/* Stok dışı / 9.999 ₺ yer tutucuları atlanır.                          */
/* ------------------------------------------------------------------ */
export function parseKlasGameGoldbar(html: string): ParsedQuote[] {
  const text = htmlToText(html);
  const out = new Map<string, ParsedQuote>();
  const re = /([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+Gold\s*-\s*(\d+)M/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const server = canonicalServer(m[1]);
    if (!RISE_SERVERS.has(server) || out.has(server)) continue;
    const unitM = parseInt(m[2], 10);
    if (![1, 10, 100].includes(unitM)) continue;
    const window = text.slice(m.index, m.index + 700);
    if (window.includes("Stok Dışı")) continue;
    const pair = window.match(/Alış\s*([\d.,]+)\s*₺\s*Satış\s*([\d.,]+)\s*₺/);
    if (!pair) continue;
    const buyRaw = parseTrNumber(pair[1]);
    const sellRaw = parseTrNumber(pair[2]);
    const buy = buyRaw != null ? perGb(buyRaw, unitM) : null;
    const sell = sellRaw != null ? perGb(sellRaw, unitM) : null;
    if (!validPrices(buy, sell)) continue;
    out.set(server, { serverName: server, buyPrice: buy, sellPrice: sell });
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------ */
/* KlasGame — KO kategori sayfası (yalnız SATIŞ fiyatı ₺, 1M/10M/100M) */
/* Kart metni: "Carnac GB - 1M 1.000.000 Coins ... 15,00 ₺"            */
/* ------------------------------------------------------------------ */
export function parseKlasGameCategory(html: string): ParsedQuote[] {
  const text = htmlToText(html);
  const out = new Map<string, ParsedQuote>();
  const re = /([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(?:GB\s*)?-\s*(\d+)M/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const server = canonicalServer(m[1]);
    if (!KO_SERVERS.has(server) || out.has(server)) continue;
    const unitM = parseInt(m[2], 10);
    if (![1, 10, 100].includes(unitM)) continue;
    const window = text.slice(m.index, m.index + 700);
    const price = window.match(/([\d.,]+)\s*₺/);
    if (!price) continue;
    const sellRaw = parseTrNumber(price[1]);
    const sell = sellRaw != null ? perGb(sellRaw, unitM) : null;
    if (!validPrices(null, sell)) continue;
    out.set(server, { serverName: server, buyPrice: null, sellPrice: sell });
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------ */
/* Çekim katmanı                                                       */
/* ------------------------------------------------------------------ */

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": UA,
        "Accept-Language": "tr-TR,tr;q=0.9",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

interface SourceDef {
  code: string;
  name: string;
  gameSlug: string;
  url: string;
  parse: (html: string) => ParsedQuote[];
}

const SOURCES: SourceDef[] = [
  {
    code: "bynogame",
    name: "ByNoGame",
    gameSlug: "knight-online",
    url: "https://www.bynogame.com/tr/knight-online-gb-trading-and-gold-bar-c-152",
    parse: parseByNoGame,
  },
  {
    code: "oyuneks",
    name: "OyunEks",
    gameSlug: "knight-online",
    url: "https://oyuneks.com/en/knight-online-world/knight-online-goldbar-ko-gb",
    parse: (h) => parseOyuneks(h, "knight-online"),
  },
  {
    code: "oyuneks",
    name: "OyunEks",
    gameSlug: "rise-online",
    url: "https://oyuneks.com/en/rise-online-world/rise-online-gold-alis-satis",
    parse: (h) => parseOyuneks(h, "rise-online"),
  },
  {
    code: "klasgame",
    name: "KlasGame",
    gameSlug: "knight-online",
    url: "https://www.klasgame.com/knight-online/gb-goldbar-premium-cash",
    parse: parseKlasGameCategory,
  },
  {
    code: "klasgame",
    name: "KlasGame",
    gameSlug: "rise-online",
    url: "https://www.klasgame.com/goldbar",
    parse: parseKlasGameGoldbar,
  },
];

let refreshing: Promise<void> | null = null;

/**
 * Kaynaklar bayatsa (5 dk) çekip DB'ye yazar. Sayfa akışını asla bozmaz:
 * hatalar yutulur, eski değerler tabloda kalmaya devam eder.
 * EXTERNAL_SOURCES_DISABLED=1 ise hiçbir şey yapmaz.
 */
export async function refreshExternalQuotesIfStale(): Promise<void> {
  if (process.env.EXTERNAL_SOURCES_DISABLED === "1") return;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const now = Date.now();
      const stale = new Set<string>();
      for (const s of SOURCES) {
        if (stale.has(s.code)) continue;
        const last = await getSourceLastFetch(s.code).catch(() => null);
        const lastMs = last ? Date.parse(last) : NaN;
        if (!isFinite(lastMs) || now - lastMs > FRESH_MS) stale.add(s.code);
      }
      if (!stale.size) return;

      const fetchedAt = new Date().toISOString();
      const jobs = SOURCES.filter((s) => stale.has(s.code)).map(async (s) => {
        const html = await fetchHtml(s.url);
        if (!html) return [] as SourceQuoteRow[];
        try {
          return s.parse(html).map<SourceQuoteRow>((q) => ({
            source: s.code,
            sourceName: s.name,
            gameSlug: s.gameSlug,
            serverName: q.serverName,
            buyPrice: q.buyPrice,
            sellPrice: q.sellPrice,
            sourceUrl: s.url,
            fetchedAt,
          }));
        } catch {
          return [] as SourceQuoteRow[];
        }
      });
      const results = await Promise.allSettled(jobs);
      const rows: SourceQuoteRow[] = results.flatMap((r) =>
        r.status === "fulfilled" ? r.value : []
      );
      if (rows.length) {
        await upsertSourceQuotes(rows);
        /* Grafik çizgisi için geçmişe işle (best-effort) */
        await recordQuoteHistory(
          rows.map((r) => ({
            source: r.source,
            gameSlug: r.gameSlug,
            productKey: `GB:${r.serverName}`,
            buyPrice: r.buyPrice,
            sellPrice: r.sellPrice,
            at: r.fetchedAt,
          }))
        ).catch(() => undefined);
      }
    } catch {
      /* toplayıcı sayfayı asla düşürmez */
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}
