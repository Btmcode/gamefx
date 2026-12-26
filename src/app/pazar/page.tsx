import Link from "next/link";
import { listGamesWithServers, listListings, getFavoriteIds } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/labels";
import ListingCard from "@/components/ListingCard";

export const dynamic = "force-dynamic";

export default async function PazarPage({
  searchParams,
}: {
  searchParams: { game?: string; server?: string; category?: string; q?: string; sort?: string };
}) {
  const game = searchParams.game || "";
  const server = searchParams.server || "";
  const category = searchParams.category || "";
  const q = searchParams.q || "";
  const sort = searchParams.sort || "newest";

  const session = getSession();
  const [games, listings] = await Promise.all([
    listGamesWithServers(),
    listListings({
      gameSlug: game || undefined,
      serverName: server || undefined,
      category: category || undefined,
      q: q || undefined,
      sort,
    }),
  ]);
  const favIds = session ? await getFavoriteIds(session.uid) : new Set<string>();

  const serversForGame = game
    ? games.find((g) => g.slug === game)?.servers ?? []
    : games.flatMap((g) => g.servers);

  const inputCls =
    "rounded-xl border border-edge bg-bg px-3 py-2.5 text-sm text-white placeholder:text-muted focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

  return (
    <div>
      <div className="mb-5">
        <p className="panel-title">Pazar Yeri</p>
        <h1 className="mt-1.5 text-3xl font-black tracking-tight">Pazar</h1>
        <p className="mt-1 text-sm text-muted">
          <span className="font-semibold text-slate-200">{listings.length} aktif ilan</span> · oyuncular arası
          item, GB, oyun parası ve hesaplar
        </p>
      </div>

      <form method="get" action="/pazar" className="card-gfx mb-6 flex flex-wrap items-end gap-2 p-4">
        <input name="q" defaultValue={q} placeholder="Eşya veya ilan ara..." className={inputCls + " min-w-[200px] flex-1"} />
        <select name="game" defaultValue={game} className={inputCls}>
          <option value="">Tüm Oyunlar</option>
          {games.map((g) => (
            <option key={g.id} value={g.slug}>{g.name}</option>
          ))}
        </select>
        <select name="server" defaultValue={server} className={inputCls}>
          <option value="">Tüm Sunucular</option>
          {serversForGame.map((s) => (
            <option key={s.id} value={s.name}>{s.name}</option>
          ))}
        </select>
        <select name="category" defaultValue={category} className={inputCls}>
          <option value="">Tüm Kategoriler</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <select name="sort" defaultValue={sort} className={inputCls}>
          <option value="newest">En Yeni</option>
          <option value="popular">En Çok Görüntülenen</option>
          <option value="price-asc">Fiyat ↑</option>
          <option value="price-desc">Fiyat ↓</option>
        </select>
        <button type="submit" className="btn-gold">
          Filtrele
        </button>
        {(game || server || category || q) && (
          <Link href="/pazar" className="btn-ghost">
            Temizle
          </Link>
        )}
      </form>

      {listings.length === 0 ? (
        <div className="card-gfx p-12 text-center text-muted">
          Kriterlere uygun ilan bulunamadı.{" "}
          <Link href="/ilan-ver" className="text-brand hover:underline">
            İlk ilanı sen ver →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {listings.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              loggedIn={!!session}
              isFavorite={favIds.has(l.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
