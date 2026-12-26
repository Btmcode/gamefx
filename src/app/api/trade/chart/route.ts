import { NextResponse } from "next/server";
import { getTradesForChart, listQuoteHistory } from "@/lib/db";

export const dynamic = "force-dynamic";

/* Grafik verisi: gerçekleşen işlemler (mumlar) + kaynak fiyat geçmişi ( çizgi yedeği).
   İkisi de gerçek kayıtlardan gelir; sentetik/simülasyon veri üretilmez. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") || "";
  const product = url.searchParams.get("product") || "";
  if (!game || !product) {
    return NextResponse.json({ error: "game ve product gerekli." }, { status: 400 });
  }
  const [trades, sourcePoints] = await Promise.all([
    getTradesForChart(game, product, 1000),
    listQuoteHistory(game, product, 600),
  ]);
  return NextResponse.json({ trades, sourcePoints });
}
