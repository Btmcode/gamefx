import { NextResponse } from "next/server";
import { ensureDb, listListings, createListing, getUserById } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { CATEGORIES, iconForCategory, LISTING_ICONS } from "@/lib/labels";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const listings = await listListings({
    gameSlug: url.searchParams.get("game") || undefined,
    serverName: url.searchParams.get("server") || undefined,
    category: url.searchParams.get("category") || undefined,
    sellerId: url.searchParams.get("seller") || undefined,
    q: url.searchParams.get("q") || undefined,
    sort: url.searchParams.get("sort") || undefined,
    status: url.searchParams.get("status") || "ACTIVE",
  });
  return NextResponse.json(listings);
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "İlan vermek için giriş yapmalısınız." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const gameId = typeof body?.gameId === "string" ? body.gameId : "";
  const serverId = typeof body?.serverId === "string" ? body.serverId : "";
  const category = typeof body?.category === "string" ? body.category : "ITEM";
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const itemName = typeof body?.itemName === "string" && body.itemName.trim() ? body.itemName.trim() : title;
  const price = Number(body?.price);
  const stock = Number(body?.stock ?? 1);
  const unitLabel = typeof body?.unitLabel === "string" && body.unitLabel.trim() ? body.unitLabel.trim().slice(0, 30) : "adet";
  const description = typeof body?.description === "string" ? body.description.trim().slice(0, 2000) : null;
  const icon =
    typeof body?.icon === "string" && LISTING_ICONS.includes(body.icon)
      ? body.icon
      : iconForCategory(category);

  if (!gameId || !serverId) {
    return NextResponse.json({ error: "Oyun ve sunucu seçmelisiniz." }, { status: 400 });
  }
  if (!(CATEGORIES as readonly string[]).includes(category)) {
    return NextResponse.json({ error: "Geçersiz kategori." }, { status: 400 });
  }
  if (!title || title.length < 3) {
    return NextResponse.json({ error: "Başlık en az 3 karakter olmalı." }, { status: 400 });
  }
  if (!isFinite(price) || price <= 0) {
    return NextResponse.json({ error: "Geçerli bir fiyat girin." }, { status: 400 });
  }
  if (!isFinite(stock) || stock <= 0) {
    return NextResponse.json({ error: "Geçerli bir stok adedi girin." }, { status: 400 });
  }

  const db = await ensureDb();
  const srv = await db.execute({
    sql: "SELECT id FROM servers WHERE id = ? AND game_id = ?",
    args: [serverId, gameId],
  });
  if (!srv.rows[0]) {
    return NextResponse.json({ error: "Seçilen sunucu bu oyuna ait değil." }, { status: 400 });
  }

  const user = await getUserById(session.uid);
  const opt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 60) : null);

  const listing = await createListing({
    sellerId: session.uid,
    gameId,
    serverId,
    category,
    title,
    itemName,
    icon,
    price: Math.round(price * 100) / 100,
    stock,
    unitLabel,
    description: description || null,
    contactDiscord: opt(body?.contactDiscord) ?? user?.discord ?? null,
    contactWhatsapp: opt(body?.contactWhatsapp) ?? user?.whatsapp ?? null,
  });

  return NextResponse.json(listing, { status: 201 });
}
