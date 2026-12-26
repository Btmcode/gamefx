import { NextResponse } from "next/server";
import { getListingById, updateListing, deleteListing } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const listing = await getListingById(params.id, true);
  if (!listing) {
    return NextResponse.json({ error: "İlan bulunamadı." }, { status: 404 });
  }
  return NextResponse.json(listing);
}

const EDITABLE = [
  "title", "itemName", "category", "icon", "price", "stock",
  "unitLabel", "description", "contactDiscord", "contactWhatsapp", "status",
] as const;

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const listing = await getListingById(params.id);
  if (!listing) {
    return NextResponse.json({ error: "İlan bulunamadı." }, { status: 404 });
  }
  if (listing.sellerId !== session.uid) {
    return NextResponse.json({ error: "Bu ilan size ait değil." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const fields: Record<string, unknown> = {};
  for (const key of EDITABLE) {
    if (key in body) fields[key] = body[key];
  }
  if ("price" in fields) {
    const p = Number(fields.price);
    if (!isFinite(p) || p <= 0) return NextResponse.json({ error: "Geçerli bir fiyat girin." }, { status: 400 });
    fields.price = Math.round(p * 100) / 100;
  }
  if ("stock" in fields) {
    const s = Number(fields.stock);
    if (!isFinite(s) || s < 0) return NextResponse.json({ error: "Geçerli bir stok girin." }, { status: 400 });
    fields.stock = s;
  }
  if ("status" in fields && !["ACTIVE", "SOLD", "PASSIVE"].includes(String(fields.status))) {
    return NextResponse.json({ error: "Geçersiz durum." }, { status: 400 });
  }

  await updateListing(params.id, fields);
  const updated = await getListingById(params.id);
  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } }
) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const listing = await getListingById(params.id);
  if (!listing) {
    return NextResponse.json({ error: "İlan bulunamadı." }, { status: 404 });
  }
  if (listing.sellerId !== session.uid) {
    return NextResponse.json({ error: "Bu ilan size ait değil." }, { status: 403 });
  }
  await deleteListing(params.id);
  return NextResponse.json({ ok: true });
}
