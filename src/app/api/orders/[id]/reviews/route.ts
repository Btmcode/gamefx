import { NextResponse } from "next/server";
import { getOrderById, getReviewForOrder, createReview } from "@/lib/db";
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
  if (order.buyerId !== session.uid) {
    return NextResponse.json({ error: "Yalnızca alıcı puan verebilir." }, { status: 403 });
  }
  if (order.status !== "COMPLETED") {
    return NextResponse.json({ error: "Puan vermek için siparişin tamamlanmış olması gerekir." }, { status: 400 });
  }
  if (await getReviewForOrder(order.id)) {
    return NextResponse.json({ error: "Bu sipariş için zaten puan verdiniz." }, { status: 400 });
  }

  const body = await req.json().catch(() => null);
  const rating = Number(body?.rating);
  const comment =
    typeof body?.comment === "string" && body.comment.trim() ? body.comment.trim().slice(0, 500) : null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "Puan 1-5 arası olmalı." }, { status: 400 });
  }

  await createReview({ orderId: order.id, buyerId: session.uid, sellerId: order.sellerId, rating, comment });
  return NextResponse.json({ ok: true, rating }, { status: 201 });
}
