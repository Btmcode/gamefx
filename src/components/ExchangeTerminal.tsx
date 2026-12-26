"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PriceChart, { type ChartTrade, type ChartPoint } from "@/components/PriceChart";
import { fmtTRY, fmtNum } from "@/lib/format";
import { instrumentImage } from "@/lib/itemVisuals";
import { CATEGORY_LABELS } from "@/lib/labels";

export interface Instrument {
  gameSlug: string;
  gameName: string;
  gameShort: string;
  gameColor: string;
  productKey: string;
  productName: string;
  type: "GB" | "ITEM" | "CURRENCY" | "ACCOUNT";
  unit: string;
  lastPrice: number | null;
  lastAt: string | null;
  change24hPct: number | null;
  trades24h: number;
  volume24h?: number;
  bestBid: number | null;
  bestAsk: number | null;
  sourceBuy: number | null;
  sourceSell: number | null;
}

interface BookLevel {
  price: number;
  qty: number;
  count: number;
}

interface TradeOrder {
  id: string;
  userId: string;
  gameSlug: string;
  productKey: string;
  productName: string;
  side: string;
  price: number;
  qty: number;
  remaining: number;
  status: string;
  createdAt: string;
}

interface RecentTrade {
  price: number;
  qty: number;
  createdAt: string;
}

interface Fill {
  price: number;
  qty: number;
  settlementOrderId: string;
}

const INTERVALS = [
  { label: "1dk", min: 1 },
  { label: "5dk", min: 5 },
  { label: "15dk", min: 15 },
  { label: "1sa", min: 60 },
  { label: "4sa", min: 240 },
  { label: "1G", min: 1440 },
] as const;

const AUTO_REFRESH_MS = 15000;

const dec = (n: number | null | undefined) => (n != null && n >= 100 ? 0 : 2);

/* Buyuk tutari kisalt: 1.234.567 -> 1,23M ; 12.345 -> 12,3B */
function fmtCompactTRY(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000) return `₺${fmtNum(n / 1_000_000, 2)}M`;
  if (n >= 10_000) return `₺${fmtNum(n / 1000, 1)}B`;
  return fmtTRY(n);
}

/* Türkçe duyarlı küçük harf (İ→i, I→ı) */
function trLower(s: string): string {
  return s.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
}

export default function ExchangeTerminal({ loggedIn }: { loggedIn: boolean }) {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [loadingInstr, setLoadingInstr] = useState(true);
  const [selectedKey, setSelectedKey] = useState<string>("");

  const [trades, setTrades] = useState<ChartTrade[]>([]);
  const [sourcePoints, setSourcePoints] = useState<ChartPoint[]>([]);
  const [recentTrades, setRecentTrades] = useState<RecentTrade[]>([]);
  const [book, setBook] = useState<{ bids: BookLevel[]; asks: BookLevel[] }>({ bids: [], asks: [] });
  const [intervalMin, setIntervalMin] = useState<number>(60);
  const [loadingChart, setLoadingChart] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [priceInput, setPriceInput] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [placing, setPlacing] = useState(false);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastFills, setLastFills] = useState<Fill[]>([]);

  const [myOrders, setMyOrders] = useState<TradeOrder[]>([]);
  const [holdings, setHoldings] = useState<
    { gameSlug: string; productKey: string; available: number; locked: number }[]
  >([]);
  const [ordersMsg, setOrdersMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  const selected = useMemo(
    () => instruments.find((i) => `${i.gameSlug}::${i.productKey}` === selectedKey),
    [instruments, selectedKey]
  );
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const priceNum = useMemo(() => {
    const n = parseFloat(priceInput.replace(",", "."));
    return isFinite(n) && n > 0 ? n : null;
  }, [priceInput]);
  const qtyNum = useMemo(() => {
    const n = parseFloat(qtyInput.replace(",", "."));
    return isFinite(n) && n > 0 ? n : null;
  }, [qtyInput]);
  const totalNum = priceNum && qtyNum ? Math.round(priceNum * qtyNum * 100) / 100 : null;
  const myHolding = holdings.find(
    (h) => selected && h.gameSlug === selected.gameSlug && h.productKey === selected.productKey
  );

  const loadInstruments = useCallback(async () => {
    try {
      const r = await fetch("/api/trade/instruments");
      if (!r.ok) return;
      const data = (await r.json()) as Instrument[];
      setInstruments(data);
      setSelectedKey((prev) =>
        prev && data.some((i) => `${i.gameSlug}::${i.productKey}` === prev)
          ? prev
          : data[0]
            ? `${data[0].gameSlug}::${data[0].productKey}`
            : ""
      );
    } catch {
      /* sessiz */
    } finally {
      setLoadingInstr(false);
    }
  }, []);

  const loadPair = useCallback(async (sel: Instrument | undefined, full = false) => {
    if (!sel) return;
    const q = `game=${encodeURIComponent(sel.gameSlug)}&product=${encodeURIComponent(sel.productKey)}`;
    try {
      const [bookRes, tradesRes] = await Promise.all([
        fetch(`/api/trade/book?${q}`),
        fetch(`/api/trade/trades?${q}&limit=30`),
      ]);
      if (bookRes.ok) {
        const b = await bookRes.json();
        setBook({ bids: b.bids ?? [], asks: b.asks ?? [] });
      }
      if (tradesRes.ok) setRecentTrades((await tradesRes.json()) as RecentTrade[]);
      if (full) {
        setLoadingChart(true);
        const chartRes = await fetch(`/api/trade/chart?${q}`);
        if (chartRes.ok) {
          const c = await chartRes.json();
          setTrades(c.trades ?? []);
          setSourcePoints(c.sourcePoints ?? []);
        }
        setLoadingChart(false);
      }
    } catch {
      /* sessiz */
    }
  }, []);

  const loadMyOrders = useCallback(async () => {
    if (!loggedIn) return;
    try {
      const r = await fetch("/api/trade/orders");
      if (!r.ok) return;
      setMyOrders((await r.json()) as TradeOrder[]);
    } catch {
      /* sessiz */
    }
  }, [loggedIn]);

  const loadHoldings = useCallback(async () => {
    if (!loggedIn) return;
    try {
      const r = await fetch("/api/trade/holdings");
      if (!r.ok) return;
      setHoldings((await r.json()) as typeof holdings);
    } catch {
      /* sessiz */
    }
  }, [loggedIn]);

  useEffect(() => {
    loadInstruments();
  }, [loadInstruments]);

  useEffect(() => {
    setMounted(true);
    setNow(Date.now());
  }, []);

  /* URL parametresi varsa (?game=&product=) o ürünü seç (/borsa satırlarından gelir) */
  const urlAppliedRef = useRef(false);
  useEffect(() => {
    if (urlAppliedRef.current || instruments.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const g = params.get("game");
    const pr = params.get("product");
    if (g && pr) {
      const key = `${g}::${pr}`;
      if (instruments.some((i) => `${i.gameSlug}::${i.productKey}` === key)) {
        setSelectedKey(key);
        urlAppliedRef.current = true;
      }
    }
  }, [instruments]);

  useEffect(() => {
    loadPair(selected, true);
    setLastFills([]);
    setFormMsg(null);
  }, [selectedKey, loadPair]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadMyOrders();
    loadHoldings();
  }, [loadMyOrders, loadHoldings]);

  const refreshTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    refreshTimer.current = setInterval(() => {
      setNow(Date.now());
      loadPair(selectedRef.current, false);
      loadInstruments();
    }, AUTO_REFRESH_MS);
    return () => {
      if (refreshTimer.current) clearInterval(refreshTimer.current);
    };
  }, [loadPair, loadInstruments]);

  const askTop = book.asks[0]?.price ?? null;
  const bidTop = book.bids[0]?.price ?? null;
  const spread = askTop != null && bidTop != null ? askTop - bidTop : null;

  /* Emir defteri derinliği: kümülatif miktar haritaları (arka plan çubukları için) */
  const cumAsk = useMemo(() => {
    const m = new Map<number, number>();
    let s = 0;
    for (const a of book.asks) { s += a.qty; m.set(a.price, s); }
    return { map: m, total: s };
  }, [book.asks]);
  const cumBid = useMemo(() => {
    const m = new Map<number, number>();
    let s = 0;
    for (const b of book.bids) { s += b.qty; m.set(b.price, s); }
    return { map: m, total: s };
  }, [book.bids]);

  const fillPrice = (p: number) => {
    setPriceInput(String(p).replace(".", ","));
  };

  const place = async () => {
    if (!selected || placing) return;
    if (!priceNum || !qtyNum) {
      setFormMsg({ ok: false, text: "Fiyat ve miktar girin." });
      return;
    }
    setPlacing(true);
    setFormMsg(null);
    try {
      const r = await fetch("/api/trade/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameSlug: selected.gameSlug,
          productKey: selected.productKey,
          productName: selected.productName,
          side,
          price: priceNum,
          qty: qtyNum,
        }),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        setFormMsg({ ok: false, text: data?.error || "Emir gönderilemedi." });
        return;
      }
      const fills = (data.fills ?? []) as Fill[];
      setLastFills(fills);
      const st = data.order?.status as string | undefined;
      if (fills.length > 0) {
        const tot = fills.reduce((s, f) => s + f.price * f.qty, 0);
        setFormMsg({
          ok: true,
          text: `Eşleşme gerçekleşti! ${fills.length} işlem, toplam ${fmtTRY(tot)}. Takas siparişleriniz /siparisler sayfasında.`,
        });
      } else if (st === "OPEN") {
        setFormMsg({ ok: true, text: "Emriniz deftere eklendi. Karşı taraf gelince eşleşecek." });
      } else {
        setFormMsg({ ok: true, text: `Emir durumu: ${st}.` });
      }
      await loadPair(selected, true);
      await loadInstruments();
      await loadMyOrders();
      await loadHoldings();
    } catch {
      setFormMsg({ ok: false, text: "Ağ hatası — tekrar deneyin." });
    } finally {
      setPlacing(false);
    }
  };

  const cancel = async (id: string) => {
    setOrdersMsg(null);
    try {
      const r = await fetch(`/api/trade/orders/${id}`, { method: "PATCH" });
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        setOrdersMsg(data?.error || "İptal başarısız.");
        return;
      }
      setOrdersMsg("Emir iptal edildi.");
      await loadMyOrders();
      await loadHoldings();
      await loadPair(selectedRef.current, true);
    } catch {
      setOrdersMsg("Ağ hatası.");
    }
  };

  const filteredInstruments = useMemo(() => {
    const q = trLower(search.trim());
    if (!q) return instruments;
    return instruments.filter(
      (i) =>
        trLower(i.productName).includes(q) ||
        trLower(i.gameName).includes(q) ||
        trLower(i.productKey).includes(q)
    );
  }, [instruments, search]);

  const changeColor =
    selected?.change24hPct == null ? "text-muted" : selected.change24hPct >= 0 ? "text-up" : "text-down";
  const lastTradeAt = recentTrades[0]?.createdAt ?? selected?.lastAt ?? null;
  const secsSince =
    lastTradeAt && now != null
      ? Math.max(0, Math.floor((now - new Date(lastTradeAt).getTime()) / 1000))
      : null;

  /* Oyun bazlı gruplar (liste başlıkları için) */
  const groupedInstruments = useMemo(() => {
    const groups: { gameSlug: string; gameName: string; gameColor: string; items: Instrument[] }[] = [];
    for (const i of filteredInstruments) {
      const last = groups[groups.length - 1];
      if (last && last.gameSlug === i.gameSlug) last.items.push(i);
      else groups.push({ gameSlug: i.gameSlug, gameName: i.gameName, gameColor: i.gameColor, items: [i] });
    }
    return groups;
  }, [filteredInstruments]);

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr_300px]">
        {/* ---- Sol: ürün listesi ---- */}
        <aside className="rounded-2xl border border-border bg-panel p-3">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ürün ara… (ör. ATLAS, AK-47, UC)"
            className="mb-3 w-full rounded-lg border border-border bg-black/30 px-3 py-2 text-sm outline-none focus:border-brand"
          />
          {loadingInstr ? (
            <p className="px-1 py-4 text-sm text-muted">Ürünler yükleniyor…</p>
          ) : filteredInstruments.length === 0 ? (
            <p className="px-1 py-4 text-sm text-muted">Sonuç bulunamadı.</p>
          ) : (
            <div className="max-h-[720px] space-y-0.5 overflow-y-auto pr-1">
              {groupedInstruments.map((grp) => (
                <div key={grp.gameSlug} className="mb-2 last:mb-0">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                    {grp.gameName}
                  </p>
                  {grp.items.map((i) => {
                    const key = `${i.gameSlug}::${i.productKey}`;
                    const active = key === selectedKey;
                    const chg = i.change24hPct;
                    return (
                      <button
                        key={key}
                        onClick={() => setSelectedKey(key)}
                        className={`w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-white/5 ${
                          active ? "bg-brand/15 ring-1 ring-brand/40" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {instrumentImage(i.gameSlug, i.productKey) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={instrumentImage(i.gameSlug, i.productKey) as string}
                              alt=""
                              loading="lazy"
                              className="h-8 w-10 shrink-0 rounded-md bg-black/40 object-contain p-0.5"
                            />
                          ) : (
                            <span
                              className="flex h-6 min-w-9 items-center justify-center rounded px-1 text-[10px] font-bold"
                              style={{ backgroundColor: `${i.gameColor}26`, color: i.gameColor }}
                            >
                              {i.gameShort}
                            </span>
                          )}
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {i.type === "GB" ? i.productKey.slice(3) : i.productName}
                          </span>
                          <span
                            className={`text-xs font-semibold tabular-nums ${
                              chg == null ? "text-muted" : chg >= 0 ? "text-up" : "text-down"
                            }`}
                          >
                            {chg == null ? "—" : `${chg >= 0 ? "▲ +%": "▼ "}${fmtNum(Math.abs(chg), 1)}`}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-between pl-11 text-xs text-muted">
                          <span className="tabular-nums text-slate-300">
                            {i.lastPrice != null ? fmtTRY(i.lastPrice) : "—"}
                          </span>
                          <span>{i.trades24h > 0 ? `${i.trades24h} işlem/24s` : ""}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted">
            GB fiyatlarının topluluk sürümünü görmek için{" "}
            <a href="/borsa" className="text-brand underline">GB Piyasa</a> sayfasına bakın.
          </p>
        </aside>

        {/* ---- Orta: grafik + son işlemler ---- */}
        <section className="min-w-0 space-y-4">
          <div className="rounded-2xl border border-border bg-panel p-4">
            {selected ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-7 min-w-10 items-center justify-center rounded px-1.5 text-xs font-bold"
                        style={{ backgroundColor: `${selected.gameColor}26`, color: selected.gameColor }}
                      >
                        {selected.gameShort}
                      </span>
                      <h2 className="text-lg font-bold">{selected.productName}</h2>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-muted">
                        {CATEGORY_LABELS[selected.type]} · ₺/{selected.unit}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {selected.gameName} · {selected.productKey}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold tabular-nums">
                      {selected.lastPrice != null ? fmtTRY(selected.lastPrice) : "—"}
                    </div>
                    <div className={`text-sm font-semibold tabular-nums ${changeColor}`}>
                      {selected.change24hPct == null
                        ? "24s değişim —"
                        : `${selected.change24hPct >= 0 ? "▲ +" : "▼ "}%${fmtNum(Math.abs(selected.change24hPct), 1)}`}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border pt-3 text-xs text-muted">
                  <span>
                    En iyi alış:{" "}
                    <span className="font-semibold text-up tabular-nums">
                      {bidTop != null ? fmtTRY(bidTop) : "—"}
                    </span>
                  </span>
                  <span>
                    En iyi satış:{" "}
                    <span className="font-semibold text-down tabular-nums">
                      {askTop != null ? fmtTRY(askTop) : "—"}
                    </span>
                  </span>
                  <span>
                    Spread:{" "}
                    <span className="tabular-nums">
                      {spread != null ? fmtTRY(spread) : "—"}
                    </span>
                  </span>
                  <span>
                    24s Hacim:{" "}
                    <span className="tabular-nums text-slate-300">
                      {selected.volume24h ? fmtCompactTRY(selected.volume24h) : "—"}
                    </span>
                  </span>
                  <span>
                    24s İşlem:{" "}
                    <span className="tabular-nums text-slate-300">{selected.trades24h || "—"}</span>
                  </span>
                  {secsSince != null && (
                    <span>
                      Son işlem: {secsSince < 60 ? `${secsSince} sn önce` : `${Math.floor(secsSince / 60)} dk önce`}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-1">
                  {INTERVALS.map((iv) => (
                    <button
                      key={iv.min}
                      onClick={() => setIntervalMin(iv.min)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        intervalMin === iv.min
                          ? "bg-brand text-black"
                          : "bg-white/5 text-muted hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {iv.label}
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] text-muted">
                    {loadingChart ? "Grafik güncelleniyor…" : "Mumlar gerçekleşen işlemlerden üretilir"}
                  </span>
                </div>

                <div className="mt-2">
                  <PriceChart trades={trades} sourcePoints={sourcePoints} intervalMin={intervalMin} />
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-muted">Önce soldan bir ürün seçin.</p>
            )}
          </div>

          {/* Son işlemler */}
          <div className="rounded-2xl border border-border bg-panel p-4">
            <h3 className="mb-2 text-sm font-semibold">Son gerçekleşen işlemler</h3>
            {recentTrades.length === 0 ? (
              <p className="py-4 text-sm text-muted">Bu ürün için henüz gerçekleşen işlem yok.</p>
            ) : (
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-panel text-left text-xs text-muted">
                    <tr>
                      <th className="py-1 pr-2 font-medium">Fiyat</th>
                      <th className="py-1 pr-2 font-medium">Miktar</th>
                      <th className="py-1 font-medium">Zaman</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTrades.map((t, i) => {
                      const prev = recentTrades[i + 1];
                      const color = prev == null || t.price >= prev.price ? "text-up" : "text-down";
                      return (
                        <tr key={i} className="border-t border-border/60 tabular-nums">
                          <td className={`py-1 pr-2 font-medium ${color}`}>{fmtTRY(t.price)}</td>
                          <td className="py-1 pr-2">{fmtNum(t.qty, t.qty % 1 === 0 ? 0 : 2)}</td>
                          <td className="py-1 text-muted">
                            {mounted ? new Date(t.createdAt).toLocaleString("tr-TR") : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* ---- Sağ: emir defteri + al/sat ---- */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-panel p-4">
            <h3 className="mb-2 text-sm font-semibold">Emir defteri</h3>
            <div className="mb-1 grid grid-cols-[1fr_auto_auto] gap-3 px-1.5 text-[10px] uppercase tracking-wider text-muted">
              <span>Fiyat (₺)</span>
              <span className="text-right">Miktar</span>
              <span className="w-16 text-right">Toplam</span>
            </div>
            <div className="space-y-0.5 font-mono text-xs tabular-nums">
              {[...book.asks].reverse().map((a) => {
                const cum = cumAsk.map.get(a.price) ?? a.qty;
                const w = cumAsk.total > 0 ? (cum / cumAsk.total) * 100 : 0;
                return (
                  <button
                    key={`a-${a.price}`}
                    onClick={() => fillPrice(a.price)}
                    title="Bu fiyatı forma al"
                    className="relative grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 overflow-hidden rounded px-1.5 py-1 hover:bg-white/5"
                  >
                    <span className="pointer-events-none absolute inset-y-0 right-0 bg-down/15" style={{ width: `${w}%` }} />
                    <span className="relative text-left font-medium text-down">{fmtTRY(a.price)}</span>
                    <span className="relative text-right text-slate-200">
                      {fmtNum(a.qty, a.qty % 1 === 0 ? 0 : 2)}
                      <span className="ml-1 text-[10px] text-muted">×{a.count}</span>
                    </span>
                    <span className="relative w-16 text-right text-muted">{fmtNum(cum, cum % 1 === 0 ? 0 : 2)}</span>
                  </button>
                );
              })}
              {book.asks.length === 0 && (
                <p className="px-1.5 py-2 font-sans text-xs text-muted">Satış tarafı boş — ilk satışı siz verin.</p>
              )}
              <div className="my-1.5 flex items-center justify-between border-y border-dashed border-border px-1.5 py-1 text-[11px] text-muted">
                <span>
                  Spread <span className="tabular-nums text-slate-300">{spread != null ? fmtTRY(spread) : "—"}</span>
                </span>
                <span>
                  Son <span className="tabular-nums text-slate-300">{selected?.lastPrice != null ? fmtTRY(selected.lastPrice) : "—"}</span>
                </span>
              </div>
              {book.bids.map((b) => {
                const cum = cumBid.map.get(b.price) ?? b.qty;
                const w = cumBid.total > 0 ? (cum / cumBid.total) * 100 : 0;
                return (
                  <button
                    key={`b-${b.price}`}
                    onClick={() => fillPrice(b.price)}
                    title="Bu fiyatı forma al"
                    className="relative grid w-full grid-cols-[1fr_auto_auto] items-center gap-3 overflow-hidden rounded px-1.5 py-1 hover:bg-white/5"
                  >
                    <span className="pointer-events-none absolute inset-y-0 right-0 bg-up/15" style={{ width: `${w}%` }} />
                    <span className="relative text-left font-medium text-up">{fmtTRY(b.price)}</span>
                    <span className="relative text-right text-slate-200">
                      {fmtNum(b.qty, b.qty % 1 === 0 ? 0 : 2)}
                      <span className="ml-1 text-[10px] text-muted">×{b.count}</span>
                    </span>
                    <span className="relative w-16 text-right text-muted">{fmtNum(cum, cum % 1 === 0 ? 0 : 2)}</span>
                  </button>
                );
              })}
              {book.bids.length === 0 && (
                <p className="px-1.5 py-2 font-sans text-xs text-muted">Alış tarafı boş — ilk alışı siz verin.</p>
              )}
            </div>
            <p className="mt-2 text-[11px] text-muted">Arka plandaki çubuklar kümülatif derinliği gösterir; fiyata tıklayınca form doldurulur.</p>
          </div>

          <div className="rounded-2xl border border-border bg-panel p-4">
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-black/30 p-1">
              {(["BUY", "SELL"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setSide(s)}
                  className={`rounded-md py-1.5 text-sm font-semibold transition ${
                    side === s
                      ? s === "BUY"
                        ? "bg-up text-black"
                        : "bg-down text-black"
                      : "text-muted hover:text-white"
                  }`}
                >
                  {s === "BUY" ? "Alış (BUY)" : "Satış (SELL)"}
                </button>
              ))}
            </div>

            <label className="mb-1 block text-xs text-muted">Fiyat (₺)</label>
            <input
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              inputMode="decimal"
              placeholder={selected?.bestAsk != null ? fmtTRY(selected.bestAsk) : "0,00"}
              className="mb-3 w-full rounded-lg border border-border bg-black/30 px-3 py-2 text-sm tabular-nums outline-none focus:border-brand"
            />
            <label className="mb-1 block text-xs text-muted">
              Miktar ({selected?.unit ?? ""})
            </label>
            <input
              value={qtyInput}
              onChange={(e) => setQtyInput(e.target.value)}
              inputMode="decimal"
              placeholder={selected?.type === "GB" ? "örn. 100" : "1"}
              className="w-full rounded-lg border border-border bg-black/30 px-3 py-2 text-sm tabular-nums outline-none focus:border-brand"
            />
            <div className="mb-3 mt-2 flex flex-wrap items-center gap-1.5">
              {(selected?.type === "GB"
                ? [10, 50, 100, 500, 1000]
                : [1, 2, 3, 5, 10]
              ).map((q) => (
                <button
                  key={q}
                  onClick={() => setQtyInput(String(q))}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition ${
                    qtyInput === String(q)
                      ? "bg-brand font-bold text-black"
                      : "bg-white/5 text-muted hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {q}
                </button>
              ))}
              <span className="mx-1 text-slate-700">|</span>
              {askTop != null && (
                <button
                  onClick={() => fillPrice(askTop)}
                  className="rounded-md bg-down/15 px-2.5 py-1 text-xs font-medium tabular-nums text-down transition hover:bg-down hover:text-black"
                  title="En iyi satış fiyatını kullan (piyasa emri gibi)"
                >
                  Satıştan Al {fmtTRY(askTop)}
                </button>
              )}
              {bidTop != null && (
                <button
                  onClick={() => fillPrice(bidTop)}
                  className="rounded-md bg-up/15 px-2.5 py-1 text-xs font-medium tabular-nums text-up transition hover:bg-up hover:text-black"
                  title="En iyi alış fiyatına sat"
                >
                  Alışa Sat {fmtTRY(bidTop)}
                </button>
              )}
            </div>

            {loggedIn && selected && (
              <p className="mb-3 text-xs text-muted">
                Bakiyeniz:{" "}
                <span className="font-semibold tabular-nums text-slate-200">
                  {fmtNum(myHolding?.available ?? 0, (myHolding?.available ?? 0) % 1 === 0 ? 0 : 2)} {selected.unit}
                </span>
                {(myHolding?.locked ?? 0) > 0 && (
                  <span className="tabular-nums"> (kilitli: {fmtNum(myHolding!.locked, myHolding!.locked % 1 === 0 ? 0 : 2)})</span>
                )}
                {side === "SELL" && (myHolding?.available ?? 0) < (qtyNum ?? 0) && (
                  <span className="text-down"> — satış için yetersiz bakiye</span>
                )}
              </p>
            )}

            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-muted">Toplam</span>
              <span className="font-semibold tabular-nums">{totalNum != null ? fmtTRY(totalNum) : "—"}</span>
            </div>

            {formMsg && (
              <p
                className={`mb-3 rounded-lg px-3 py-2 text-sm ${
                  formMsg.ok ? "bg-up/10 text-up" : "bg-down/10 text-down"
                }`}
              >
                {formMsg.text}
              </p>
            )}

            {lastFills.length > 0 && (
              <div className="mb-3 rounded-lg bg-brand/10 px-3 py-2 text-xs">
                {lastFills.map((f) => (
                  <div key={f.settlementOrderId} className="flex justify-between py-0.5 tabular-nums">
                    <span>
                      {fmtTRY(f.price)} × {fmtNum(f.qty, f.qty % 1 === 0 ? 0 : 2)}
                    </span>
                    <a href={`/siparis/${f.settlementOrderId}`} className="text-brand underline">
                      Takas siparişi →
                    </a>
                  </div>
                ))}
              </div>
            )}

            {loggedIn ? (
              <button
                onClick={place}
                disabled={placing || !selected}
                className={`w-full rounded-xl py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  side === "BUY" ? "bg-up text-black hover:brightness-110" : "bg-down text-black hover:brightness-110"
                }`}
              >
                {placing ? "Gönderiliyor…" : side === "BUY" ? "Alış emri ver" : "Satış emri ver"}
              </button>
            ) : (
              <a
                href="/giris"
                className="block rounded-xl bg-brand py-2.5 text-center text-sm font-bold text-black hover:brightness-110"
              >
                Emir vermek için giriş yapın
              </a>
            )}
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Eşleşmede USDT takas siparişi oluşur; ödeme ve teslim, sipariş sayfasındaki akışla tamamlanır.
            </p>
          </div>

          {loggedIn && (
            <div className="rounded-2xl border border-border bg-panel p-4">
              <h3 className="mb-2 text-sm font-semibold">Açık emirlerim</h3>
              {ordersMsg && <p className="mb-2 text-sm text-brand">{ordersMsg}</p>}
              {myOrders.length === 0 ? (
                <p className="text-sm text-muted">Henüz emriniz yok.</p>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {myOrders.map((o) => (
                    <div key={o.id} className="rounded-lg bg-black/25 px-2.5 py-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-bold ${o.side === "BUY" ? "text-up" : "text-down"}`}
                        >
                          {o.side === "BUY" ? "ALIŞ" : "SATIŞ"} · {o.productName}
                        </span>
                        {(o.status === "OPEN" || o.status === "PARTIAL") && (
                          <button
                            onClick={() => cancel(o.id)}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[11px] hover:bg-down hover:text-black"
                          >
                            İptal
                          </button>
                        )}
                      </div>
                      <div className="mt-0.5 flex justify-between tabular-nums text-muted">
                        <span>
                          {fmtTRY(o.price)} × {fmtNum(o.qty, o.qty % 1 === 0 ? 0 : 2)}
                        </span>
                        <span>
                          kalan {fmtNum(o.remaining, o.remaining % 1 === 0 ? 0 : 2)} · {o.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
