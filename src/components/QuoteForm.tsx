"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { GameRow, QuoteRow } from "@/lib/db";

export default function QuoteForm({
  games,
  myQuotes,
}: {
  games: GameRow[];
  myQuotes: QuoteRow[];
}) {
  const router = useRouter();
  const firstGame = games[0];
  const [gameId, setGameId] = useState(firstGame?.id ?? "");
  const [serverId, setServerId] = useState(firstGame?.servers[0]?.id ?? "");
  const [buyPrice, setBuyPrice] = useState("");
  const [sellPrice, setSellPrice] = useState("");
  const [stock, setStock] = useState("");
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const servers = useMemo(() => games.find((g) => g.id === gameId)?.servers ?? [], [games, gameId]);
  const own = myQuotes.find((q) => q.gameId === gameId && q.serverId === serverId);

  function applyOwn(gId: string, sId: string) {
    const q = myQuotes.find((x) => x.gameId === gId && x.serverId === sId);
    setBuyPrice(q ? String(q.buyPrice) : "");
    setSellPrice(q ? String(q.sellPrice) : "");
    setStock(q ? String(q.stock) : "");
    setNote(q?.note ?? "");
  }

  function onGameChange(id: string) {
    setGameId(id);
    const sv = games.find((g) => g.id === id)?.servers ?? [];
    const sId = sv[0]?.id ?? "";
    setServerId(sId);
    applyOwn(id, sId);
  }

  function onServerChange(id: string) {
    setServerId(id);
    applyOwn(gameId, id);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameId,
          serverId,
          buyPrice: Number(buyPrice.replace(",", ".")),
          sellPrice: Number(sellPrice.replace(",", ".")),
          stock: Number(stock.replace(",", ".")) || 0,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error || "Teklif kaydedilemedi." });
      } else {
        setMsg({ type: "ok", text: "Teklifiniz tahtada güncellendi." });
        router.refresh();
      }
    } catch {
      setMsg({ type: "err", text: "Ağ hatası oluştu." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Bu sunucudaki teklifiniz kaldırılsın mı?")) return;
    setBusy(true);
    try {
      await fetch(`/api/quotes?gameId=${encodeURIComponent(gameId)}&serverId=${encodeURIComponent(serverId)}`, {
        method: "DELETE",
      });
      setBuyPrice(""); setSellPrice(""); setStock(""); setNote("");
      setMsg({ type: "ok", text: "Teklifiniz kaldırıldı." });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-edge bg-bg px-3 py-2 text-white placeholder:text-muted focus:border-brand focus:outline-none";
  const labelCls = "mb-1 block text-xs font-medium text-muted";

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-edge bg-panel p-5">
      <h3 className="font-bold">GB Teklifim {own ? "(mevcut teklif var — güncellenir)" : ""}</h3>
      <div className="grid gap-3 md:grid-cols-4">
        <div>
          <label className={labelCls}>Oyun</label>
          <select value={gameId} onChange={(e) => onGameChange(e.target.value)} className={inputCls}>
            {games.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Sunucu</label>
          <select value={serverId} onChange={(e) => onServerChange(e.target.value)} className={inputCls}>
            {servers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Alış (₺/GB)</label>
          <input value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} required inputMode="decimal" placeholder="39.50" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Satış (₺/GB)</label>
          <input value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} required inputMode="decimal" placeholder="41.50" className={inputCls} />
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className={labelCls}>Stok (GB)</label>
          <input value={stock} onChange={(e) => setStock(e.target.value)} inputMode="decimal" placeholder="500" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Not</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="7/24 online, hızlı teslim" className={inputCls} />
        </div>
      </div>
      {msg && (
        <p className={`rounded-lg border px-3 py-2 text-sm ${msg.type === "ok" ? "border-up/40 bg-up/10 text-up" : "border-down/40 bg-down/10 text-down"}`}>
          {msg.text}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-brand px-5 py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
        >
          {busy ? "Kaydediliyor..." : "Teklifi Kaydet"}
        </button>
        {own && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="rounded-lg border border-down/50 px-4 py-2.5 font-semibold text-down transition hover:bg-down/10 disabled:opacity-50"
          >
            Teklifimi Kaldır
          </button>
        )}
      </div>
    </form>
  );
}
