import { NextResponse } from "next/server";
import { listGamesWithServers, getInstrumentStats, listSourceQuotes } from "@/lib/db";

export const dynamic = "force-dynamic";

interface InstrumentDef {
  gameSlug: string;
  productKey: string;
  productName: string;
  type: "GB" | "ITEM" | "CURRENCY" | "ACCOUNT";
  unit: string;
}

/* GB dışı ürün kataloğu (seed ile bire bir aynı anahtarlar) */
const CATALOG: InstrumentDef[] = [
  { gameSlug: "cs2", productKey: "AK-47 | REDLINE", productName: "AK-47 | Redline (Field-Tested)", type: "ITEM", unit: "adet" },
  { gameSlug: "cs2", productKey: "AWP | ASIIMOV", productName: "AWP | Asiimov (Field-Tested)", type: "ITEM", unit: "adet" },
  { gameSlug: "cs2", productKey: "KARAMBIT | DOPPLER", productName: "Karambit | Doppler (Factory New)", type: "ITEM", unit: "adet" },
  { gameSlug: "cs2", productKey: "M4A1-S | HYPER BEAST", productName: "M4A1-S | Hyper Beast (Minimal Wear)", type: "ITEM", unit: "adet" },
  { gameSlug: "cs2", productKey: "SPORT GLOVES | VICE", productName: "Sport Gloves | Vice (Minimal Wear)", type: "ITEM", unit: "adet" },
  { gameSlug: "pubg-mobile", productKey: "UC 60", productName: "PUBG Mobile UC 60", type: "CURRENCY", unit: "paket" },
  { gameSlug: "pubg-mobile", productKey: "UC 325", productName: "PUBG Mobile UC 325", type: "CURRENCY", unit: "paket" },
  { gameSlug: "pubg-mobile", productKey: "UC 660", productName: "PUBG Mobile UC 660", type: "CURRENCY", unit: "paket" },
  { gameSlug: "league-of-legends", productKey: "RP 1380", productName: "LoL RP 1380", type: "CURRENCY", unit: "paket" },
  { gameSlug: "league-of-legends", productKey: "RP 2800", productName: "LoL RP 2800", type: "CURRENCY", unit: "paket" },
  { gameSlug: "league-of-legends", productKey: "LOL HESAP CHALLENGER", productName: "LoL Hesap — Challenger TR", type: "ACCOUNT", unit: "hesap" },
  { gameSlug: "valorant", productKey: "VP 475", productName: "Valorant VP 475", type: "CURRENCY", unit: "paket" },
  { gameSlug: "valorant", productKey: "VP 1000", productName: "Valorant VP 1000", type: "CURRENCY", unit: "paket" },
];

export async function GET() {
  const [games, sourceQuotes] = await Promise.all([listGamesWithServers(), listSourceQuotes()]);
  const gameMeta = new Map(games.map((g) => [g.slug, { name: g.name, short: g.short, color: g.color }]));

  const defs: InstrumentDef[] = [...CATALOG];
  for (const g of games) {
    if (g.slug !== "knight-online" && g.slug !== "rise-online") continue;
    for (const s of g.servers) {
      defs.push({
        gameSlug: g.slug,
        productKey: `GB:${s.name}`,
        productName: `Gold Bar (GB) — ${s.name}`,
        type: "GB",
        unit: "GB",
      });
    }
  }

  const instruments = await Promise.all(
    defs.map(async (d) => {
      const stats = await getInstrumentStats(d.gameSlug, d.productKey);
      let sourceBuy: number | null = null;
      let sourceSell: number | null = null;
      if (d.type === "GB") {
        const serverName = d.productKey.slice(3);
        const freshCutoff = Date.now() - 30 * 60 * 1000;
        const rows = sourceQuotes.filter(
          (q) =>
            q.gameSlug === d.gameSlug &&
            q.serverName === serverName &&
            new Date(q.fetchedAt).getTime() > freshCutoff
        );
        const buys = rows.map((r) => r.buyPrice).filter((v): v is number => v != null);
        const sells = rows.map((r) => r.sellPrice).filter((v): v is number => v != null);
        sourceBuy = buys.length ? Math.max(...buys) : null;
        sourceSell = sells.length ? Math.min(...sells) : null;
      }
      const meta = gameMeta.get(d.gameSlug);
      return {
        ...d,
        gameName: meta?.name ?? d.gameSlug,
        gameShort: meta?.short ?? "",
        gameColor: meta?.color ?? "#f5c518",
        lastPrice: stats.lastPrice ?? sourceSell ?? stats.bestAsk,
        lastAt: stats.lastAt,
        change24hPct: stats.change24hPct,
        trades24h: stats.trades24h,
        volume24h: stats.volume24h,
        bestBid: stats.bestBid ?? sourceBuy,
        bestAsk: stats.bestAsk ?? sourceSell,
        sourceBuy,
        sourceSell,
      };
    })
  );

  return NextResponse.json(instruments);
}
