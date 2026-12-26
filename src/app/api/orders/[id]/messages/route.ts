import { NextResponse } from "next/server";
import { getOrderById, addMessage } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  }
  const order = await getOrderById(params.id);
  if (!order) {
    return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });
  }
  if (order.buyerId !== session.uid && order.sellerId !== session.uid) {
    return NextResponse.json({ error: "Bu siparişe erişim hakkınız yok." }, { status: 403 });
  }
  if (order.status === "CANCELLED") {
    return NextResponse.json({ error: "İptal edilmiş siparişte mesajlaşılamaz." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const text = typeof body?.body === "string" ? body.body.trim() : "";
  if (!text || text.length > 1000) {
    return NextResponse.json({ error: "Mesaj 1-1000 karakter arası olmalı." }, { status: 400 });
  }

  const message = await addMessage(order.id, session.uid, text);
  return NextResponse.json(message, { status: 201 });
}
