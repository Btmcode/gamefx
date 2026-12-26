import { NextResponse } from "next/server";
import { ensureDb, listQuotes, getQuoteBoard, upsertQuote, deleteQuote } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") || undefined;
  const server = url.searchParams.get("server") || undefined;
  const [board, quotes] = await Promise.all([
    getQuoteBoard(),
    listQuotes({ gameSlug: game, serverName: server }),
  ]);
  return NextResponse.json({ board, quotes });
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Teklif vermek için giriş yapmalısınız." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const gameId = typeof body?.gameId === "string" ? body.gameId : "";
  const serverId = typeof body?.serverId === "string" ? body.serverId : "";
  const buyPrice = Number(body?.buyPrice);
  const sellPrice = Number(body?.sellPrice);
  const stock = Number(body?.stock ?? 0);
  const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 200) : null;

  if (!gameId || !serverId) {
    return NextResponse.json({ error: "Oyun ve sunucu seçmelisiniz." }, { status: 400 });
  }
  if (!isFinite(buyPrice) || buyPrice <= 0 || !isFinite(sellPrice) || sellPrice <= 0) {
    return NextResponse.json({ error: "Geçerli alış/satış fiyatları girin." }, { status: 400 });
  }
  if (buyPrice >= sellPrice) {
    return NextResponse.json({ error: "Alış fiyatı, satış fiyatından düşük olmalı." }, { status: 400 });
  }
  if (!isFinite(stock) || stock < 0) {
    return NextResponse.json({ error: "Geçerli bir stok girin." }, { status: 400 });
  }

  const db = await ensureDb();
  const srv = await db.execute({
    sql: "SELECT id FROM servers WHERE id = ? AND game_id = ?",
    args: [serverId, gameId],
  });
  if (!srv.rows[0]) {
    return NextResponse.json({ error: "Seçilen sunucu bu oyuna ait değil." }, { status: 400 });
  }

  const quote = await upsertQuote({
    sellerId: session.uid,
    gameId,
    serverId,
    buyPrice: Math.round(buyPrice * 100) / 100,
    sellPrice: Math.round(sellPrice * 100) / 100,
    stock,
    note,
  });
  return NextResponse.json(quote);
}

export async function DELETE(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const url = new URL(req.url);
  const gameId = url.searchParams.get("gameId") || "";
  const serverId = url.searchParams.get("serverId") || "";
  if (!gameId || !serverId) {
    return NextResponse.json({ error: "gameId ve serverId gerekli." }, { status: 400 });
  }
  await deleteQuote(session.uid, gameId, serverId);
  return NextResponse.json({ ok: true });
}
