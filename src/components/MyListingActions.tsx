"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MyListingActions({
  listingId,
  status,
}: {
  listingId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function patch(nextStatus: string) {
    setBusy(true);
    try {
      await fetch(`/api/listings/${listingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("İlan kalıcı olarak silinsin mi?")) return;
    setBusy(true);
    try {
      await fetch(`/api/listings/${listingId}`, { method: "DELETE" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const btn = "rounded-md border border-edge px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:bg-bg disabled:opacity-50 whitespace-nowrap";

  return (
    <div className="flex flex-wrap gap-1.5">
      {status !== "ACTIVE" && (
        <button onClick={() => patch("ACTIVE")} disabled={busy} className={btn}>Aktif Yap</button>
      )}
      {status !== "PASSIVE" && (
        <button onClick={() => patch("PASSIVE")} disabled={busy} className={btn}>Pasife Al</button>
      )}
      {status !== "SOLD" && (
        <button onClick={() => patch("SOLD")} disabled={busy} className={btn}>Satıldı İşaretle</button>
      )}
      <button onClick={remove} disabled={busy} className={`${btn} border-down/50 text-down hover:bg-down/10`}>
        Sil
      </button>
    </div>
  );
}
