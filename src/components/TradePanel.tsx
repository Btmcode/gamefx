"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { fmtTRY, fmtQty } from "@/lib/format";

export default function TradePanel({
  symbol,
  price,
  holdingQty,
  user,
}: {
  symbol: string;
  price: number;
  holdingQty: number;
  user: { name: string } | null;
}) {
  const router = useRouter();
  const [qty, setQty] = useState("1");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const qtyNum = parseFloat(qty.replace(",", "."));
  const total = isFinite(qtyNum) ? qtyNum * price : 0;

  async function trade(side: "BUY" | "SELL") {
    if (!user) {
      router.push("/giris");
      return;
    }
    if (!isFinite(qtyNum) || qtyNum <= 0) {
      setMsg({ type: "err", text: "Geçerli bir miktar girin." });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/trade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, side, qty: qtyNum }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "İşlem başarısız." });
      } else {
        setMsg({
          type: "ok",
          text: `${side === "BUY" ? "Satın alındı" : "Satıldı"}: ${fmtQty(qtyNum)} adet · ${fmtTRY(total)}`,
        });
        router.refresh();
      }
    } catch {
      setMsg({ type: "err", text: "Ağ hatası oluştu." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-3 font-bold">Al / Sat</h3>
      {!user && (
        <p className="mb-3 rounded-lg border border-edge bg-bg px-3 py-2 text-xs text-muted">
          İşlem yapmak için{" "}
          <a href="/giris" className="text-brand underline">
            giriş yapın
          </a>
          .
        </p>
      )}
      <label className="mb-1 block text-xs font-medium text-muted">Miktar (adet)</label>
      <input
        type="text"
        inputMode="decimal"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        className="mb-3 w-full rounded-lg border border-edge bg-bg px-3 py-2 font-mono text-white focus:border-brand focus:outline-none"
        placeholder="1"
      />
      <div className="mb-4 flex justify-between text-sm">
        <span className="text-muted">Tahmini tutar</span>
        <span className="font-mono font-semibold">{fmtTRY(total)}</span>
      </div>
      {user && (
        <div className="mb-4 flex justify-between text-sm">
          <span className="text-muted">Portföyünüzdeki miktar</span>
          <span className="font-mono">{fmtQty(holdingQty)}</span>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => trade("BUY")}
          disabled={busy}
          className="rounded-lg bg-up py-2.5 font-bold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          AL
        </button>
        <button
          onClick={() => trade("SELL")}
          disabled={busy}
          className="rounded-lg bg-down py-2.5 font-bold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          SAT
        </button>
      </div>
      {msg && (
        <p
          className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
            msg.type === "ok"
              ? "border-up/40 bg-up/10 text-up"
              : "border-down/40 bg-down/10 text-down"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}
