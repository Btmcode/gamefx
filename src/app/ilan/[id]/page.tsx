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
import ItemVisual from "@/components/ItemVisual";
import { getItemVisual } from "@/lib/itemVisuals";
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

  const visual = getItemVisual({
    gameSlug: listing.gameSlug,
    itemName: listing.itemName,
    category: listing.category,
  });

  const discord = listing.contactDiscord ?? seller?.discord ?? null;
  const whatsapp = listing.contactWhatsapp ?? seller?.whatsapp ?? null;

  return (
    <div>
      <Link href="/pazar" className="text-sm text-muted hover:text-brand">
        ← Pazara dön
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="grid gap-5 md:grid-cols-[400px_1fr]">
            <div
              className="card-gfx relative flex aspect-[4/3] items-center justify-center overflow-hidden"
              style={visual.rarityColor ? { borderTop: `3px solid ${visual.rarityColor}` } : undefined}
            >
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  background: `radial-gradient(closest-side at 50% 62%, ${(visual.rarityColor ?? listing.gameColor)}59, transparent), linear-gradient(to bottom, #12161F, #07090D)`,
                }}
              />
              <ItemVisual
                visual={visual}
                icon={listing.icon}
                color={listing.gameColor}
                iconSize={120}
                imgClassName="relative max-h-[84%] w-auto max-w-[88%] object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.65)]"
              />
              {visual.bonus != null && (
                <span className="absolute left-3 top-3 rounded-lg bg-brand px-2 py-1 font-mono text-sm font-black text-[#171207] shadow-lg">
                  +{visual.bonus}
                </span>
              )}
              {visual.rarityLabel && (
                <span
                  className="absolute bottom-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm"
                  style={{ backgroundColor: `${visual.rarityColor}26`, color: visual.rarityColor }}
                >
                  {visual.rarityLabel}
                </span>
              )}
            </div>
            <div className="min-w-0 self-center">
              <span
                className="mb-2 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{ backgroundColor: `${listing.gameColor}26`, color: listing.gameColor }}
              >
                {listing.gameShort}
              </span>
              <h1 className="text-[28px] font-black leading-tight tracking-tight">{listing.title}</h1>
              <p className="mt-1 text-sm text-muted">
                {listing.gameName} · {listing.serverName} · {CATEGORY_LABELS[listing.category] ?? listing.category}
              </p>
              <div className="mt-5 flex items-end gap-2">
                <span className="font-mono text-[34px] font-bold leading-none tabular-nums text-brand">
                  {fmtTRY(listing.price)}
                </span>
                <span className="pb-1 text-sm text-muted">/ {listing.unitLabel}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Info label="Durum" value={LISTING_STATUS_LABELS[listing.status] ?? listing.status} />
            <Info label="Stok" value={`${fmtQty(listing.stock)} ${listing.unitLabel}`} />
            <Info label="Görüntülenme" value={fmtNum(listing.views, 0)} />
            <Info label="Yayınlanma" value={new Date(listing.createdAt).toLocaleDateString("tr-TR")} />
          </div>

          {visual.properties.length > 0 && (
            <div className="card-gfx p-5">
              <h3 className="font-bold">Item Özellikleri</h3>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3.5 sm:grid-cols-3">
                {visual.properties.map((p) => (
                  <div key={p.label}>
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{p.label}</dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-100">{p.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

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
