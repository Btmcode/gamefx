"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminOrderActions({
  orderId,
  mode,
}: {
  orderId: string;
  mode: "dispute" | "payout";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState("");

  async function act(payload: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) setError(data?.error || "İşlem başarısız.");
      else router.refresh();
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "dispute") {
    return (
      <div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => act({ action: "refund_buyer" })}
            className="rounded-lg bg-down px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            Alıcı lehine: iade et
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => act({ action: "release_seller" })}
            className="rounded-lg bg-up px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            Satıcı lehine: serbest bırak
          </button>
        </div>
        {error && <p className="mt-2 text-xs text-down">{error}</p>}
      </div>
    );
  }

  return (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          act({ action: "mark_paid", txHash: txHash.trim() });
        }}
      >
        <input
          value={txHash}
          onChange={(e) => setTxHash(e.target.value)}
          placeholder="Ödeme tx hash"
          required
          className="min-w-0 flex-1 rounded-lg border border-edge bg-bg px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-muted focus:border-brand focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="btn-gold shrink-0 px-3 py-1.5 text-xs"
        >
          {busy ? "..." : "Ödendi işaretle"}
        </button>
      </form>
      {error && <p className="mt-2 text-xs text-down">{error}</p>}
    </div>
  );
}
