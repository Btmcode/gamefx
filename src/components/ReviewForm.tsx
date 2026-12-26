"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReviewForm({ orderId, sellerName }: { orderId: string; sellerName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${orderId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Puan kaydedilemedi.");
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
    <form onSubmit={submit} className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-1 font-bold">Satıcıyı Puanla</h3>
      <p className="mb-3 text-xs text-muted">{sellerName} ile alışverişiniz nasıl geçti?</p>
      <div className="mb-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setRating(s)}
            className={`text-2xl transition ${s <= rating ? "text-amber-300" : "text-slate-600 hover:text-amber-300"}`}
            title={`${s} yıldız`}
          >
            ★
          </button>
        ))}
        <span className="ml-2 self-center text-sm text-muted">{rating}/5</span>
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        placeholder="Deneyiminizi yazın (isteğe bağlı)"
        className="mb-3 w-full rounded-lg border border-edge bg-bg px-3 py-2 text-white placeholder:text-muted focus:border-brand focus:outline-none"
      />
      {error && <p className="mb-2 text-sm text-down">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-brand px-5 py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
      >
        {busy ? "Kaydediliyor..." : "Puanı Kaydet"}
      </button>
    </form>
  );
}
