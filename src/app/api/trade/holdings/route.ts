import { NextResponse } from "next/server";
import { listHoldings } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  const holdings = await listHoldings(session.uid);
  return NextResponse.json(holdings);
}
