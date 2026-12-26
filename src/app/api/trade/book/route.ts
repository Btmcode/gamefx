import { NextResponse } from "next/server";
import { getOrderBook } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") || "";
  const product = url.searchParams.get("product") || "";
  if (!game || !product) {
    return NextResponse.json({ error: "game ve product gerekli." }, { status: 400 });
  }
  const book = await getOrderBook(game, product);
  return NextResponse.json(book);
}
