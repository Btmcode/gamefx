import Link from "next/link";
import { listGamesWithServers, getQuoteBoard, listQuotes } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtNum } from "@/lib/format";
import { hasLivePrices, fetchLiveBoard, fetchLiveCompare, type LiveBoardRow, type LiveQuote } from "@/lib/enucuzgb";
import { listSourceQuotes, type SourceQuoteRow } from "@/lib/db";
import { refreshExternalQuotesIfStale } from "@/lib/collector";
import QuoteForm from "@/components/QuoteForm";

export const dynamic = "force-dynamic";

const GAME_NAMES: Record<string, string> = {
  knight: "Knight Online",
  rise: "Rise Online",
  risemobile: "Rise Online Mobile",
};

export default async function BorsaPage({
  searchParams,
}: {
  searchParams: { game?: string; server?: string };
}) {
  const game = searchParams.game || "";
  const server = searchParams.server || "";

  const [games, boardAll, quotes, allQuotes] = await Promise.all([
    listGamesWithServers(),
    getQuoteBoard(),
    listQuotes({ gameSlug: game || undefined, serverName: server || undefined }),
    listQuotes(),
  ]);

  const session = getSession();
  const myQuotes = session ? allQuotes.filter((q) => q.sellerId === session.uid) : [];

  const board = boardAll.filter(
    (b) =>
      (!game || b.gameSlug === game) && (!server || b.serverName === server)
  );

  const serversForGame = game
    ? games.find((g) => g.slug === game)?.servers ?? []
    : games.flatMap((g) => g.servers);

  /* Canlı EnUcuzGB fiyatları (yalnızca ENUCUZGB_API_KEY tanımlıysa) */
  const liveEnabled = hasLivePrices();
  let liveBoard: LiveBoardRow[] = [];
  let liveCompare: LiveQuote[] = [];
  if (liveEnabled) {
    const slugs = game ? [game] : ["knight-online", "rise-online"];
    const parts = await Promise.all(slugs.map((s) => fetchLiveBoard(s)));
    liveBoard = parts.flat().filter((b) => !server || b.serverName === server);
    if (game && server) liveCompare = await fetchLiveCompare(game, server);
  }

  /* Kaynak satıcılardan doğrudan canlı fiyatlar (enucuzgb yok; bkz. collector.ts).
     Bayatsa çeker (5 dk tazeleme), sonra DB'deki son değerleri okur. */
  await refreshExternalQuotesIfStale().catch(() => undefined);
  const sourceQuotesAll = await listSourceQuotes();
  const sourceQuotes = sourceQuotesAll.filter(
    (q) => (!game || q.gameSlug === game) && (!server || q.serverName === server)
  );
  const sourceGroups = new Map<string, SourceQuoteRow[]>();
  for (const q of sourceQuotes) {
    const arr = sourceGroups.get(q.gameSlug) ?? [];
    arr.push(q);
    sourceGroups.set(q.gameSlug, arr);
  }
  const bestByServer = new Map<string, { buy: number | null; sell: number | null }>();
  for (const q of sourceQuotes) {
    const key = `${q.gameSlug}|${q.serverName}`;
    const cur = bestByServer.get(key) ?? { buy: null, sell: null };
    if (q.buyPrice != null) cur.buy = cur.buy == null ? q.buyPrice : Math.max(cur.buy, q.buyPrice);
    if (q.sellPrice != null) cur.sell = cur.sell == null ? q.sellPrice : Math.min(cur.sell, q.sellPrice);
    bestByServer.set(key, cur);
  }
  const gameNameBySlug = new Map(games.map((g) => [g.slug, g.name]));

  const inputCls =
    "rounded-lg border border-edge bg-panel px-3 py-2 text-sm text-white focus:border-brand focus:outline-none";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black">GB Borsası</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          Satıcıların sunucu bazlı Gold Bar alış/satış teklifleri. En iyi alış ve satış
          fiyatları oyuncu tekliflerinden oluşur — kendi teklifini ekleyerek tahtada yer al.
        </p>
      </div>

      {liveEnabled ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-up/40 bg-up/10 px-4 py-3 text-sm text-up">
          <span className="h-2 w-2 animate-pulse2 rounded-full bg-up" />
          <span>
            <strong>Canlı fiyatlar bağlı:</strong> EnUcuzGB Fiyat API&apos;sinden besleniyor
            (30 sn önbellek). Kaynak:{" "}
            <a href="https://www.enucuzgb.com/api/docs/prices" target="_blank" rel="noreferrer" className="underline">
              enucuzgb.com
            </a>
          </span>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Canlı EnUcuzGB fiyatları şu an kapalı: sunucuda <span className="font-mono">ENUCUZGB_API_KEY</span> tanımlı
          değil. Aşağıda kaynak satıcıların canlı fiyatları ve GameFX kullanıcı teklifleri gösteriliyor.
        </div>
      )}

      {session ? (
        <QuoteForm games={games} myQuotes={myQuotes} />
      ) : (
        <div className="rounded-xl border border-edge bg-panel p-5 text-sm">
          Teklif vermek için{" "}
          <Link href="/giris?next=/borsa" className="text-brand hover:underline">
            giriş yapın
          </Link>
          . Teklifler anında tahtada görünür.
        </div>
      )}

      <form method="get" action="/borsa" className="flex flex-wrap items-end gap-2">
        <div>
          <label className="mb-1 block text-xs text-muted">Oyun</label>
          <select name="game" defaultValue={game} className={inputCls}>
            <option value="">Tüm Oyunlar</option>
            {games.map((g) => (
              <option key={g.id} value={g.slug}>{g.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-muted">Sunucu</label>
          <select name="server" defaultValue={server} className={inputCls}>
            <option value="">Tüm Sunucular</option>
            {serversForGame.map((s) => (
              <option key={s.id} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-bg hover:brightness-110">
          Filtrele
        </button>
        {(game || server) && (
          <Link href="/borsa" className="rounded-lg border border-edge px-4 py-2 text-sm text-slate-300 hover:bg-panel">
            Temizle
          </Link>
        )}
      </form>

      {liveEnabled && liveBoard.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">
            Canlı Tahta <span className="text-sm font-medium text-muted">(EnUcuzGB kaynakları)</span>
          </h2>
          <div className="overflow-x-auto rounded-xl border border-up/30">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Oyun / Sunucu</th>
                  <th className="px-4 py-3 text-right">En İyi Alış (₺/GB)</th>
                  <th className="px-4 py-3 text-right">En İyi Satış (₺/GB)</th>
                  <th className="px-4 py-3 text-right">Kaynak Sayısı</th>
                  <th className="px-4 py-3 text-right">Son Kayıt</th>
                </tr>
              </thead>
              <tbody>
                {liveBoard.map((b) => (
                  <tr key={b.gameCode + b.serverName} className="border-t border-edge hover:bg-panel/60">
                    <td className="px-4 py-2.5 font-medium">
                      {GAME_NAMES[b.gameCode] ?? b.gameCode} · <span className="font-semibold">{b.serverName}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-down">{fmtTRY(b.bestBuy)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">{fmtTRY(b.bestSell)}</td>
                    <td className="px-4 py-2.5 text-right text-muted">{b.sourceCount} kaynak</td>
                    <td className="px-4 py-2.5 text-right text-xs text-muted">{b.capturedAt ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {liveEnabled && game && server && liveCompare.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">
            Canlı Kaynak Karşılaştırması <span className="text-sm font-medium text-muted">— {server.toUpperCase()}</span>
          </h2>
          <div className="overflow-x-auto rounded-xl border border-up/30">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Kaynak</th>
                  <th className="px-4 py-3 text-right">Alış (₺/GB)</th>
                  <th className="px-4 py-3 text-right">Satış (₺/GB)</th>
                  <th className="px-4 py-3 text-right">Kaynak Yenileme</th>
                  <th className="px-4 py-3 text-right">Son Kayıt</th>
                </tr>
              </thead>
              <tbody>
                {liveCompare.map((q, i) => (
                  <tr key={q.source + i} className="border-t border-edge hover:bg-panel/60">
                    <td className="px-4 py-2.5 font-medium">{q.sourceDisplayName}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-down">{fmtTRY(q.buyPrice)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">{fmtTRY(q.sellPrice)}</td>
                    <td className="px-4 py-2.5 text-right text-xs text-muted">{q.sourceRefreshedAt ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right text-xs text-muted">{q.capturedAt ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-muted">
            Fiyatlar EnUcuzGB canlı kaynaklarından alınır (kaynak logoları kullanılmaz, yalnızca ad/fiyat gösterilir).
          </p>
        </section>
      )}

      {liveEnabled && game && server && liveCompare.length === 0 && (
        <p className="rounded-xl border border-edge bg-panel px-4 py-3 text-sm text-muted">
          Bu sunucu için canlı kaynak verisi alınamadı (API kataloğunda eşleşme olmayabilir);
          aşağıdaki kullanıcı teklifleri geçerlidir.
        </p>
      )}

      <section>
        <h2 className="mb-1 text-lg font-bold">
          Kaynaklardan Canlı Fiyatlar{" "}
          <span className="text-sm font-medium text-muted">(ByNoGame · OyunEks · KlasGame — doğrudan satıcı sitelerinden)</span>
        </h2>
        <p className="mb-3 max-w-2xl text-xs text-muted">
          Fiyatlar kaynak satıcıların herkese açık sayfalarından sunucuda çekilir ve 1 GB başına
          ₺ olarak gösterilir. EnUcuzGB kullanılmaz. Son çekim zamanı her satırda yazar;
          fiyatlar son 5 dakikanın değerleridir, alışveriş öncesi kaynak siteden teyit edin.
        </p>
        {sourceQuotes.length === 0 ? (
          <p className="rounded-xl border border-edge bg-panel px-4 py-3 text-sm text-muted">
            Kaynak satıcı fiyatları şu an çekilemiyor (kaynak siteler yanıt vermiyor olabilir).
            Başarılı bir çekim gerçekleştiğinde canlı fiyatlar burada görünecek; aşağıdaki
            kullanıcı teklifleri geçerlidir.
          </p>
        ) : (
          [...sourceGroups.entries()].map(([slug, rows]) => (
            <div key={slug} className="mb-4">
              <h3 className="mb-2 text-sm font-bold text-slate-200">{gameNameBySlug.get(slug) ?? slug}</h3>
              <div className="overflow-x-auto rounded-xl border border-edge">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
                    <tr>
                      <th className="px-4 py-3">Sunucu</th>
                      <th className="px-4 py-3">Kaynak</th>
                      <th className="px-4 py-3 text-right">Alış (₺/GB)</th>
                      <th className="px-4 py-3 text-right">Satış (₺/GB)</th>
                      <th className="px-4 py-3 text-right">Son Çekim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((q) => {
                      const best = bestByServer.get(`${q.gameSlug}|${q.serverName}`);
                      const isBestBuy = q.buyPrice != null && best?.buy === q.buyPrice;
                      const isBestSell = q.sellPrice != null && best?.sell === q.sellPrice;
                      return (
                        <tr key={q.source + q.serverName} className="border-t border-edge hover:bg-panel/60">
                          <td className="px-4 py-2.5 font-semibold">{q.serverName}</td>
                          <td className="px-4 py-2.5">
                            {q.sourceUrl ? (
                              <a href={q.sourceUrl} target="_blank" rel="noreferrer" className="font-medium text-slate-200 hover:text-brand">
                                {q.sourceName} ↗
                              </a>
                            ) : (
                              <span className="font-medium text-slate-200">{q.sourceName}</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono text-down">
                            {q.buyPrice != null ? fmtTRY(q.buyPrice) : "—"}
                            {isBestBuy && (
                              <span className="ml-2 rounded bg-down/15 px-1.5 py-0.5 text-[10px] font-bold text-down">EN İYİ ALIŞ</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">
                            {q.sellPrice != null ? fmtTRY(q.sellPrice) : "—"}
                            {isBestSell && (
                              <span className="ml-2 rounded bg-up/15 px-1.5 py-0.5 text-[10px] font-bold text-up">EN UCUZ SATIŞ</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs text-muted">
                            {new Date(q.fetchedAt).toLocaleString("tr-TR")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Sunucu Özeti <span className="text-sm font-medium text-muted">(GameFX kullanıcı teklifleri)</span></h2>
        <div className="overflow-x-auto rounded-xl border border-edge">
          <table className="w-full min-w-[700px] text-sm">
            <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Oyun / Sunucu</th>
                <th className="px-4 py-3 text-right">En İyi Alış</th>
                <th className="px-4 py-3 text-right">En İyi Satış</th>
                <th className="px-4 py-3 text-right">Makas</th>
                <th className="px-4 py-3 text-right">Teklif / Stok</th>
              </tr>
            </thead>
            <tbody>
              {board.map((b) => (
                <tr key={b.serverId} className="border-t border-edge hover:bg-panel/60">
                  <td className="px-4 py-2.5">
                    <span style={{ color: b.gameColor }} className="font-semibold">{b.gameShort}</span>{" "}
                    <span className="font-medium">{b.serverName}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-down">{fmtTRY(b.bestBuy)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">{fmtTRY(b.bestSell)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-muted">{fmtTRY(b.bestSell - b.bestBuy)}</td>
                  <td className="px-4 py-2.5 text-right text-muted">{b.quoteCount} · {fmtNum(b.totalStock, 0)} GB</td>
                </tr>
              ))}
              {board.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">Bu filtreye uygun teklif yok.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Tüm Teklifler ({quotes.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-edge">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Satıcı</th>
                <th className="px-4 py-3">Oyun / Sunucu</th>
                <th className="px-4 py-3 text-right">Alış (₺)</th>
                <th className="px-4 py-3 text-right">Satış (₺)</th>
                <th className="px-4 py-3 text-right">Stok</th>
                <th className="px-4 py-3">Not</th>
                <th className="px-4 py-3 text-right">Güncelleme</th>
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id} className="border-t border-edge hover:bg-panel/60">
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
                  <td className="px-4 py-2.5 text-right font-mono text-down">{fmtTRY(q.buyPrice)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">{fmtTRY(q.sellPrice)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-muted">{fmtNum(q.stock, 0)}</td>
                  <td className="px-4 py-2.5 text-muted">{q.note ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted">
                    {new Date(q.updatedAt).toLocaleString("tr-TR")}
                  </td>
                </tr>
              ))}
              {quotes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted">
                    Teklif bulunamadı. {session ? "Yukarıdan ilk teklifi verin!" : "Teklif vermek için giriş yapın."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">
          Fiyatlar satıcılar tarafından girilir. Alışveriş öncesi satıcıyla mesajlaşarak
          güncel stoğu teyit edin.
        </p>
      </section>
    </div>
  );
}
