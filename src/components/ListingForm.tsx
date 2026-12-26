"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { GameRow } from "@/lib/db";
import { CATEGORIES, CATEGORY_LABELS, LISTING_ICONS, iconForCategory } from "@/lib/labels";

export default function ListingForm({
  games,
  initialDiscord,
  initialWhatsapp,
}: {
  games: GameRow[];
  initialDiscord?: string | null;
  initialWhatsapp?: string | null;
}) {
  const router = useRouter();
  const [gameId, setGameId] = useState(games[0]?.id ?? "");
  const [serverId, setServerId] = useState(games[0]?.servers[0]?.id ?? "");
  const [category, setCategory] = useState<string>("ITEM");
  const [icon, setIcon] = useState("item");
  const [iconTouched, setIconTouched] = useState(false);
  const [title, setTitle] = useState("");
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("1");
  const [unitLabel, setUnitLabel] = useState("adet");
  const [description, setDescription] = useState("");
  const [discord, setDiscord] = useState(initialDiscord ?? "");
  const [whatsapp, setWhatsapp] = useState(initialWhatsapp ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const servers = useMemo(
    () => games.find((g) => g.id === gameId)?.servers ?? [],
    [games, gameId]
  );

  function onGameChange(id: string) {
    setGameId(id);
    const sv = games.find((g) => g.id === id)?.servers ?? [];
    setServerId(sv[0]?.id ?? "");
  }

  function onCategoryChange(c: string) {
    setCategory(c);
    if (!iconTouched) setIcon(iconForCategory(c));
    if (c === "GB") setUnitLabel("1 GB");
    else if (c === "KC") setUnitLabel("100 KC paketi");
    else setUnitLabel("adet");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameId,
          serverId,
          category,
          title,
          itemName: itemName.trim() || undefined,
          icon,
          price: Number(price.replace(",", ".")),
          stock: Number(stock.replace(",", ".")),
          unitLabel,
          description: description.trim() || undefined,
          contactDiscord: discord.trim() || undefined,
          contactWhatsapp: whatsapp.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "İlan oluşturulamadı.");
      } else {
        router.push(`/ilan/${data.id}`);
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-edge bg-bg px-3 py-2.5 text-white placeholder:text-muted focus:border-brand focus:outline-none";
  const labelCls = "mb-1 block text-sm font-medium text-slate-300";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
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
          <select value={serverId} onChange={(e) => setServerId(e.target.value)} className={inputCls}>
            {servers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelCls}>Kategori</label>
          <select value={category} onChange={(e) => onCategoryChange(e.target.value)} className={inputCls}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>İkon</label>
          <select
            value={icon}
            onChange={(e) => { setIcon(e.target.value); setIconTouched(true); }}
            className={inputCls}
          >
            {LISTING_ICONS.map((i) => (
              <option key={i} value={i}>{i}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelCls}>İlan Başlığı *</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          placeholder="Örn: +8 Enion Bow — ATLAS, GB satışı"
          className={inputCls}
        />
      </div>
      <div>
        <label className={labelCls}>Eşya / Ürün Adı</label>
        <input
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          placeholder="Boş bırakırsanız başlık kullanılır"
          className={inputCls}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className={labelCls}>Fiyat (₺) *</label>
          <input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            inputMode="decimal"
            placeholder="21500"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Stok *</label>
          <input
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            required
            inputMode="decimal"
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>Birim</label>
          <input
            value={unitLabel}
            onChange={(e) => setUnitLabel(e.target.value)}
            list="unit-presets"
            className={inputCls}
          />
          <datalist id="unit-presets">
            <option value="adet" />
            <option value="1 GB" />
            <option value="100 KC paketi" />
            <option value="500 KC paketi" />
          </datalist>
        </div>
      </div>

      <div>
        <label className={labelCls}>Açıklama</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
          placeholder="Teslimat şekli, tradable durumu, karakter adı vb."
          className={inputCls}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelCls}>Discord kullanıcı adı</label>
          <input value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="atrade.abc" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>WhatsApp numarası</label>
          <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="05xx xxx xx xx" className={inputCls} />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-brand py-3 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
      >
        {busy ? "İlan yayınlanıyor..." : "İlanı Yayınla"}
      </button>
    </form>
  );
}
