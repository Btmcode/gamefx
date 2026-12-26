import Link from "next/link";
import {
  listListings,
  listGamesWithServers,
  getQuoteBoard,
  topSellers,
  countUsers,
  getInstrumentStats,
} from "@/lib/db";
import { fmtTRY, fmtNum } from "@/lib/format";
import ListingCard, { Stars } from "@/components/ListingCard";

export const dynamic = "force-dynamic";

interface TickerItem {
  key: string;
  label: string;
  price: number;
  change: number | null;
  href: string;
}

const TICKER_PRODUCTS: { game: string; key: string; label: string }[] = [
  { game: "cs2", key: "AK-47 | REDLINE", label: "AK-47 Redline" },
  { game: "cs2", key: "AWP | ASIIMOV", label: "AWP Asiimov" },
  { game: "cs2", key: "KARAMBIT | DOPPLER", label: "Karambit Doppler" },
  { game: "cs2", key: "SPORT GLOVES | VICE", label: "Sport Gloves Vice" },
  { game: "pubg-mobile", key: "UC 660", label: "PUBG UC 660" },
  { game: "league-of-legends", key: "RP 2800", label: "LoL RP 2800" },
  { game: "valorant", key: "VP 1000", label: "Valorant VP 1000" },
];

export default async function HomePage() {
  const [listings, games, board, sellers, userCount] = await Promise.all([
    listListings({ sort: "newest" }),
    listGamesWithServers(),
    getQuoteBoard(),
    topSellers(5),
    countUsers(),
  ]);

  /* Canlı şerit: GB çiftleri + popüler ürünler (gerçek işlem istatistikleri) */
  const gbGames = games.filter((g) => g.slug === "knight-online" || g.slug === "rise-online");
  const tickerDefs: { game: string; key: string; label: string }[] = [
    ...gbGames.flatMap((g) =>
      g.servers.map((s) => ({ game: g.slug, key: `GB:${s.name}`, label: `${g.short} ${s.name}` }))
    ),
    ...TICKER_PRODUCTS,
  ];
  const tickerItems: TickerItem[] = (
    await Promise.all(
      tickerDefs.map(async (d) => {
        const st = await getInstrumentStats(d.game, d.key);
        return {
          key: `${d.game}::${d.key}`,
          label: d.label,
          price: st.lastPrice as number,
          change: st.change24hPct,
          href: `/borsa-terminali?game=${encodeURIComponent(d.game)}&product=${encodeURIComponent(d.key)}`,
        };
      })
    )
  ).filter((t) => t.price != null);

  const latest = listings.slice(0, 8);
  const quoteCount = board.reduce((s, b) => s + b.quoteCount, 0);
  const serverCount = games.reduce((s, g) => s + g.servers.length, 0);

  return (
    <div className="space-y-14">
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden rounded-3xl border border-edge bg-gradient-to-b from-panel2 via-panel to-bg px-6 py-12 sm:px-10 sm:py-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(640px 300px at 18% -10%, rgba(233,185,75,0.16), transparent 65%), radial-gradient(560px 300px at 88% 0%, rgba(94,168,255,0.10), transparent 60%)",
          }}
        />
        <div className="relative animate-fadeUp">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
            <span className="h-1.5 w-1.5 animate-pulse2 rounded-full bg-brand" />
            Canlı P2P Borsa
          </span>
          <h1 className="mt-5 max-w-3xl text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Oyun ekonomisinin{" "}
            <span className="bg-gradient-to-r from-[#F6CE6B] via-brand to-[#C98F2B] bg-clip-text text-transparent">
              altın borsası
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            GB, CS2 skinleri, PUBG UC, LoL RP/hesapları ve Valorant VP — mum grafiği ve emir
            defteriyle gerçek oyuncular arasında. Emanet akışı ve USDT takasıyla güvenli ticaret.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/borsa-terminali" className="btn-gold px-6 py-3 text-base">
              Borsa Terminali&apos;ni Aç
              <span aria-hidden>→</span>
            </Link>
            <Link href="/pazar" className="btn-ghost px-6 py-3 text-base">
              Pazarı Keşfet
            </Link>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Aktif İlan" value={fmtNum(listings.length, 0)} />
            <Stat label="Kayıtlı Oyuncu" value={fmtNum(userCount, 0)} />
            <Stat label="İşlem Gören Sunucu" value={String(serverCount)} />
            <Stat label="Aktif GB Teklifi" value={fmtNum(quoteCount, 0)} />
          </div>
        </div>
      </section>

      {/* ---------- Canlı fiyat şeridi ---------- */}
      {tickerItems.length > 0 && (
        <section className="group relative -mx-4 overflow-hidden border-y border-white/[0.06] bg-panel/60 py-2.5 sm:-mx-6">
          <div className="flex w-max animate-marquee gap-10 group-hover:[animation-play-state:paused]">
            {[...tickerItems, ...tickerItems].map((t, i) => (
              <Link
                key={t.key + i}
                href={t.href}
                className="flex shrink-0 items-center gap-2 text-[13px]"
                aria-hidden={i >= tickerItems.length}
                tabIndex={i >= tickerItems.length ? -1 : undefined}
              >
                <span className="font-semibold text-slate-300">{t.label}</span>
                <span className="font-mono font-bold tabular-nums text-white">{fmtTRY(t.price)}</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    t.change == null ? "text-muted" : t.change >= 0 ? "text-up" : "text-down"
                  }`}
                >
                  {t.change == null
                    ? "—"
                    : `${t.change >= 0 ? "▲ +" : "▼ "}%${fmtNum(Math.abs(t.change), 1)}`}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ---------- Nasıl çalışır ---------- */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="panel-title">Emanet Akışı</p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight">Nasıl çalışır?</h2>
          </div>
          <p className="text-sm text-muted">Sektör standardı: para teslimden önce satıcıya geçmez.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Step
            n="01"
            title="Siparişi ver"
            text="İlandan sipariş oluşturun veya terminalde limit emir verin. Karşı taraf eşleşir."
          />
          <Step
            n="02"
            title="Satıcı kabul eder"
            text="Satıcı siparişi kabul etmeden ödeme yapmanıza gerek yok; 48 saatte otomatik iptal."
          />
          <Step
            n="03"
            title="Ödeme & teslim"
            text="USDT ile ödemeyi bildirin, satıcı onaylasın ve ürünü oyun içinde teslim etsin."
          />
          <Step
            n="04"
            title="Onayla, bitsin"
            text="Teslimatı kontrol edip onaylayın. Sorun olursa uyuşmazlık açın; bakiye korunur."
          />
        </div>
      </section>

      {/* ---------- GB tahtası ---------- */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="panel-title">GB Piyasa</p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight">En iyi alış / satış</h2>
          </div>
          <Link href="/borsa" className="shrink-0 text-sm font-semibold text-brand hover:underline">
            Tüm tahta →
          </Link>
        </div>
        <div className="overflow-hidden rounded-2xl border border-edge bg-panel shadow-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-edge text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-medium">Sunucu</th>
                  <th className="px-4 py-3 text-right font-medium">Alış ₺/GB</th>
                  <th className="px-4 py-3 text-right font-medium">Satış ₺/GB</th>
                  <th className="px-4 py-3 text-right font-medium">Makas</th>
                  <th className="px-4 py-3 text-right font-medium">Teklif</th>
                </tr>
              </thead>
              <tbody>
                {board.slice(0, 6).map((b) => (
                  <tr key={b.serverId} className="border-b border-edge/60 transition last:border-0 hover:bg-white/[0.03]">
                    <td className="px-4 py-3">
                      <span
                        className="mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold"
                        style={{ backgroundColor: `${b.gameColor}26`, color: b.gameColor }}
                      >
                        {b.gameShort}
                      </span>
                      <span className="font-semibold">{b.serverName}</span>
                      <span className="ml-1.5 text-xs text-muted">{b.gameName}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-down">{fmtTRY(b.bestBuy)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-up">{fmtTRY(b.bestSell)}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-muted">
                      {b.bestSell >= b.bestBuy ? fmtTRY(b.bestSell - b.bestBuy) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-muted tabular-nums">
                      {b.quoteCount} satıcı · {fmtNum(b.totalStock, 0)} GB
                    </td>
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
        </div>
      </section>

      {/* ---------- Son ilanlar ---------- */}
      <section>
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <p className="panel-title">Pazar</p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight">Son ilanlar</h2>
          </div>
          <Link href="/pazar" className="shrink-0 text-sm font-semibold text-brand hover:underline">
            Tümünü gör →
          </Link>
        </div>
        {latest.length === 0 ? (
          <div className="card-gfx p-10 text-center text-muted">
            Henüz aktif ilan yok.{" "}
            <Link href="/ilan-ver" className="font-semibold text-brand hover:underline">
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

      {/* ---------- Satıcılar + CTA ---------- */}
      <section className="grid gap-4 lg:grid-cols-[1fr_400px]">
        <div className="card-gfx p-6">
          <p className="panel-title">Güven</p>
          <h2 className="mb-4 mt-1.5 text-xl font-black tracking-tight">Öne çıkan satıcılar</h2>
          {sellers.length === 0 ? (
            <p className="text-sm text-muted">Henüz tamamlanmış satış yok.</p>
          ) : (
            <ul className="divide-y divide-edge/60">
              {sellers.map((s, i) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 text-center font-mono text-sm font-bold text-brand">{i + 1}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/15 text-xs font-bold text-brand">
                    {s.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/satici/${s.id}`} className="block truncate font-semibold hover:text-brand">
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

        <div className="relative overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-br from-brand/15 via-panel to-panel p-6 shadow-glow">
          <p className="panel-title !text-brand">Hemen başla</p>
          <h2 className="mt-2 text-2xl font-black leading-tight tracking-tight">
            İlk emrini 1 dakikada ver.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Bakiyen otomatik kilitlenir; eşleşmede takas siparişi oluşur. Satış için önce alım
            yaparak bakiye edinebilirsin.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/borsa-terminali" className="btn-gold">
              Terminali Aç →
            </Link>
            <Link href="/kayit" className="btn-ghost">
              Ücretsiz Kayıt Ol
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-black/30 px-4 py-3.5 backdrop-blur-sm">
      <div className="font-mono text-xl font-bold tabular-nums text-white">{value}</div>
      <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
    </div>
  );
}

function Step({ n, title, text }: { n: string; title: string; text: string }) {
  return (
    <div className="card-gfx group relative overflow-hidden p-5 transition hover:border-brand/40">
      <span className="pointer-events-none absolute -right-2 -top-4 font-mono text-[64px] font-black text-white/[0.05] transition group-hover:text-brand/10">
        {n}
      </span>
      <div className="relative">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/15 font-mono text-sm font-bold text-brand">
          {n}
        </span>
        <h3 className="mt-3 font-bold">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{text}</p>
      </div>
    </div>
  );
}
