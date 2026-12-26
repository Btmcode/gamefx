import { NextResponse } from "next/server";
import { getListingById, toggleFavorite, listFavorites } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const items = await listFavorites(session.uid);
  return NextResponse.json(items);
}

export async function POST(req: Request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const listingId = typeof body?.listingId === "string" ? body.listingId : "";
  if (!listingId) {
    return NextResponse.json({ error: "listingId gerekli." }, { status: 400 });
  }
  const listing = await getListingById(listingId);
  if (!listing) {
    return NextResponse.json({ error: "İlan bulunamadı." }, { status: 404 });
  }
  const favorite = await toggleFavorite(session.uid, listingId);
  return NextResponse.json({ favorite });
}
