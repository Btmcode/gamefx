import { NextResponse } from "next/server";
import { placeTradeOrder, listMyTradeOrders, getInstrumentStats } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getUsdtTryRate } from "@/lib/usdt";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  const orders = await listMyTradeOrders(session.uid);
  return NextResponse.json(orders);
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Emir vermek için giriş yapmalısınız." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const gameSlug = typeof body?.gameSlug === "string" ? body.gameSlug.trim().slice(0, 60) : "";
  const productKey = typeof body?.productKey === "string" ? body.productKey.trim().slice(0, 100) : "";
  const productName = typeof body?.productName === "string" ? body.productName.trim().slice(0, 120) : "";
  const side = body?.side === "SELL" ? "SELL" : body?.side === "BUY" ? "BUY" : null;
  const price = Number(body?.price);
  const qty = Number(body?.qty);

  if (!gameSlug || !productKey || !productName || !side) {
    return NextResponse.json({ error: "Geçersiz emir: ürün ve yön gerekli." }, { status: 400 });
  }
  if (!isFinite(price) || price <= 0 || price >= 10_000_000) {
    return NextResponse.json({ error: "Geçerli bir fiyat girin." }, { status: 400 });
  }
  if (!isFinite(qty) || qty <= 0 || qty > 1_000_000) {
    return NextResponse.json({ error: "Geçerli bir miktar girin." }, { status: 400 });
  }

  /* Referans fiyat denetimi: piyasa değerinden %30'dan fazla sapan emir reddedilir
     (yanlışlıkla girilen fiyatları ve manipülasyonu engeller) */
  const stats = await getInstrumentStats(gameSlug, productKey);
  const ref = stats.lastPrice ?? stats.bestAsk ?? stats.bestBid;
  if (ref != null && ref > 0 && Math.abs(price - ref) / ref > 0.3) {
    return NextResponse.json(
      { error: `Fiyat piyasa değerinden çok uzak (referans yaklaşık ₺${Math.round(ref).toLocaleString("tr-TR")}). %30 sapma aralığında emir verin.` },
      { status: 400 }
    );
  }

  try {
    const rate = await getUsdtTryRate();
    const result = await placeTradeOrder(
      { userId: session.uid, gameSlug, productKey, productName, side, price, qty },
      rate
    );
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Emir oluşturulamadı.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
