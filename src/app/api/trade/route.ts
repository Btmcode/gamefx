import { NextResponse } from "next/server";
import {
  getAssetBySymbol,
  getUserById,
  setUserCash,
  getHolding,
  upsertHolding,
  deleteHolding,
  createTrade,
  withTransaction,
} from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "İşlem yapmak için giriş yapmalısınız." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const symbol = typeof body?.symbol === "string" ? body.symbol : "";
  const side = body?.side === "SELL" ? "SELL" : "BUY";
  const qty = Number(body?.qty);

  if (!symbol || !isFinite(qty) || qty <= 0) {
    return NextResponse.json({ error: "Geçersiz işlem isteği." }, { status: 400 });
  }

  const asset = getAssetBySymbol(symbol);
  if (!asset) {
    return NextResponse.json({ error: "Varlık bulunamadı." }, { status: 404 });
  }

  const user = getUserById(session.uid);
  if (!user) {
    return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  }

  const price = asset.price;
  const total = Math.round(qty * price * 100) / 100;

  if (side === "BUY") {
    if (user.cash < total) {
      return NextResponse.json({ error: "Yetersiz nakit bakiye." }, { status: 400 });
    }
    const holding = getHolding(user.id, asset.id);
    const newQty = (holding?.qty ?? 0) + qty;
    const newAvg = holding
      ? (holding.qty * holding.avgPrice + total) / newQty
      : price;

    const updatedQty = withTransaction(() => {
      setUserCash(user.id, user.cash - total);
      const h = upsertHolding(user.id, asset.id, newQty, newAvg);
      createTrade({ userId: user.id, assetId: asset.id, side, qty, price, total });
      return h.qty;
    });

    return NextResponse.json({ ok: true, price, total, qty: updatedQty });
  }

  // SELL
  const holding = getHolding(user.id, asset.id);
  if (!holding || holding.qty < qty) {
    return NextResponse.json({ error: "Yetersiz varlık miktarı." }, { status: 400 });
  }

  const newQty = Math.round((holding.qty - qty) * 10000) / 10000;
  withTransaction(() => {
    setUserCash(user.id, user.cash + total);
    if (newQty <= 0) deleteHolding(holding.id);
    else upsertHolding(user.id, asset.id, newQty, holding.avgPrice);
    createTrade({ userId: user.id, assetId: asset.id, side, qty, price, total });
  });

  return NextResponse.json({ ok: true, price, total, qty: Math.max(0, newQty) });
}
