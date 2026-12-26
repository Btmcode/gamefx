import Link from "next/link";
import { redirect } from "next/navigation";
import { listOrders } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtQty } from "@/lib/format";
import { ORDER_STATUS_LABELS, orderStatusCls } from "@/lib/labels";
import AssetIcon from "@/components/AssetIcon";

export const dynamic = "force-dynamic";

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { role?: string };
}) {
  const session = getSession();
  if (!session) redirect("/giris?next=/siparisler");

  const role = searchParams.role === "sell" ? "SELL" : "BUY";
  const orders = await listOrders(session.uid, role);

  const tabCls = (active: boolean) =>
    `rounded-lg px-4 py-2 text-sm font-semibold transition ${
      active ? "bg-brand text-bg" : "border border-edge text-slate-300 hover:bg-panel"
    }`;

  return (
    <div>
      <h1 className="mb-1 text-2xl font-black">Siparişlerim</h1>
      <p className="mb-5 text-sm text-muted">
        {role === "BUY" ? "Verdiğiniz siparişler" : "Size gelen satış siparişleri"} · {orders.length} sipariş
      </p>

      <div className="mb-5 flex gap-2">
        <Link href="/siparisler?role=buy" className={tabCls(role === "BUY")}>Alışlarım</Link>
        <Link href="/siparisler?role=sell" className={tabCls(role === "SELL")}>Satışlarım</Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-xl border border-edge bg-panel p-10 text-center text-muted">
          {role === "BUY" ? (
            <>
              Henüz siparişiniz yok.{" "}
              <Link href="/pazar" className="text-brand hover:underline">Pazara göz atın →</Link>
            </>
          ) : (
            <>
              Henüz satış siparişi almadınız.{" "}
              <Link href="/ilan-ver" className="text-brand hover:underline">İlan verin →</Link>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/siparis/${o.id}`}
              className="flex flex-col gap-3 rounded-xl border border-edge bg-panel p-4 transition hover:border-brand/40 md:flex-row md:items-center"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-edge bg-bg">
                  <AssetIcon icon={o.listingIcon} size={26} color="#22d3a7" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate font-semibold">{o.listingTitle}</span>
                  <span className="block text-xs text-muted">
                    {role === "BUY" ? "Satıcı" : "Alıcı"}:{" "}
                    <span className="text-slate-200">{role === "BUY" ? o.sellerName : o.buyerName}</span> ·{" "}
                    {new Date(o.createdAt).toLocaleString("tr-TR")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="font-mono font-bold">{fmtTRY(o.total)}</div>
                  <div className="font-mono text-[11px] text-muted">
                    {fmtQty(o.qty)} × {fmtTRY(o.unitPrice)}
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${orderStatusCls(o.status)}`}>
                  {ORDER_STATUS_LABELS[o.status] ?? o.status}
                </span>
                <span className="text-brand">Detay →</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
