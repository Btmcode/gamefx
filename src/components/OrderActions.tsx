"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function OrderActions({
  orderId,
  status,
  isSeller,
  isBuyer,
}: {
  orderId: string;
  status: string;
  isSeller: boolean;
  isBuyer: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(next: string, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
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

  const btnBase = "rounded-lg px-4 py-2 text-sm font-bold transition disabled:opacity-50";
  const canCancel =
    (isSeller && (status === "PENDING" || status === "ACCEPTED")) ||
    (isBuyer && (status === "PENDING" || status === "ACCEPTED"));

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {isSeller && status === "PENDING" && (
          <button onClick={() => act("ACCEPTED")} disabled={busy} className={`${btnBase} bg-up text-white hover:brightness-110`}>
            Siparişi Kabul Et
          </button>
        )}
        {isSeller && status === "DELIVERING" && (
          <button
            onClick={() => act("COMPLETED", "Teslimatı tamamladığınızı bildiriyor musunuz? Alıcı onayı beklenecek.")}
            disabled={busy}
            className={`${btnBase} bg-up text-white hover:brightness-110`}
          >
            Teslim Edildi İşaretle
          </button>
        )}
        {isBuyer && status === "DELIVERED" && (
          <button
            onClick={() => act("COMPLETED", "Teslimatı aldığınızı onaylıyor musunuz?")}
            disabled={busy}
            className={`${btnBase} bg-up text-white hover:brightness-110`}
          >
            Teslimatı Onayla
          </button>
        )}
        {canCancel && (
          <button
            onClick={() => act("CANCELLED", "Sipariş iptal edilsin mi?")}
            disabled={busy}
            className={`${btnBase} border border-down/50 text-down hover:bg-down/10`}
          >
            Siparişi İptal Et
          </button>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-down">{error}</p>}
    </div>
  );
}
