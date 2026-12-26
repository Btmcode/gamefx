import Link from "next/link";
import type { ListingRow } from "@/lib/db";
import { fmtTRY, fmtNum } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";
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
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-edge bg-panel shadow-panel transition duration-300 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-glow">
      {/* Üst görsel alanı */}
      <div className="relative flex h-[92px] items-center justify-center border-b border-edge/70 bg-gradient-to-b from-panel2 to-bg">
        <div
          className="absolute inset-0 opacity-25"
          style={{
            background: `radial-gradient(closest-side at 50% 60%, ${listing.gameColor}55, transparent)`,
          }}
        />
        <AssetIcon icon={listing.icon} size={46} color={listing.gameColor} />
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
