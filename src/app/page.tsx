import Link from "next/link";
import { listListings, listGamesWithServers, getQuoteBoard, topSellers, countUsers } from "@/lib/db";
import { fmtTRY, fmtNum } from "@/lib/format";
import ListingCard from "@/components/ListingCard";
import { Stars } from "@/components/ListingCard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [listings, games, board, sellers, userCount] = await Promise.all([
    listListings({ sort: "newest" }),
    listGamesWithServers(),
    getQuoteBoard(),
    topSellers(5),
    countUsers(),
  ]);

  const latest = listings.slice(0, 8);
  const quoteCount = board.reduce((s, b) => s + b.quoteCount, 0);
  const serverCount = games.reduce((s, g) => s + g.servers.length, 0);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="rounded-2xl border border-edge bg-gradient-to-br from-panel via-panel2 to-bg p-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-brand">
          Oyuncular Arası Gerçek Pazar
        </div>
        <h1 className="mt-3 max-w-2xl text-4xl font-black leading-tight md:text-5xl">
          Item&apos;ını ilana koy, GB&apos;ni en iyi fiyata sat.
        </h1>
        <p className="mt-3 max-w-xl text-muted">
          Knight Online ve Rise Online için item, Gold Bar ve Knight Cash pazarı.
          İlanlar gerçek oyuncular tarafından verilir; siparişini oluşturur, satıcıyla
          mesajlaşır ve teslimatta puanlarsın.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/pazar"
            className="rounded-lg bg-brand px-5 py-2.5 font-semibold text-bg transition hover:brightness-110"
          >
            Pazarı Keşfet
          </Link>
          <Link
            href="/borsa"
            className="rounded-lg border border-edge px-5 py-2.5 font-semibold text-white transition hover:bg-panel"
          >
            GB Borsası
          </Link>
          <Link
            href="/ilan-ver"
            className="rounded-lg border border-brand/50 px-5 py-2.5 font-semibold text-brand transition hover:bg-brand/10"
          >
            + İlan Ver
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat label="Aktif İlan" value={fmtNum(listings.length, 0)} />
          <Stat label="Kayıtlı Oyuncu" value={fmtNum(userCount, 0)} />
          <Stat label="Sunucu" value={String(serverCount)} />
          <Stat label="Aktif GB Teklifi" value={fmtNum(quoteCount, 0)} />
        </div>
      </section>

      {/* GB Borsası özeti */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">GB Fiyat Tahtası</h2>
          <Link href="/borsa" className="text-sm text-brand hover:underline">
            Tüm teklifler →
          </Link>
        </div>
        <div className="overflow-x-auto rounded-xl border border-edge">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Oyun</th>
                <th className="px-4 py-3">Sunucu</th>
                <th className="px-4 py-3 text-right">En İyi Alış (₺/GB)</th>
                <th className="px-4 py-3 text-right">En İyi Satış (₺/GB)</th>
                <th className="px-4 py-3 text-right">Teklif</th>
              </tr>
            </thead>
            <tbody>
              {board.map((b) => (
                <tr key={b.serverId} className="border-t border-edge transition hover:bg-panel/60">
                  <td className="px-4 py-2.5 font-medium">
                    <span style={{ color: b.gameColor }} className="font-semibold">
                      {b.gameShort}
                    </span>{" "}
                    {b.gameName}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{b.serverName}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-down">{fmtTRY(b.bestBuy)}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-up">{fmtTRY(b.bestSell)}</td>
                  <td className="px-4 py-2.5 text-right text-muted">{b.quoteCount} satıcı · {fmtNum(b.totalStock, 0)} GB</td>
                </tr>
              ))}
              {board.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">
                    Henüz GB teklifi yok. İlk teklifi sen ver!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Son ilanlar */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">Son İlanlar</h2>
          <Link href="/pazar" className="text-sm text-brand hover:underline">
            Tümünü gör →
          </Link>
        </div>
        {latest.length === 0 ? (
          <div className="rounded-xl border border-edge bg-panel p-8 text-center text-muted">
            Henüz aktif ilan yok.{" "}
            <Link href="/ilan-ver" className="text-brand hover:underline">
              İlk ilanı sen ver →
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {latest.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </section>

      {/* Nasıl çalışır + satıcılar */}
      <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-xl border border-edge bg-panel p-6">
          <h2 className="mb-4 text-lg font-bold">Nasıl Çalışır?</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Step n="1" title="İlanı Bul" text="Pazarda oyun, sunucu ve kategoriye göre filtrele; GB için fiyat tahtasını karşılaştır." />
            <Step n="2" title="Sipariş + Mesaj" text="Siparişini oluştur, satıcıyla uygulama içi mesajlaşarak karakter adı ve teslimatı netleştir." />
            <Step n="3" title="Teslim + Puan" text="Satıcı onayı ve teslim sonrası alışveriş tamamlanır; satıcıyı puanlayıp güven oluştur." />
          </div>
          <p className="mt-4 rounded-lg border border-edge bg-bg px-3 py-2 text-xs leading-relaxed text-muted">
            Güvenlik: Ödeme ve teslimat oyun içinde/satıcı kanalında yapılır. Mümkünse
            ara bulucu kullanın, teslim ekran görüntülerini saklayın ve şifrenizi asla paylaşmayın.
          </p>
        </div>
        <div className="rounded-xl border border-edge bg-panel p-6">
          <h2 className="mb-3 text-lg font-bold">Öne Çıkan Satıcılar</h2>
          {sellers.length === 0 ? (
            <p className="text-sm text-muted">Henüz tamamlanmış satış yok.</p>
          ) : (
            <ul className="space-y-3">
              {sellers.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3">
                  <span className="w-6 font-mono text-muted">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/satici/${s.id}`} className="block truncate font-medium hover:text-brand">
                      {s.name}
                    </Link>
                    <span className="text-xs text-muted">{s.completed} tamamlanan satış</span>
                  </div>
                  <Stars rating={s.rating} count={s.ratingCount} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-edge bg-bg/60 px-4 py-3">
      <div className="text-lg font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

function Step({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div>
      <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand font-black text-bg">{n}</div>
      <div className="font-semibold">{title}</div>
      <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
    </div>
  );
}
