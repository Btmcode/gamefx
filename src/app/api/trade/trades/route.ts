import { NextResponse } from "next/server";
import { listRecentTrades } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") || "";
  const product = url.searchParams.get("product") || "";
  const limitRaw = parseInt(url.searchParams.get("limit") || "40", 10);
  const limit = isFinite(limitRaw) ? Math.min(200, Math.max(1, limitRaw)) : 40;
  if (!game || !product) {
    return NextResponse.json({ error: "game ve product gerekli." }, { status: 400 });
  }
  const trades = await listRecentTrades(game, product, limit);
  return NextResponse.json(trades);
}
