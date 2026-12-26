import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getUserById,
  getSellerStats,
  listListings,
  listReviewsForSeller,
  getSellerReputation,
} from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtNum } from "@/lib/format";
import ListingCard, { Stars } from "@/components/ListingCard";

export const dynamic = "force-dynamic";

function waLink(v: string): string {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "90" + d.slice(1);
  return `https://wa.me/${d}`;
}

export default async function SellerPage({ params }: { params: { id: string } }) {
  const user = await getUserById(params.id);
  if (!user) notFound();

  const session = getSession();
  const [stats, listings, reviews, rep] = await Promise.all([
    getSellerStats(user.id),
    listListings({ sellerId: user.id, sort: "newest" }),
    listReviewsForSeller(user.id, 10),
    getSellerReputation(user.id),
  ]);

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-edge bg-panel p-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-2xl font-black text-bg">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black">
              {user.name}
              {user.isVerified && (
                <span className="rounded-full bg-brand2/20 px-2 py-0.5 text-[11px] font-bold text-brand2">
                  ✓ Doğrulanmış satıcı
                </span>
              )}
            </h1>
            <p className="text-sm text-muted">
              {user.city ? `${user.city} · ` : ""}
              üye olma: {new Date(user.createdAt).toLocaleDateString("tr-TR")}
            </p>
            <div className="mt-1">
              <Stars rating={stats.rating} count={stats.ratingCount} />
            </div>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            {user.discord && (
              <span className="rounded-lg border border-edge bg-bg px-3 py-2 text-sm">
                <span className="text-muted">Discord: </span>
                <span className="font-mono font-semibold">{user.discord}</span>
              </span>
            )}
            {user.whatsapp && (
              <a
                href={waLink(user.whatsapp)}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-up/15 px-3 py-2 text-sm font-semibold text-up transition hover:bg-up/25"
              >
                WhatsApp
              </a>
            )}
          </div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="rounded-lg border border-edge bg-bg px-4 py-3 text-center">
            <div className="text-xl font-black">{stats.completed}</div>
            <div className="text-xs text-muted">Tamamlanan Satış</div>
          </div>
          <div className="rounded-lg border border-edge bg-bg px-4 py-3 text-center">
            <div className="text-xl font-black">{stats.activeListings}</div>
            <div className="text-xs text-muted">Aktif İlan</div>
          </div>
          <div className="rounded-lg border border-edge bg-bg px-4 py-3 text-center">
            <div className="text-xl font-black">{fmtNum(stats.ratingCount, 0)}</div>
            <div className="text-xs text-muted">Değerlendirme</div>
          </div>
        </div>
        <div className="mt-4 rounded-xl border border-edge bg-bg px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">İtibar puanı</span>
            <span className="rounded-full bg-brand/15 px-2.5 py-1 text-xs font-bold text-brand">
              {rep.tier} · {rep.score}/100
            </span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B9821E] to-brand"
              style={{ width: `${rep.score}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Puan; değerlendirme ortalaması, tamamlanan satış sayısı, doğrulama durumu ve
            uyuşmazlık geçmişine göre hesaplanır.
            {rep.cancelledAfterPaid > 0 &&
              ` Bu satıcının ödemesi alınmış ${rep.cancelledAfterPaid} siparişi uyuşmazlık sonrası iptal edildi.`}
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">İlanları ({listings.length})</h2>
        {listings.length === 0 ? (
          <p className="rounded-xl border border-edge bg-panel p-6 text-sm text-muted">Bu satıcının aktif ilanı yok.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l} loggedIn={!!session} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">Alıcı Yorumları</h2>
        {reviews.length === 0 ? (
          <p className="rounded-xl border border-edge bg-panel p-6 text-sm text-muted">
            Henüz yorum yok. İlk alışverişi siz yapın!
          </p>
        ) : (
          <div className="space-y-3">
            {reviews.map((r, i) => (
              <div key={i} className="rounded-xl border border-edge bg-panel p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars rating={r.rating} count={0} />
                  <span className="font-medium">{r.buyerName}</span>
                  <span className="text-xs text-muted">
                    · {r.listingTitle} · {new Date(r.createdAt).toLocaleDateString("tr-TR")}
                  </span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-slate-300">{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <Link href="/pazar" className="inline-block text-sm text-brand hover:underline">
        ← Pazara dön
      </Link>
    </div>
  );
}
