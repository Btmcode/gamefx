import Link from "next/link";
import type { ListingRow } from "@/lib/db";
import { fmtTRY, fmtNum } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/labels";
import ItemVisual from "@/components/ItemVisual";
import { getItemVisual } from "@/lib/itemVisuals";
import FavoriteButton from "@/components/FavoriteButton";

export function Stars({ rating, count }: { rating: number | null; count: number }) {
  if (!rating)
    return (
      <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-medium text-muted">
        Yeni satıcı
      </span>
    );
  return (
    <span className="text-xs font-semibold text-brand">
      ★ {rating.toFixed(1)}
      <span className="font-normal text-muted"> ({count})</span>
    </span>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function ListingCard({
  listing,
  isFavorite = false,
  loggedIn = false,
}: {
  listing: ListingRow;
  isFavorite?: boolean;
  loggedIn?: boolean;
}) {
  const inStock = listing.stock > 0;
  const visual = getItemVisual({
    gameSlug: listing.gameSlug,
    itemName: listing.itemName,
    category: listing.category,
  });
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-edge bg-panel shadow-panel transition duration-300 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-glow">
      {/* Üst görsel alanı */}
      <div
        className="relative flex h-[128px] items-center justify-center overflow-hidden border-b border-edge/70 bg-gradient-to-b from-panel2 to-bg"
        style={visual.rarityColor ? { borderBottom: `2px solid ${visual.rarityColor}` } : undefined}
      >
        <div
          className="absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(closest-side at 50% 62%, ${(visual.rarityColor ?? listing.gameColor)}66, transparent)`,
          }}
        />
        <ItemVisual
          visual={visual}
          icon={listing.icon}
          color={listing.gameColor}
          iconSize={54}
          imgClassName="relative max-h-[104px] w-auto max-w-[84%] object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.6)] transition duration-300 group-hover:scale-105"
        />
        {visual.bonus != null && (
          <span className="absolute bottom-2.5 left-3 rounded-md bg-brand px-1.5 py-0.5 font-mono text-[11px] font-black text-[#171207]">
            +{visual.bonus}
          </span>
        )}
        <span className="absolute left-3 top-3 rounded-full border border-white/10 bg-black/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-200 backdrop-blur-sm">
          {CATEGORY_LABELS[listing.category] ?? listing.category}
        </span>
        <span className="absolute right-3 top-3">
          <FavoriteButton listingId={listing.id} initialFavorite={isFavorite} loggedIn={loggedIn} />
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Link
          href={`/ilan/${listing.id}`}
          className="line-clamp-2 min-h-[42px] font-semibold leading-snug text-slate-100 transition group-hover:text-brand"
        >
          {listing.title}
        </Link>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
          <span
            className="rounded px-1.5 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: `${listing.gameColor}26`, color: listing.gameColor }}
          >
            {listing.gameShort}
          </span>
          <span className="truncate">{listing.serverName}</span>
          <span className="ml-auto shrink-0 tabular-nums">{fmtNum(listing.views, 0)} görüntüleme</span>
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-edge/60 pt-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand/15 text-[10px] font-bold text-brand">
            {initials(listing.sellerName)}
          </span>
          <Link href={`/satici/${listing.sellerId}`} className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-300 hover:text-brand">
            {listing.sellerName}
          </Link>
          {listing.sellerVerified && (
            <span
              className="shrink-0 rounded-full bg-brand2/20 px-1.5 py-0.5 text-[10px] font-bold text-brand2"
              title="Doğrulanmış satıcı"
            >
              ✓
            </span>
          )}
          <Stars rating={listing.sellerRating} count={listing.sellerRatingCount} />
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            <span className="font-mono text-[19px] font-bold tabular-nums text-brand">{fmtTRY(listing.price)}</span>
            <span className="ml-1 text-[11px] text-muted">/ {listing.unitLabel}</span>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
              inStock ? "bg-up/15 text-up" : "bg-down/15 text-down"
            }`}
          >
            {inStock ? `Stok: ${fmtNum(listing.stock, 0)}` : "Stok bitti"}
          </span>
        </div>
      </div>
    </article>
  );
}
