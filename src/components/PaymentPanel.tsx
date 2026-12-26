"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderRow } from "@/lib/db";
import { fmtTRY, fmtUsdt } from "@/lib/format";
import { explorerTxUrl } from "@/lib/usdt";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* pano kullanılamıyor */
        }
      }}
      className="shrink-0 rounded-md border border-edge px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:border-brand/50 hover:text-white"
      title={label}
    >
      {copied ? "Kopyalandı ✓" : "Kopyala"}
    </button>
  );
}

export default function PaymentPanel({
  order,
  isBuyer,
  isSeller,
}: {
  order: OrderRow;
  isBuyer: boolean;
  isSeller: boolean;
}) {
  const router = useRouter();
  const [txHash, setTxHash] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const closed = order.status === "CANCELLED" || order.status === "COMPLETED";

  async function act(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "İşlem başarısız.");
      } else {
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-1 font-bold">USDT ile Ödeme</h3>
      <p className="mb-4 text-xs text-muted">
        Ödeme, alıcının cüzdanından satıcının adresine <span className="text-slate-300">doğrudan</span>{" "}
        yapılır. Aracı firma ve komisyon yoktur; GameFX paraya temas etmez.
      </p>

      {/* Tutar bloğu */}
      <div className="space-y-2 text-sm">
        <div className="flex items-center justify-between rounded-lg border border-edge bg-bg px-3 py-2">
          <span className="text-muted">Toplam</span>
          <span className="font-mono font-bold text-white">{fmtTRY(order.total)}</span>
        </div>
        {order.usdtAmount != null && (
          <div className="flex items-center justify-between rounded-lg border border-edge bg-bg px-3 py-2">
            <span className="text-muted">USDT karşılığı</span>
            <span className="font-mono font-black text-brand">{fmtUsdt(order.usdtAmount)} USDT</span>
          </div>
        )}
        {order.usdtRate != null && (
          <p className="text-[11px] text-muted">
            Kur: 1 USDT = {order.usdtRate.toLocaleString("tr-TR", { maximumFractionDigits: 4 })} ₺
            (sipariş anında alındı, tutar kilitlendi)
          </p>
        )}
        {order.usdtAmount == null && (
          <p className="text-[11px] text-muted">
            Canlı USDT/TRY kuru alınamadığı için USDT tutarı otomatik hesaplanmadı; satıcıyla
            mesajlaşarak tutarı netleştirin.
          </p>
        )}
      </div>

      {/* Satıcı cüzdan adresi */}
      {order.payAddress ? (
        <div className="mt-4">
          <p className="mb-1 text-xs font-medium text-muted">
            Satıcı USDT adresi ({order.payNetwork ?? "TRC20"})
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-edge bg-bg px-3 py-2 font-mono text-xs text-slate-200">
              {order.payAddress}
            </code>
            <CopyButton text={order.payAddress} label="Adresi kopyala" />
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Göndermeden önce adresin <span className="text-slate-300">{order.payNetwork ?? "TRC20"}</span> ağında
            olduğunu doğrulayın; yanlış ağa gönderilen USDT geri alınamaz.
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">
          Satıcı henüz USDT cüzdan adresi tanımlamamış. Ödemeyi satıcıyla mesajlaşarak
          netleştirin veya satıcıdan profiline adres eklemesini isteyin.
        </p>
      )}

      {/* Alıcı: tx hash bildir */}
      {isBuyer && !closed && order.payAddress && (
        <div className="mt-4 border-t border-edge pt-4">
          <p className="mb-1 text-xs font-medium text-muted">
            Ödemeyi yaptınız mı? Tx hash girin:
          </p>
          {order.txHash ? (
            <p className="text-sm text-up">
              Bildirim gönderildi — satıcının onayı bekleniyor.{" "}
              <span className="text-muted">(tx: {order.txHash.slice(0, 20)}…)</span>
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act({ action: "report_payment", txHash: txHash.trim() });
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                placeholder="Transaction hash (txid)"
                className="min-w-0 flex-1 rounded-lg border border-edge bg-bg px-3 py-2 font-mono text-xs text-white placeholder:text-muted focus:border-brand focus:outline-none"
                required
              />
              <button
                type="submit"
                disabled={busy}
                className="shrink-0 rounded-lg bg-brand px-3 py-2 text-sm font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
              >
                {busy ? "..." : "Bildir"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Satıcı: ödeme bildirimi + onay */}
      {isSeller && order.txHash && (
        <div className="mt-4 border-t border-edge pt-4">
          <p className="mb-1 text-xs font-medium text-muted">Alıcının ödeme bildirimi</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded-lg border border-edge bg-bg px-3 py-2 font-mono text-xs text-slate-200">
              {order.txHash}
            </code>
            <CopyButton text={order.txHash} label="Tx hash kopyala" />
          </div>
          <a
            href={explorerTxUrl(order.payNetwork ?? "TRC20", order.txHash)}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-xs text-brand hover:underline"
          >
            Explorer&apos;da doğrula ↗
          </a>
          {order.paymentConfirmed ? (
            <p className="mt-3 rounded-lg border border-up/40 bg-up/10 px-3 py-2 text-sm text-up">
              ✓ Ödemenin alındığını onayladınız
              {order.paymentConfirmedAt && mounted
                ? ` (${new Date(order.paymentConfirmedAt).toLocaleString("tr-TR")})`
                : ""}
            </p>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                act({ action: "confirm_payment" })
              }
              className="mt-3 w-full rounded-lg bg-up px-3 py-2 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? "..." : "Ödemeyi Aldım, Onaylıyorum"}
            </button>
          )}
          <p className="mt-1 text-[11px] text-muted">
            Onaylamadan önce tutarın cüzdanınıza ulaştığını explorer/cüzdan uygulamasından
            mutlaka kontrol edin.
          </p>
        </div>
      )}

      {isSeller && !order.txHash && !closed && (
        <p className="mt-4 border-t border-edge pt-4 text-sm text-muted">
          Alıcı ödemeyi yaptığında tx hash buraya düşecek; cüzdanınızda doğrulayıp onaylayın.
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
      )}
    </div>
  );
}
