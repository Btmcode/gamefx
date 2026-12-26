"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import AssetIcon from "@/components/AssetIcon";
import { fmtTRY, fmtPct, fmtNum } from "@/lib/format";

type Row = {
  id: string;
  symbol: string;
  name: string;
  kind: string;
  icon: string;
  price: number;
  prevPrice: number;
  basePrice: number;
  change: number;
  tickChange: number;
  volume: number;
  game: { slug: string; name: string; short: string; color: string };
  server: string;
};

const KINDS = ["", "GB", "WEAPON", "SHIELD", "ACCESSORY", "PET"];

export default function MarketPage() {
  const params = useSearchParams();
  const [game, setGame] = useState(params.get("game") || "");
  const [kind, setKind] = useState(params.get("kind") || "");
  const [server, setServer] = useState(params.get("server") || "");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("price-desc");
  const [rows, setRows] = useState<Row[]>([]);
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (game) qs.set("game", game);
    if (server) qs.set("server", server);
    if (kind) qs.set("kind", kind);
    const res = await fetch(`/api/assets?${qs.toString()}`, { cache: "no-store" });
    const data: Row[] = await res.json();

    setRows((prev) => {
      const nextFlash: Record<string, "up" | "down"> = {};
      for (const r of data) {
        const old = prev.find((p) => p.id === r.id);
        if (old && old.price !== r.price) nextFlash[r.id] = r.price > old.price ? "up" : "down";
      }
      if (Object.keys(nextFlash).length) {
        setFlash(nextFlash);
        setTimeout(() => setFlash({}), 900);
      }
      return data;
    });
    setLoading(false);
  }, [game, server, kind]);

  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const filtered = useMemo(() => {
    let out = rows;
    if (q.trim()) {
      const s = q.toLowerCase();
      out = out.filter(
        (r) =>
          r.name.toLowerCase().includes(s) ||
          r.symbol.toLowerCase().includes(s) ||
          r.server.toLowerCase().includes(s)
      );
    }
    const sorted = [...out];
    switch (sort) {
      case "price-asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "change-desc":
        sorted.sort((a, b) => b.change - a.change);
        break;
      case "change-asc":
        sorted.sort((a, b) => a.change - b.change);
        break;
      case "volume-desc":
        sorted.sort((a, b) => b.volume - a.volume);
        break;
      default:
        sorted.sort((a, b) => b.price - a.price);
    }
    return sorted;
  }, [rows, q, sort]);

  const servers = useMemo(
    () => [...new Set(rows.map((r) => r.server))].sort(),
    [rows]
  );

  const inputCls =
    "rounded-lg border border-edge bg-panel px-3 py-2 text-sm text-white placeholder:text-muted focus:border-brand focus:outline-none";

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Piyasa</h1>
          <p className="text-sm text-muted">
            {filtered.length} varlık · fiyatlar 3 saniyede bir güncellenir
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Eşya, sembol veya sunucu ara..."
            className={inputCls + " w-56"}
          />
          <select value={game} onChange={(e) => { setGame(e.target.value); setServer(""); }} className={inputCls}>
            <option value="">Tüm Oyunlar</option>
            <option value="knight-online">Knight Online</option>
            <option value="rise-online">Rise Online</option>
          </select>
          <select value={server} onChange={(e) => setServer(e.target.value)} className={inputCls}>
            <option value="">Tüm Sunucular</option>
            {servers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
            {KINDS.map((k) => (
              <option key={k || "all"} value={k}>
                {k || "Tüm Türler"}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={inputCls}>
            <option value="price-desc">Fiyat ↓</option>
            <option value="price-asc">Fiyat ↑</option>
            <option value="change-desc">Değişim ↓</option>
            <option value="change-asc">Değişim ↑</option>
            <option value="volume-desc">Hacim ↓</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-edge">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Varlık</th>
              <th className="px-4 py-3">Oyun / Sunucu</th>
              <th className="px-4 py-3">Tür</th>
              <th className="px-4 py-3 text-right">Fiyat</th>
              <th className="px-4 py-3 text-right">24s Değişim</th>
              <th className="px-4 py-3 text-right">Son Tick</th>
              <th className="px-4 py-3 text-right">Hacim</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  Yükleniyor...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-muted">
                  Kriterlere uygun varlık bulunamadı.
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr
                key={r.id}
                className={`border-t border-edge transition-colors duration-500 hover:bg-panel/60 ${
                  flash[r.id] === "up"
                    ? "bg-up/10"
                    : flash[r.id] === "down"
                    ? "bg-down/10"
                    : ""
                }`}
              >
                <td className="px-4 py-2.5">
                  <Link
                    href={`/varlik/${encodeURIComponent(r.symbol)}`}
                    className="flex items-center gap-2.5"
                  >
                    <AssetIcon icon={r.icon} size={26} color={r.game.color} />
                    <span>
                      <span className="block font-medium hover:text-brand">{r.name}</span>
                      <span className="block font-mono text-[11px] text-muted">{r.symbol}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-muted">
                  <span style={{ color: r.game.color }} className="font-semibold">
                    {r.game.short}
                  </span>{" "}
                  · {r.server}
                </td>
                <td className="px-4 py-2.5">
                  <span className="rounded border border-edge px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
                    {r.kind}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold">{fmtTRY(r.price)}</td>
                <td className={`px-4 py-2.5 text-right font-mono ${r.change >= 0 ? "text-up" : "text-down"}`}>
                  {fmtPct(r.change)}
                </td>
                <td className={`px-4 py-2.5 text-right font-mono text-xs ${r.tickChange >= 0 ? "text-up" : "text-down"}`}>
                  {fmtPct(r.tickChange)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-muted">{fmtNum(r.volume, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
