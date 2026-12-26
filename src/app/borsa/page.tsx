import Link from "next/link";
import {
  listGamesWithServers,
  getQuoteBoard,
  listQuotes,
  listSourceQuotes,
  listQuoteHistory,
} from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtNum } from "@/lib/format";
import { refreshExternalQuotesIfStale } from "@/lib/collector";
import QuoteForm from "@/components/QuoteForm";

export const dynamic = "force-dynamic";

const GB_GAMES = ["knight-online", "rise-online"];

/** Son 24 saatte satış fiyatındaki % değişim (fiyat geçmişinden). */
async function change24h(gameSlug: string, serverName: string): Promise<number | null> {
  const pts = (await listQuoteHistory(gameSlug, `GB:${serverName}`, 1500)).filter(
    (p) => p.sellPrice != null
  );
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1].sellPrice as number;
  const target = Date.now() - 24 * 3600 * 1000;
  let ref = pts[0].sellPrice as number;
  for (const p of pts) {
    if (new Date(p.at).getTime() <= target) ref = p.sellPrice as number;
    else break;
  }
  if (!ref || ref <= 0) return null;
  return Math.round(((last - ref) / ref) * 10000) / 100;
}

interface MarketRow {
  gameSlug: string;
  gameShort: string;
  gameColor: string;
  serverName: string;
  buy: number | null;
  sell: number | null;
  userBuy: number | null;
  userSell: number | null;
  quoteCount: number;
  change: number | null;
}

export default async function BorsaPage({
  searchParams,
}: {
  searchParams: { game?: string };
}) {
  const game = searchParams.game || "";

  const [games, boardAll, quotes, allQuotes] = await Promise.all([
    listGamesWithServers(),
    getQuoteBoard(),
    listQuotes({ gameSlug: game || undefined }),
    listQuotes(),
  ]);

  const session = getSession();
  const myQuotes = session ? allQuotes.filter((q) => q.sellerId === session.uid) : [];

  /* Piyasa fiyatlarını tazele (bayatsa), sonra en iyi değerleri topla */
  await refreshExternalQuotesIfStale().catch(() => undefined);
  const sourceQuotes = await listSourceQuotes();
  const marketBest = new Map<string, { buy: number | null; sell: number | null }>();
  let latestFetch: string | null = null;
  for (const q of sourceQuotes) {
    if (!latestFetch || q.fetchedAt > latestFetch) latestFetch = q.fetchedAt;
    /* 30 dakikadan eski kaynak verisi en iyi fiyat hesabına girmez (bayat fiyat koruması) */
    if (new Date(q.fetchedAt).getTime() < Date.now() - 30 * 60 * 1000) continue;
    const key = `${q.gameSlug}|${q.serverName}`;
    const cur = marketBest.get(key) ?? { buy: null, sell: null };
    if (q.buyPrice != null) cur.buy = cur.buy == null ? q.buyPrice : Math.max(cur.buy, q.buyPrice);
    if (q.sellPrice != null) cur.sell = cur.sell == null ? q.sellPrice : Math.min(cur.sell, q.sellPrice);
    marketBest.set(key, cur);
  }

  const userBest = new Map<string, { buy: number; sell: number; count: number }>();
  for (const b of boardAll) {
    userBest.set(`${b.gameSlug}|${b.serverName}`, {
      buy: b.bestBuy,
      sell: b.bestSell,
      count: b.quoteCount,
    });
  }

  const gbGames = games.filter((g) => GB_GAMES.includes(g.slug) && (!game || g.slug === game));
  const rows: MarketRow[] = await Promise.all(
    gbGames.flatMap((g) =>
      g.servers.map(async (s) => {
        const key = `${g.slug}|${s.name}`;
        const m = marketBest.get(key);
        const u = userBest.get(key);
        return {
          gameSlug: g.slug,
          gameShort: g.short,
          gameColor: g.color,
          serverName: s.name,
          buy: m?.buy ?? u?.buy ?? null,
          sell: m?.sell ?? u?.sell ?? null,
          userBuy: u?.buy ?? null,
          userSell: u?.sell ?? null,
          quoteCount: u?.count ?? 0,
          change: await change24h(g.slug, s.name),
        };
      })
    )
  );
  rows.sort((a, b) => a.gameSlug.localeCompare(b.gameSlug) || a.serverName.localeCompare(b.serverName));

  const updatedLabel = latestFetch
    ? new Date(latestFetch).toLocaleString("tr-TR", {
        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
      })
    : null;

  const pill =
    "rounded-full px-3.5 py-1.5 text-sm font-medium transition border border-edge";
  const pillOn = "bg-brand text-bg border-brand font-bold";
  const pillOff = "bg-panel text-muted hover:text-white hover:border-slate-500";

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black tracking-tight sm:text-3xl">
            GB Piyasa
            <span className="mt-0.5 h-2.5 w-2.5 animate-pulse2 rounded-full bg-up" title="Canlı" />
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Sunucu bazlı Gold Bar alış/satış fiyatları (₺/GB). En iyi alış ve satış değerleri
            canlı tahtadan oluşur; satırlara tıklayarak borsa terminalinde işleme geçin.
          </p>
        </div>
        {updatedLabel && (
          <p className="text-xs text-muted">
            Son güncelleme <span className="font-semibold text-slate-300">{updatedLabel}</span>
          </p>
        )}
      </header>

      <nav className="flex flex-wrap gap-2">
        <Link href="/borsa" className={`${pill} ${!game ? pillOn : pillOff}`}>
          Tüm Oyunlar
        </Link>
        {games
          .filter((g) => GB_GAMES.includes(g.slug))
          .map((g) => (
            <Link
              key={g.slug}
              href={`/borsa?game=${g.slug}`}
              className={`${pill} ${game === g.slug ? pillOn : pillOff}`}
            >
              {g.name}
            </Link>
          ))}
      </nav>

      <section className="overflow-hidden rounded-2xl border border-edge bg-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-edge text-left text-[11px] uppercase tracking-wider text-muted">
                <th className="px-4 py-3 font-medium">Sunucu</th>
                <th className="px-4 py-3 text-right font-medium">Alış ₺/GB</th>
                <th className="px-4 py-3 text-right font-medium">Satış ₺/GB</th>
                <th className="px-4 py-3 text-right font-medium">Makas</th>
                <th className="px-4 py-3 text-right font-medium">24s Değişim</th>
                <th className="px-4 py-3 text-right font-medium">Topluluk (Alış/Satış)</th>
                <th className="px-4 py-3 text-right font-medium">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const spread =
                  r.buy != null && r.sell != null && r.sell >= r.buy ? r.sell - r.buy : null;
                const chg = r.change;
                const termHref = `/borsa-terminali?game=${encodeURIComponent(r.gameSlug)}&product=${encodeURIComponent(`GB:${r.serverName}`)}`;
                return (
                  <tr key={`${r.gameSlug}|${r.serverName}`} className="border-b border-edge/60 transition last:border-0 hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <Link href={termHref} className="group flex items-center gap-2">
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: `${r.gameColor}26`, color: r.gameColor }}
                        >
                          {r.gameShort}
                        </span>
                        <span className="font-semibold group-hover:text-brand">{r.serverName}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[15px] font-medium tabular-nums text-down">
                      {r.buy != null ? fmtTRY(r.buy) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[15px] font-semibold tabular-nums text-up">
                      {r.sell != null ? fmtTRY(r.sell) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted">
                      {spread != null ? fmtTRY(spread) : "—"}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono text-sm tabular-nums ${chg == null ? "text-muted" : chg >= 0 ? "text-up" : "text-down"}`}>
                      {chg == null ? "—" : `${chg >= 0 ? "▲ +" : "▼ "}%${fmtNum(Math.abs(chg), 1)}`}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-muted">
                      {r.userBuy != null || r.userSell != null
                        ? `${r.userBuy != null ? fmtTRY(r.userBuy) : "—"} / ${r.userSell != null ? fmtTRY(r.userSell) : "—"}`
                        : "—"}
                      {r.quoteCount > 0 && <span className="ml-1.5 text-[11px]">({r.quoteCount} teklif)</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={termHref}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-brand hover:text-bg"
                      >
                        Terminalde Aç
                        <span aria-hidden>→</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-muted">
                    Bu filtreye uygun sunucu bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">
          Topluluk Teklifleri{" "}
          <span className="text-sm font-medium text-muted">({quotes.length})</span>
        </h2>
        <div className="overflow-hidden rounded-2xl border border-edge bg-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-edge text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-medium">Satıcı</th>
                  <th className="px-4 py-3 font-medium">Oyun / Sunucu</th>
                  <th className="px-4 py-3 text-right font-medium">Alış (₺)</th>
                  <th className="px-4 py-3 text-right font-medium">Satış (₺)</th>
                  <th className="px-4 py-3 text-right font-medium">Stok</th>
                  <th className="px-4 py-3 font-medium">Not</th>
                  <th className="px-4 py-3 text-right font-medium">Güncelleme</th>
                </tr>
              </thead>
              <tbody>
                {quotes.map((q) => (
                  <tr key={q.id} className="border-b border-edge/60 transition last:border-0 hover:bg-white/[0.03]">
                    <td className="px-4 py-2.5">
                      <Link href={`/satici/${q.sellerId}`} className="font-medium hover:text-brand">
                        {q.sellerName}
                      </Link>
                      {session && q.sellerId === session.uid && (
                        <span className="ml-2 rounded bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold text-brand">SİZ</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-muted">
                      <span style={{ color: q.gameColor }} className="font-semibold">{q.gameShort}</span> · {q.serverName}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-down">{fmtTRY(q.buyPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-up">{fmtTRY(q.sellPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-muted">{fmtNum(q.stock, 0)}</td>
                    <td className="px-4 py-2.5 max-w-[220px] truncate text-muted">{q.note ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right text-xs tabular-nums text-muted">
                      {new Date(q.updatedAt).toLocaleString("tr-TR")}
                    </td>
                  </tr>
                ))}
                {quotes.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted">
                      Henüz teklif yok. {session ? "İlk teklifi siz verin!" : "Teklif vermek için giriş yapın."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted">
          Teklifler kullanıcılar tarafından girilir; alışveriş öncesi satıcıya mesaj atarak güncel stoğu teyit edin.
        </p>
      </section>

      {session ? (
        <QuoteForm games={games} myQuotes={myQuotes} />
      ) : (
        <div className="rounded-2xl border border-edge bg-panel p-5 text-sm">
          Kendi alış/satış teklifinizi tahtada yayınlamak için{" "}
          <Link href="/giris?next=/borsa" className="font-semibold text-brand hover:underline">
            giriş yapın
          </Link>
          . Teklifiniz anında yukarıdaki tabloda görünür.
        </div>
      )}
    </div>
  );
}
