"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { fmtTRY, fmtQty } from "@/lib/format";

export default function BuyBox({
  listingId,
  price,
  stock,
  unitLabel,
  isOwner,
  loggedIn,
  sellerName,
}: {
  listingId: string;
  price: number;
  stock: number;
  unitLabel: string;
  isOwner: boolean;
  loggedIn: boolean;
  sellerName: string;
}) {
  const router = useRouter();
  const [qty, setQty] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qtyNum = parseFloat(qty.replace(",", "."));
  const total = isFinite(qtyNum) && qtyNum > 0 ? qtyNum * price : 0;

  if (isOwner) {
    return (
      <div className="rounded-xl border border-edge bg-panel p-5">
        <h3 className="mb-2 font-bold">Bu sizin ilanınız</h3>
        <p className="text-sm text-muted">
          İlanı düzenlemek veya durumunu değiştirmek için ilanlarım sayfasını kullanın.
        </p>
        <Link
          href="/ilanlarim"
          className="mt-3 inline-block rounded-lg border border-edge px-4 py-2 text-sm font-semibold hover:bg-bg"
        >
          İlanlarımı Yönet →
        </Link>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isFinite(qtyNum) || qtyNum <= 0) {
      setError("Geçerli bir miktar girin.");
      return;
    }
    if (qtyNum > stock) {
      setError(`Stok yetersiz. Maksimum ${fmtQty(stock)} ${unitLabel}.`);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, qty: qtyNum, note: note.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sipariş oluşturulamadı.");
      } else {
        router.push(`/siparis/${data.id}`);
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-edge bg-bg px-3 py-2 font-mono text-white focus:border-brand focus:outline-none";

  return (
    <div className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-1 font-bold">Satın Al</h3>
      <p className="mb-4 text-xs text-muted">
        Satıcı: <span className="font-semibold text-slate-200">{sellerName}</span> · ödeme USDT ile,
        doğrudan satıcının cüzdanına (3. parti firma yok). Sipariş satıcının onayına gider.
      </p>
      {!loggedIn ? (
        <Link
          href={`/giris?next=/ilan/${listingId}`}
          className="block rounded-lg bg-brand py-2.5 text-center font-bold text-bg transition hover:brightness-110"
        >
          Sipariş için Giriş Yap
        </Link>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Miktar ({unitLabel}) — stok: {fmtQty(stock)}
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Satıcıya not (isteğe bağlı)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Örn: karakter adı..."
              className={inputCls}
            />
          </div>
          <div className="flex justify-between border-t border-edge pt-3 text-sm">
            <span className="text-muted">Toplam tutar</span>
            <span className="font-mono font-black text-brand">{fmtTRY(total)}</span>
          </div>
          {error && (
            <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy || stock <= 0}
            className="w-full rounded-lg bg-brand py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
          >
            {stock <= 0 ? "Stok Bitti" : busy ? "Sipariş oluşturuluyor..." : "Siparişi Oluştur"}
          </button>
        </form>
      )}
    </div>
  );
}
