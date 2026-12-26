import Link from "next/link";
import type { ListingRow } from "@/lib/db";
import { fmtTRY, fmtNum } from "@/lib/format";
import { CATEGORY_LABELS } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";
import FavoriteButton from "@/components/FavoriteButton";

export function Stars({ rating, count }: { rating: number | null; count: number }) {
  if (!rating) return <span className="text-xs text-muted">Yeni satıcı</span>;
  return (
    <span className="text-xs text-amber-300">
      ★ {rating.toFixed(1)}
      <span className="text-muted"> ({count})</span>
    </span>
  );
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
  return (
    <div className="flex flex-col rounded-xl border border-edge bg-panel p-4 transition hover:border-brand/40">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-edge bg-bg">
            <AssetIcon icon={listing.icon} size={26} color={listing.gameColor} />
          </span>
          <span className="rounded border border-edge px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
            {CATEGORY_LABELS[listing.category] ?? listing.category}
          </span>
        </div>
        <FavoriteButton listingId={listing.id} initialFavorite={isFavorite} loggedIn={loggedIn} />
      </div>

      <Link href={`/ilan/${listing.id}`} className="font-semibold leading-snug hover:text-brand">
        {listing.title}
      </Link>
      <p className="mt-1 text-xs text-muted">
        <span style={{ color: listing.gameColor }} className="font-semibold">
          {listing.gameShort}
        </span>{" "}
        · {listing.serverName} · 👁 {fmtNum(listing.views, 0)}
      </p>

      <div className="mt-2 flex items-center gap-2 text-xs">
        <Link href={`/satici/${listing.sellerId}`} className="font-medium text-slate-300 hover:text-brand">
          {listing.sellerName}
        </Link>
        <Stars rating={listing.sellerRating} count={listing.sellerRatingCount} />
        {listing.sellerCompleted > 0 && (
          <span className="text-muted">· {listing.sellerCompleted} satış</span>
        )}
      </div>

      <div className="mt-auto flex items-end justify-between pt-4">
        <div>
          <div className="font-mono text-lg font-black text-brand">{fmtTRY(listing.price)}</div>
          <div className="text-[11px] text-muted">/ {listing.unitLabel}</div>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            listing.stock > 0 ? "bg-up/10 text-up" : "bg-down/10 text-down"
          }`}
        >
          {listing.stock > 0 ? `Stok: ${fmtNum(listing.stock, 0)} ${listing.unitLabel}` : "Stok bitti"}
        </span>
      </div>
    </div>
  );
}
