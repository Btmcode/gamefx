import Link from "next/link";
import { notFound } from "next/navigation";
import { getAssetBySymbol, getHistory, getHolding, getUserById, listAssetTrades } from "@/lib/db";
import { tickIfDue } from "@/lib/simulation";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtPct, fmtQty, changePct } from "@/lib/format";
import AssetIcon from "@/components/AssetIcon";
import PriceChart from "@/components/PriceChart";
import TradePanel from "@/components/TradePanel";

export const dynamic = "force-dynamic";

export default async function AssetPage({ params }: { params: { symbol: string } }) {
  tickIfDue();

  const symbol = decodeURIComponent(params.symbol);
  const asset = getAssetBySymbol(symbol);
  if (!asset) notFound();

  const history = getHistory(asset.id, 240);

  const session = getSession();
  let holdingQty = 0;
  let userCash: number | null = null;
  if (session) {
    const holding = getHolding(session.uid, asset.id);
    holdingQty = holding?.qty ?? 0;
    const u = getUserById(session.uid);
    userCash = u?.cash ?? null;
  }

  const ch = changePct(asset.price, asset.basePrice);
  const chartData = history.map((h) => ({
    t: new Date(h.t).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
    price: h.price,
  }));

  const recentTrades = listAssetTrades(asset.id, 8);

  return (
    <div>
      <Link href="/piyasa" className="text-sm text-muted hover:text-brand">
        ← Piyasaya dön
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-edge bg-panel">
              <AssetIcon icon={asset.icon} size={40} color={asset.gameColor} />
            </div>
            <div>
              <h1 className="text-2xl font-black">{asset.name}</h1>
              <p className="text-sm text-muted">
                <span style={{ color: asset.gameColor }} className="font-semibold">
                  {asset.gameName}
                </span>{" "}
                · {asset.serverName} · <span className="font-mono">{asset.symbol}</span>
              </p>
            </div>
            <div className="ml-auto text-right">
              <div className="font-mono text-3xl font-black">{fmtTRY(asset.price)}</div>
              <div className={`font-mono text-sm ${ch >= 0 ? "text-up" : "text-down"}`}>
                {fmtPct(ch)} (24s)
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-edge bg-panel p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">Fiyat Grafiği</span>
              <span className="text-xs text-muted">Son {chartData.length} tick</span>
            </div>
            <PriceChart data={chartData} color={asset.gameColor} />
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-edge bg-panel p-4">
              <div className="text-xs text-muted">Referans Fiyat (24s)</div>
              <div className="mt-1 font-mono font-bold">{fmtTRY(asset.basePrice)}</div>
            </div>
            <div className="rounded-xl border border-edge bg-panel p-4">
              <div className="text-xs text-muted">Güncel Fiyat</div>
              <div className="mt-1 font-mono font-bold">{fmtTRY(asset.price)}</div>
            </div>
            <div className="rounded-xl border border-edge bg-panel p-4">
              <div className="text-xs text-muted">Toplam Hacim</div>
              <div className="mt-1 font-mono font-bold">{fmtTRY(asset.volume)}</div>
            </div>
            <div className="rounded-xl border border-edge bg-panel p-4">
              <div className="text-xs text-muted">Tür</div>
              <div className="mt-1 font-bold">{asset.kind}</div>
            </div>
          </div>

          <div className="rounded-xl border border-edge bg-panel p-5">
            <h3 className="mb-3 font-bold">Son İşlemler</h3>
            {recentTrades.length === 0 ? (
              <p className="text-sm text-muted">Bu varlık için henüz işlem yapılmadı.</p>
            ) : (
              <ul className="divide-y divide-edge text-sm">
                {recentTrades.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                        t.side === "BUY" ? "bg-up/15 text-up" : "bg-down/15 text-down"
                      }`}
                    >
                      {t.side === "BUY" ? "ALDI" : "SATTI"}
                    </span>
                    <span className="font-medium">{t.userName}</span>
                    <span className="font-mono text-muted">
                      {fmtQty(t.qty)} adet · {fmtTRY(t.price)}
                    </span>
                    <span className="ml-auto text-xs text-muted">
                      {new Date(t.t).toLocaleString("tr-TR")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <TradePanel
            symbol={asset.symbol}
            price={asset.price}
            holdingQty={holdingQty}
            user={session ? { name: session.name } : null}
          />
          {session && userCash !== null && (
            <div className="rounded-xl border border-edge bg-panel p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-muted">Nakit bakiyeniz</span>
                <span className="font-mono font-semibold">{fmtTRY(userCash)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted">Bu varlıktan</span>
                <span className="font-mono font-semibold">{fmtQty(holdingQty)} adet</span>
              </div>
              <Link href="/portfoy" className="mt-3 block text-center text-brand hover:underline">
                Portföyü görüntüle →
              </Link>
            </div>
          )}
          <div className="rounded-xl border border-edge bg-panel p-4 text-xs leading-relaxed text-muted">
            Fiyatlar simülasyon motoru tarafından saniyeler içinde güncellenir; alış-satış
            farkı yoktur, işlem ücreti alınmaz. Veri modeli enucuzgb.com analizinden
            türetilmiştir.
          </div>
        </div>
      </div>
    </div>
  );
}
