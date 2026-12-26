import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserById, listHoldings, listUserTrades } from "@/lib/db";
import { tickIfDue } from "@/lib/simulation";
import { getSession } from "@/lib/auth";
import { fmtTRY, fmtQty, fmtPct } from "@/lib/format";
import AssetIcon from "@/components/AssetIcon";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const session = getSession();
  if (!session) redirect("/giris?next=/portfoy");

  tickIfDue();

  const user = getUserById(session.uid);
  if (!user) redirect("/giris");

  const holdings = listHoldings(user.id);

  let positionsValue = 0;
  let totalPnl = 0;
  const rows = holdings.map((h) => {
    const value = h.qty * h.asset.price;
    const pnl = (h.asset.price - h.avgPrice) * h.qty;
    positionsValue += value;
    totalPnl += pnl;
    return { h, value, pnl };
  });

  const totalEquity = user.cash + positionsValue;
  const costBasis = rows.reduce((s, r) => s + r.h.qty * r.h.avgPrice, 0);
  const pnlPct = costBasis ? (totalPnl / costBasis) * 100 : 0;

  const recentTrades = listUserTrades(user.id, 10);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Portföyüm</h1>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-edge bg-panel p-5">
          <div className="text-xs text-muted">Toplam Varlık</div>
          <div className="mt-1 text-xl font-black">{fmtTRY(totalEquity)}</div>
        </div>
        <div className="rounded-xl border border-edge bg-panel p-5">
          <div className="text-xs text-muted">Nakit</div>
          <div className="mt-1 text-xl font-black text-brand">{fmtTRY(user.cash)}</div>
        </div>
        <div className="rounded-xl border border-edge bg-panel p-5">
          <div className="text-xs text-muted">Pozisyon Değeri</div>
          <div className="mt-1 text-xl font-black">{fmtTRY(positionsValue)}</div>
        </div>
        <div className="rounded-xl border border-edge bg-panel p-5">
          <div className="text-xs text-muted">Gerçekleşmemiş K/Z</div>
          <div className={`mt-1 text-xl font-black ${totalPnl >= 0 ? "text-up" : "text-down"}`}>
            {fmtTRY(totalPnl)} <span className="text-sm">({fmtPct(pnlPct)})</span>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-edge">
        <table className="w-full text-sm">
          <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Varlık</th>
              <th className="px-4 py-3 text-right">Adet</th>
              <th className="px-4 py-3 text-right">Ort. Maliyet</th>
              <th className="px-4 py-3 text-right">Güncel</th>
              <th className="px-4 py-3 text-right">Değer</th>
              <th className="px-4 py-3 text-right">K/Z</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">
                  Henüz pozisyonunuz yok.{" "}
                  <Link href="/piyasa" className="text-brand hover:underline">
                    Piyasaya git →
                  </Link>
                </td>
              </tr>
            )}
            {rows.map(({ h, value, pnl }) => (
              <tr key={h.id} className="border-t border-edge hover:bg-panel/60">
                <td className="px-4 py-2.5">
                  <Link
                    href={`/varlik/${encodeURIComponent(h.asset.symbol)}`}
                    className="flex items-center gap-2.5"
                  >
                    <AssetIcon icon={h.asset.icon} size={24} color={h.asset.gameColor} />
                    <span>
                      <span className="block font-medium hover:text-brand">{h.asset.name}</span>
                      <span className="block text-[11px] text-muted">
                        {h.asset.gameShort} · {h.asset.serverName}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtQty(h.qty)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtTRY(h.avgPrice)}</td>
                <td className="px-4 py-2.5 text-right font-mono">{fmtTRY(h.asset.price)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold">{fmtTRY(value)}</td>
                <td className={`px-4 py-2.5 text-right font-mono ${pnl >= 0 ? "text-up" : "text-down"}`}>
                  {fmtTRY(pnl)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-edge bg-panel p-5">
        <h3 className="mb-3 font-bold">Son İşlem geçmişi</h3>
        {recentTrades.length === 0 ? (
          <p className="text-sm text-muted">Henüz işlem yapılmadı.</p>
        ) : (
          <ul className="divide-y divide-edge text-sm">
            {recentTrades.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 py-2">
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                    t.side === "BUY" ? "bg-up/15 text-up" : "bg-down/15 text-down"
                  }`}
                >
                  {t.side === "BUY" ? "AL" : "SAT"}
                </span>
                <span className="font-medium">{t.assetName}</span>
                <span className="font-mono text-muted">
                  {fmtQty(t.qty)} × {fmtTRY(t.price)} = {fmtTRY(t.total)}
                </span>
                <span className="ml-auto text-xs text-muted">{new Date(t.t).toLocaleString("tr-TR")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
