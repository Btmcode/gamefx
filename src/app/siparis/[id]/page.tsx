import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getOrderById,
  getListingById,
  listMessages,
  getReviewForOrder,
} from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtQty } from "@/lib/format";
import { ORDER_STATUS_LABELS, orderStatusCls } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";
import OrderActions from "@/components/OrderActions";
import ChatBox from "@/components/ChatBox";
import ReviewForm from "@/components/ReviewForm";
import PaymentPanel from "@/components/PaymentPanel";
import { escrowConfig } from "@/lib/escrow";
import { Stars } from "@/components/ListingCard";

export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) notFound();

  const order = await getOrderById(params.id);
  if (!order) notFound();
  const isBuyer = order.buyerId === session.uid;
  const isSeller = order.sellerId === session.uid;
  if (!isBuyer && !isSeller) notFound();

  const [listing, messages, review] = await Promise.all([
    getListingById(order.listingId),
    listMessages(order.id),
    getReviewForOrder(order.id),
  ]);

  return (
    <div>
      <Link href={`/siparisler?role=${isSeller ? "sell" : "buy"}`} className="text-sm text-muted hover:text-brand">
        ← Siparişlerime dön
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-black md:text-2xl">
          {order.listingId ? (
            <Link href={`/ilan/${order.listingId}`} className="hover:text-brand">
              {order.listingTitle}
            </Link>
          ) : (
            order.listingTitle
          )}
        </h1>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${orderStatusCls(order.status)}`}>
          {ORDER_STATUS_LABELS[order.status] ?? order.status}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">
        Sipariş no: <span className="font-mono">{order.id.slice(0, 8)}</span> ·{" "}
        {new Date(order.createdAt).toLocaleString("tr-TR")}
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <div className="rounded-xl border border-edge bg-panel p-5">
            <h3 className="mb-3 font-bold">Sipariş Özeti</h3>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <Row label="Alıcı">
                <Link href={`/satici/${order.buyerId}`} className="hover:text-brand">{order.buyerName}</Link>
              </Row>
              <Row label="Satıcı">
                <Link href={`/satici/${order.sellerId}`} className="hover:text-brand">{order.sellerName}</Link>
              </Row>
              <Row label="Miktar">{fmtQty(order.qty)}</Row>
              <Row label="Birim Fiyat">{fmtTRY(order.unitPrice)}</Row>
              <Row label="Toplam Tutar">
                <span className="font-mono font-black text-brand">{fmtTRY(order.total)}</span>
              </Row>
              <Row label="Durum">{ORDER_STATUS_LABELS[order.status] ?? order.status}</Row>
            </div>
            {order.buyerNote && (
              <p className="mt-4 rounded-lg border border-edge bg-bg px-3 py-2 text-sm">
                <span className="text-muted">Alıcı notu: </span>
                {order.buyerNote}
              </p>
            )}
          </div>

          <ChatBox
            orderId={order.id}
            currentUserId={session.uid}
            initialMessages={messages}
            readOnly={order.status === "CANCELLED"}
          />
        </div>

        <div className="space-y-4 self-start lg:sticky lg:top-28">
          <PaymentPanel order={order} isBuyer={isBuyer} isSeller={isSeller} escrow={escrowConfig()} />

          <div className="rounded-xl border border-edge bg-panel p-5">
            <h3 className="mb-2 font-bold">İşlemler</h3>
            {order.status === "PENDING" && isSeller && (
              <p className="mb-3 text-sm text-muted">Bu siparişi onaylayarak teslim sürecini başlatın.</p>
            )}
            {order.status === "ACCEPTED" && isSeller && (
              <p className="mb-3 text-sm text-muted">Teslimatı yaptığınızda tamamla işaretleyin; stok otomatik düşer.</p>
            )}
            {order.status === "PENDING" && isBuyer && (
              <p className="mb-3 text-sm text-muted">Satıcının onayı bekleniyor. Mesajlaşma alanından yazabilirsiniz.</p>
            )}
            {order.status === "COMPLETED" && (
              <p className="mb-3 text-sm text-up">Alışveriş tamamlandı. Teşekkürler!</p>
            )}
            {order.status === "CANCELLED" && (
              <p className="mb-3 text-sm text-down">Bu sipariş iptal edildi.</p>
            )}
            <OrderActions orderId={order.id} status={order.status} isSeller={isSeller} isBuyer={isBuyer} />
          </div>

          {listing && (
            <Link
              href={`/ilan/${listing.id}`}
              className="flex items-center gap-3 rounded-xl border border-edge bg-panel p-4 transition hover:border-brand/40"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-edge bg-bg">
                <AssetIcon icon={listing.icon} size={26} color={listing.gameColor} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{listing.title}</span>
                <span className="block text-xs text-muted">
                  {listing.gameShort} · {listing.serverName} · stok {fmtQty(listing.stock)} {listing.unitLabel}
                </span>
              </span>
              <span className="font-mono font-bold text-brand">{fmtTRY(listing.price)}</span>
            </Link>
          )}

          {isBuyer && order.status === "COMPLETED" && !review && (
            <ReviewForm orderId={order.id} sellerName={order.sellerName} />
          )}
          {review && (
            <div className="rounded-xl border border-edge bg-panel p-5">
              <h3 className="mb-2 font-bold">Değerlendirmeniz</h3>
              <Stars rating={review.rating} count={1} />
              {review.comment && <p className="mt-2 text-sm text-slate-300">{review.comment}</p>}
              <p className="mt-2 text-xs text-muted">{new Date(review.createdAt).toLocaleString("tr-TR")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-edge bg-bg px-3 py-2">
      <span className="text-muted">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}
