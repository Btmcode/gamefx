import { NextResponse } from "next/server";
import { listGamesWithServers } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const games = await listGamesWithServers();
  return NextResponse.json(games);
}
