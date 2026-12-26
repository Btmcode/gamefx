import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getListingById,
  listListings,
  getUserById,
  getSellerStats,
} from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtNum, fmtQty } from "@/lib/format";
import { CATEGORY_LABELS, LISTING_STATUS_LABELS } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";
import ListingCard, { Stars } from "@/components/ListingCard";
import BuyBox from "@/components/BuyBox";

export const dynamic = "force-dynamic";

function waLink(v: string): string {
  let d = v.replace(/\D/g, "");
  if (d.startsWith("0")) d = "90" + d.slice(1);
  return `https://wa.me/${d}`;
}

export default async function ListingPage({ params }: { params: { id: string } }) {
  const listing = await getListingById(params.id, true);
  if (!listing) notFound();

  const session = getSession();
  const isOwner = session?.uid === listing.sellerId;
  const seller = await getUserById(listing.sellerId);
  const stats = await getSellerStats(listing.sellerId);
  const similar = (await listListings({ gameSlug: listing.gameSlug, category: listing.category, sort: "popular" }))
    .filter((l) => l.id !== listing.id)
    .slice(0, 4);

  const discord = listing.contactDiscord ?? seller?.discord ?? null;
  const whatsapp = listing.contactWhatsapp ?? seller?.whatsapp ?? null;

  return (
    <div>
      <Link href="/pazar" className="text-sm text-muted hover:text-brand">
        ← Pazara dön
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="relative flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-2xl border border-edge bg-panel2"
              style={{
                background: `radial-gradient(closest-side at 50% 65%, ${listing.gameColor}40, transparent), #12161F`,
              }}
            >
              <AssetIcon icon={listing.icon} size={44} color={listing.gameColor} />
            </div>
            <div className="min-w-0">
              <span
                className="mb-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: `${listing.gameColor}26`, color: listing.gameColor }}
              >
                {listing.gameShort}
              </span>
              <h1 className="text-2xl font-black leading-tight tracking-tight">{listing.title}</h1>
              <p className="mt-0.5 text-sm text-muted">
                {listing.gameName} · {listing.serverName} · {CATEGORY_LABELS[listing.category] ?? listing.category}
              </p>
            </div>
            <div className="ml-auto text-right">
              <div className="font-mono text-[28px] font-bold tabular-nums text-brand">{fmtTRY(listing.price)}</div>
              <div className="text-sm text-muted">/ {listing.unitLabel}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Info label="Durum" value={LISTING_STATUS_LABELS[listing.status] ?? listing.status} />
            <Info label="Stok" value={`${fmtQty(listing.stock)} ${listing.unitLabel}`} />
            <Info label="Görüntülenme" value={fmtNum(listing.views, 0)} />
            <Info label="Yayınlanma" value={new Date(listing.createdAt).toLocaleDateString("tr-TR")} />
          </div>

          <div className="card-gfx p-5">
            <h3 className="mb-2 font-bold">Açıklama</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
              {listing.description || "Satıcı açıklama eklemedi. Detaylar için sipariş oluşturup mesajlaşabilirsiniz."}
            </p>
            <p className="mt-4 text-xs text-muted">
              Eşya/ürün adı: <span className="text-slate-200">{listing.itemName}</span>
            </p>
          </div>

          <div className="card-gfx p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold">Satıcı</h3>
                <Link href={`/satici/${listing.sellerId}`} className="text-lg font-semibold hover:text-brand">
                  {listing.sellerName}
                </Link>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-muted">
                  <Stars rating={stats.rating} count={stats.ratingCount} />
                  <span>· {stats.completed} tamamlanan satış</span>
                  <span>· {stats.activeListings} aktif ilan</span>
                  {seller && <span>· üye olma: {new Date(seller.createdAt).toLocaleDateString("tr-TR")}</span>}
                </div>
              </div>
              <div className="space-y-1.5 text-right text-sm">
                {discord && (
                  <div className="rounded-lg border border-edge bg-bg px-3 py-1.5">
                    <span className="text-muted">Discord: </span>
                    <span className="font-mono font-semibold">{discord}</span>
                  </div>
                )}
                {whatsapp && (
                  <a
                    href={waLink(whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-lg bg-up/15 px-3 py-1.5 font-semibold text-up transition hover:bg-up/25"
                  >
                    WhatsApp ile Yaz
                  </a>
                )}
                {!discord && !whatsapp && (
                  <span className="text-xs text-muted">Satıcının iletişim bilgisi yok; sipariş üzerinden mesajlaşın.</span>
                )}
              </div>
            </div>
          </div>

          {similar.length > 0 && (
            <div>
              <h3 className="mb-3 font-bold">Benzer İlanlar</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {similar.map((l) => (
                  <ListingCard key={l.id} listing={l} loggedIn={!!session} />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="self-start lg:sticky lg:top-28">
          <BuyBox
            listingId={listing.id}
            price={listing.price}
            stock={listing.stock}
            unitLabel={listing.unitLabel}
            isOwner={isOwner}
            loggedIn={!!session}
            sellerName={listing.sellerName}
          />
          <div className="card-gfx mt-4 p-4 text-xs leading-relaxed text-muted">
            Siparişiniz satıcı onayına gider. Satıcıyla uygulama içinden mesajlaşarak
            teslimat detayını netleştirin; oyun içi teslimde ekran görüntüsü alın.
          </div>
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="card-gfx p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-1 font-mono font-bold tabular-nums">{value}</div>
    </div>
  );
}
