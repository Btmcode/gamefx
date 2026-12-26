"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PriceChart, { type ChartTrade, type ChartPoint } from "@/components/PriceChart";
import { fmtTRY, fmtNum } from "@/lib/format";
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
  const [sourceBest, setSourceBest] = useState<{ buy: number | null; sell: number | null } | null>(null);
  const [intervalMin, setIntervalMin] = useState<number>(60);
  const [loadingChart, setLoadingChart] = useState(false);

  const [side, setSide] = useState<"BUY" | "SELL">("BUY");
  const [priceInput, setPriceInput] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [placing, setPlacing] = useState(false);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastFills, setLastFills] = useState<Fill[]>([]);

  const [myOrders, setMyOrders] = useState<TradeOrder[]>([]);
  const [ordersMsg, setOrdersMsg] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [dismissedBanner, setDismissedBanner] = useState(false);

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
        setSourceBest(b.sourceBest ?? null);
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

  useEffect(() => {
    loadInstruments();
  }, [loadInstruments]);

  useEffect(() => {
    loadPair(selected, true);
    setLastFills([]);
    setFormMsg(null);
  }, [selectedKey, loadPair]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadMyOrders();
  }, [loadMyOrders]);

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
  const secsSince = lastTradeAt ? Math.max(0, Math.floor((now - new Date(lastTradeAt).getTime()) / 1000)) : null;

  return (
    <div>
      {!dismissedBanner && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-brand/30 bg-brand/10 px-4 py-3 text-sm">
          <p>
            <span className="font-semibold text-brand">Borsa terminali:</span> gerçek kullanıcılar arası limit emir
            eşleşmesi. Eşleşen her işlem USDT takas siparişine dönüşür; ödemeyi{" "}
            <a href="/siparisler" className="text-brand underline">
              Siparişlerim
            </a>{" "}
            sayfasından takip edin.
          </p>
          <button
            onClick={() => setDismissedBanner(true)}
            className="shrink-0 rounded-md px-2 py-0.5 text-muted hover:bg-white/10 hover:text-white"
            aria-label="Kapat"
          >
            ✕
          </button>
        </div>
      )}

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
              {filteredInstruments.map((i) => {
                const key = `${i.gameSlug}::${i.productKey}`;
                const active = key === selectedKey;
                const price = i.lastPrice;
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
                      <span
                        className="flex h-6 min-w-9 items-center justify-center rounded px-1 text-[10px] font-bold"
                        style={{ backgroundColor: `${i.gameColor}26`, color: i.gameColor }}
                      >
                        {i.gameShort}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {i.type === "GB" ? i.productKey.slice(3) : i.productName}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          chg == null ? "text-muted" : chg >= 0 ? "text-up" : "text-down"
                        }`}
                      >
                        {chg == null ? "—" : `${chg >= 0 ? "+" : ""}%${fmtNum(Math.abs(chg), 1)}`}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between pl-11 text-xs text-muted">
                      <span className="tabular-nums">{price != null ? `${fmtTRY(price)}` : "—"}</span>
                      <span>{i.trades24h > 0 ? `${i.trades24h} işlem/24s` : ""}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted">
            GB çiftleri ayrıca <a href="/borsa" className="text-brand underline">borsa fiyat sayfasında</a> kaynak
            satıcılarıyla karşılaştırılır.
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
                        : `${selected.change24hPct >= 0 ? "+" : ""}%${fmtNum(Math.abs(selected.change24hPct), 1)}`}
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
                  {sourceBest && (sourceBest.buy != null || sourceBest.sell != null) && (
                    <span>
                      Kaynak:{" "}
                      <span className="tabular-nums text-brand">
                        {sourceBest.buy != null ? fmtTRY(sourceBest.buy) : "—"} /{" "}
                        {sourceBest.sell != null ? fmtTRY(sourceBest.sell) : "—"}
                      </span>
                    </span>
                  )}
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
                            {new Date(t.createdAt).toLocaleString("tr-TR")}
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
            <div className="space-y-0.5 font-mono text-xs tabular-nums">
              {[...book.asks].reverse().map((a, i) => (
                <button
                  key={`a-${a.price}`}
                  onClick={() => fillPrice(a.price)}
                  title="Satış fiyatını forma al"
                  className="flex w-full items-center justify-between rounded px-1.5 py-1 hover:bg-white/5"
                >
                  <span className="text-down">{fmtTRY(a.price)}</span>
                  <span className="text-muted">{fmtNum(a.qty, a.qty % 1 === 0 ? 0 : 2)} × {a.count}</span>
                  <span className={`h-2 ${i === 0 ? "w-2" : "w-1"}`} />
                </button>
              ))}
              {book.asks.length === 0 && <p className="px-1.5 py-1 font-sans text-muted">Satış emri yok</p>}
              <div className="my-1 border-t border-dashed border-border" />
              <div className="flex items-center justify-between px-1.5 py-0.5 text-[11px] text-muted">
                <span>
                  Spread {spread != null ? fmtTRY(spread) : "—"}
                </span>
                <span>{selected?.unit}/₺</span>
              </div>
              {book.bids.map((b) => (
                <button
                  key={`b-${b.price}`}
                  onClick={() => fillPrice(b.price)}
                  title="Alış fiyatını forma al"
                  className="flex w-full items-center justify-between rounded px-1.5 py-1 hover:bg-white/5"
                >
                  <span className="text-up">{fmtTRY(b.price)}</span>
                  <span className="text-muted">{fmtNum(b.qty, b.qty % 1 === 0 ? 0 : 2)} × {b.count}</span>
                  <span className="w-2" />
                </button>
              ))}
              {book.bids.length === 0 && <p className="px-1.5 py-1 font-sans text-muted">Alış emri yok</p>}
            </div>
            <p className="mt-2 text-[11px] text-muted">Fiyata tıklayınca form doldurulur.</p>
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
              className="mb-3 w-full rounded-lg border border-border bg-black/30 px-3 py-2 text-sm tabular-nums outline-none focus:border-brand"
            />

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
