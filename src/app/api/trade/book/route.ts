import { NextResponse } from "next/server";
import { getOrderBook, listSourceQuotes } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const game = url.searchParams.get("game") || "";
  const product = url.searchParams.get("product") || "";
  if (!game || !product) {
    return NextResponse.json({ error: "game ve product gerekli." }, { status: 400 });
  }
  const book = await getOrderBook(game, product);

  /* GB çiftleri için kaynak en iyi alış/satış (varsa) */
  let sourceBest: { buy: number | null; sell: number | null } | null = null;
  if (product.startsWith("GB:")) {
    const serverName = product.slice(3);
    const rows = (await listSourceQuotes()).filter(
      (q) => q.gameSlug === game && q.serverName === serverName
    );
    if (rows.length) {
      const buys = rows.map((r) => r.buyPrice).filter((v): v is number => v != null);
      const sells = rows.map((r) => r.sellPrice).filter((v): v is number => v != null);
      sourceBest = {
        buy: buys.length ? Math.max(...buys) : null,
        sell: sells.length ? Math.min(...sells) : null,
      };
    }
  }

  return NextResponse.json({ ...book, sourceBest });
}
