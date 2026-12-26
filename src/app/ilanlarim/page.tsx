import Link from "next/link";
import { redirect } from "next/navigation";
import { listListings } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtNum, fmtQty } from "@/lib/format";
import { CATEGORY_LABELS, LISTING_STATUS_LABELS } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";
import MyListingActions from "@/components/MyListingActions";

export const dynamic = "force-dynamic";

export default async function MyListingsPage() {
  const session = getSession();
  if (!session) redirect("/giris?next=/ilanlarim");

  const byStatus = await Promise.all(
    ["ACTIVE", "SOLD", "PASSIVE"].map((s) =>
      listListings({ sellerId: session.uid, status: s, sort: "newest" })
    )
  );
  const listings = byStatus.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">İlanlarım</h1>
          <p className="text-sm text-muted">{listings.length} ilan</p>
        </div>
        <Link
          href="/ilan-ver"
          className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-bg transition hover:brightness-110"
        >
          + Yeni İlan
        </Link>
      </div>

      {listings.length === 0 ? (
        <div className="rounded-xl border border-edge bg-panel p-10 text-center text-muted">
          Henüz ilanınız yok.{" "}
          <Link href="/ilan-ver" className="text-brand hover:underline">
            İlk ilanınızı verin →
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {listings.map((l) => (
            <div
              key={l.id}
              className="flex flex-col gap-3 rounded-xl border border-edge bg-panel p-4 md:flex-row md:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-edge bg-bg">
                  <AssetIcon icon={l.icon} size={26} color={l.gameColor} />
                </span>
                <div className="min-w-0">
                  <Link href={`/ilan/${l.id}`} className="block truncate font-semibold hover:text-brand">
                    {l.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {l.gameShort} · {l.serverName} · {CATEGORY_LABELS[l.category] ?? l.category} · 👁 {fmtNum(l.views, 0)} ·{" "}
                    {new Date(l.createdAt).toLocaleDateString("tr-TR")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-mono font-bold text-brand">{fmtTRY(l.price)}</div>
                  <div className="text-[11px] text-muted">stok {fmtQty(l.stock)} {l.unitLabel}</div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    l.status === "ACTIVE" ? "bg-up/15 text-up" : l.status === "SOLD" ? "bg-down/15 text-down" : "bg-slate-500/20 text-slate-300"
                  }`}
                >
                  {LISTING_STATUS_LABELS[l.status] ?? l.status}
                </span>
              </div>
              <MyListingActions listingId={l.id} status={l.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
