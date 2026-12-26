import { NextResponse } from "next/server";
import { getUserById, listHoldings, listUserTrades } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { tickIfDue } from "@/lib/simulation";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }

  tickIfDue();

  const user = getUserById(session.uid);
  if (!user) return NextResponse.json({ error: "Kullanıcı yok." }, { status: 404 });

  const holdings = listHoldings(user.id);

  let positionsValue = 0;
  let totalPnl = 0;
  const items = holdings.map((h) => {
    const value = h.qty * h.asset.price;
    const pnl = (h.asset.price - h.avgPrice) * h.qty;
    positionsValue += value;
    totalPnl += pnl;
    return {
      symbol: h.asset.symbol,
      name: h.asset.name,
      kind: h.asset.kind,
      icon: h.asset.icon,
      game: h.asset.gameName,
      server: h.asset.serverName,
      qty: h.qty,
      avgPrice: h.avgPrice,
      price: h.asset.price,
      value,
      pnl,
      pnlPct: h.avgPrice ? ((h.asset.price - h.avgPrice) / h.avgPrice) * 100 : 0,
    };
  });

  const trades = listUserTrades(user.id, 15);

  return NextResponse.json({
    cash: user.cash,
    positionsValue,
    totalEquity: user.cash + positionsValue,
    totalPnl,
    items,
    trades: trades.map((t) => ({
      id: t.id,
      side: t.side,
      qty: t.qty,
      price: t.price,
      total: t.total,
      t: t.t,
      name: t.assetName,
      symbol: t.assetSymbol,
    })),
  });
}
