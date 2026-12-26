import { NextResponse } from "next/server";
import { createOrder, listOrders, getListingById, getUserById } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getUsdtTryRate, tryToUsdt } from "@/lib/usdt";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const role = new URL(req.url).searchParams.get("role") === "sell" ? "SELL" : "BUY";
  const orders = await listOrders(session.uid, role);
  return NextResponse.json(orders);
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Sipariş vermek için giriş yapmalısınız." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const listingId = typeof body?.listingId === "string" ? body.listingId : "";
  const qty = Number(body?.qty);
  const note =
    typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;

  if (!listingId || !isFinite(qty) || qty <= 0) {
    return NextResponse.json({ error: "Geçersiz sipariş isteği." }, { status: 400 });
  }

  try {
    const listing = await getListingById(listingId);
    if (!listing) {
      return NextResponse.json({ error: "İlan bulunamadı." }, { status: 404 });
    }

    /* USDT: sipariş anındaki tutar + kur + satıcı cüzdan adresi siparişle kilitlenir.
       Satıcı adresi sonradan değiştirse bile bu sipariş eski adrese öder. */
    const totalTry = Math.round(listing.price * qty * 100) / 100;
    const seller = await getUserById(listing.sellerId);
    const rate = await getUsdtTryRate();
    const usdtAmount = tryToUsdt(totalTry, rate);

    const order = await createOrder({
      buyerId: session.uid,
      listingId,
      qty,
      note,
      usdtAmount,
      usdtRate: rate,
      payAddress: seller?.usdtAddress ?? null,
      payNetwork: seller?.usdtAddress ? seller.usdtNetwork : null,
    });
    return NextResponse.json(order, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Sipariş oluşturulamadı.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
