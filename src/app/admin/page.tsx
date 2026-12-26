import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { listDisputedOrders, listEscrowPayoutsDue, listSuspiciousPairs } from "@/lib/db";
import { getSession, isAdminEmail } from "@/lib/auth";
import { fmtTRY, fmtUsdt } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/labels";
import AdminOrderActions from "@/components/AdminOrderActions";
import AdminVerifySeller from "@/components/AdminVerifySeller";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = getSession();
  if (!session) redirect("/giris?next=/admin");
  if (!isAdminEmail(session.email)) notFound();

  const [disputes, payouts, suspicious] = await Promise.all([
    listDisputedOrders(),
    listEscrowPayoutsDue(),
    listSuspiciousPairs(),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <p className="panel-title">Moderasyon</p>
        <h1 className="mt-1.5 text-3xl font-black tracking-tight">Yönetim Paneli</h1>
        <p className="mt-1 text-sm text-muted">
          Uyuşmazlık çözümü ve emanet ödemelerinin takibi.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-bold">
          Uyuşmazlıklar{" "}
          <span className="ml-1 rounded-full bg-down/15 px-2 py-0.5 text-xs font-bold text-down">
            {disputes.length}
          </span>
        </h2>
        {disputes.length === 0 ? (
          <div className="card-gfx p-6 text-sm text-muted">Açık uyuşmazlık yok.</div>
        ) : (
          <div className="space-y-3">
            {disputes.map((o) => (
              <div key={o.id} className="card-gfx p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/siparis/${o.id}`} className="font-semibold hover:text-brand">
                      {o.listingTitle}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      <span className="text-slate-300">{o.buyerName}</span> →{" "}
                      <span className="text-slate-300">{o.sellerName}</span> · {ORDER_STATUS_LABELS[o.status] ?? o.status}
                    </p>
                    <p className="mt-1 font-mono text-sm tabular-nums">
                      {fmtTRY(o.total)}
                      {o.usdtAmount != null && (
                        <span className="text-brand"> · {fmtUsdt(o.usdtAmount)} USDT</span>
                      )}
                      {o.escrowVerified && (
                        <span className="ml-2 rounded bg-up/15 px-1.5 py-0.5 text-[11px] font-bold text-up">
                          Emanet doğrulandı
                        </span>
                      )}
                    </p>
                  </div>
                  <AdminOrderActions orderId={o.id} mode="dispute" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">
          Emanet ödemesi bekleyenler{" "}
          <span className="ml-1 rounded-full bg-brand/15 px-2 py-0.5 text-xs font-bold text-brand">
            {payouts.length}
          </span>
        </h2>
        <p className="mb-3 text-sm text-muted">
          Zincir doğrulaması tamamlanmış ancak emanet fonu henüz gönderilmemiş siparişler.
          Gerçek ödemeyi platform cüzdanından gönderip tx hash ile işaretleyin.
        </p>
        {payouts.length === 0 ? (
          <div className="card-gfx p-6 text-sm text-muted">Bekleyen emanet ödemesi yok.</div>
        ) : (
          <div className="space-y-3">
            {payouts.map((o) => (
              <div key={o.id} className="card-gfx p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/siparis/${o.id}`} className="font-semibold hover:text-brand">
                      {o.listingTitle}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      <span className="text-slate-300">{o.buyerName}</span> →{" "}
                      <span className="text-slate-300">{o.sellerName}</span> · {ORDER_STATUS_LABELS[o.status] ?? o.status}
                    </p>
                    <p className="mt-1 font-mono text-sm tabular-nums">
                      {fmtTRY(o.total)}
                      {o.escrowAmountUsdt != null && (
                        <span className="text-brand"> · {fmtUsdt(o.escrowAmountUsdt)} USDT emanette</span>
                      )}
                      {o.sellerPayoutUsdt != null && (
                        <span className="text-up"> · satıcıya {fmtUsdt(o.sellerPayoutUsdt)} USDT</span>
                      )}
                    </p>
                    {o.payAddress && (
                      <p className="mt-1 break-all font-mono text-[11px] text-muted">
                        Satıcı cüzdanı ({o.payNetwork ?? "TRC20"}): {o.payAddress}
                      </p>
                    )}
                  </div>
                  <div className="w-full max-w-xs">
                    <AdminOrderActions orderId={o.id} mode="payout" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold">Satıcı doğrulama</h2>
        <p className="mb-3 text-sm text-muted">
          E-postayı girin; satıcı profilinde ve ilan kartlarında "✓ Doğrulanmış satıcı" rozeti görünür.
        </p>
        <div className="card-gfx p-4">
          <AdminVerifySeller />
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-lg font-bold">Şüpheli işlemler (wash-trade)</h2>
        <p className="mb-3 text-sm text-muted">
          Son 7 günde iki hesap arasında iki yönlü tekrarlı işlem örüntüleri. Otomatik ceza uygulanmaz;
          inceleme için işaretlenir.
        </p>
        {suspicious.length === 0 ? (
          <div className="card-gfx p-6 text-sm text-muted">Şüpheli örüntü bulunamadı.</div>
        ) : (
          <div className="space-y-3">
            {suspicious.map((p) => (
              <div key={`${p.userAId}-${p.userBId}`} className="card-gfx p-4 text-sm">
                <p className="font-semibold">
                  <Link href={`/satici/${p.userAId}`} className="hover:text-brand">{p.nameA}</Link>
                  {" ↔ "}
                  <Link href={`/satici/${p.userBId}`} className="hover:text-brand">{p.nameB}</Link>
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                  {p.total} işlem ({p.aToB} + {p.bToA}) · hacim {fmtTRY(p.volumeTry)} · son işlem{" "}
                  {new Date(p.lastAt).toLocaleString("tr-TR")}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
