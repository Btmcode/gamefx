import { NextResponse } from "next/server";
import { listAssets } from "@/lib/db";
import { tickIfDue } from "@/lib/simulation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  tickIfDue();

  const url = new URL(req.url);
  const game = url.searchParams.get("game") || undefined;
  const server = url.searchParams.get("server") || undefined;
  const kind = url.searchParams.get("kind") || undefined;
  const q = (url.searchParams.get("q") || "").toLowerCase();

  let assets = listAssets({ gameSlug: game, serverName: server, kind });
  if (q) {
    assets = assets.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.symbol.toLowerCase().includes(q) ||
        a.serverName.toLowerCase().includes(q)
    );
  }

  const data = assets.map((a) => ({
    id: a.id,
    symbol: a.symbol,
    name: a.name,
    kind: a.kind,
    icon: a.icon,
    price: a.price,
    prevPrice: a.prevPrice,
    basePrice: a.basePrice,
    change: a.basePrice ? ((a.price - a.basePrice) / a.basePrice) * 100 : 0,
    tickChange: a.prevPrice ? ((a.price - a.prevPrice) / a.prevPrice) * 100 : 0,
    volume: a.volume,
    game: { slug: a.gameSlug, name: a.gameName, short: a.gameShort, color: a.gameColor },
    server: a.serverName,
  }));

  return NextResponse.json(data);
}
