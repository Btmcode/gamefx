import { NextResponse } from "next/server";
import {
  getOrderById,
  getListingById,
  listMessages,
  getReviewForOrder,
  setOrderStatus,
  completeOrder,
} from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function loadParticipant(id: string, uid: string) {
  const order = await getOrderById(id);
  if (!order) return { order: null, error: NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 }) };
  if (order.buyerId !== uid && order.sellerId !== uid) {
    return { order: null, error: NextResponse.json({ error: "Bu siparişe erişim hakkınız yok." }, { status: 403 }) };
  }
  return { order, error: null };
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });

  const { order, error } = await loadParticipant(params.id, session.uid);
  if (error || !order) return error;

  const [listing, messages, review] = await Promise.all([
    getListingById(order.listingId),
    listMessages(order.id),
    getReviewForOrder(order.id),
  ]);
  return NextResponse.json({ order, listing, messages, review });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });

  const { order, error } = await loadParticipant(params.id, session.uid);
  if (error || !order) return error;

  const body = await req.json().catch(() => null);
  const next = body?.status as string;
  const isSeller = order.sellerId === session.uid;
  const isBuyer = order.buyerId === session.uid;

  const fail = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

  if (next === "ACCEPTED") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı onaylayabilir." }, { status: 403 });
    if (order.status !== "PENDING") return fail("Sipariş onaylanamaz durumda.");
    await setOrderStatus(order.id, "ACCEPTED");
  } else if (next === "COMPLETED") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı teslimi tamamlayabilir." }, { status: 403 });
    if (order.status !== "ACCEPTED") return fail("Önce siparişi onaylamalısınız.");
    await completeOrder(order.id);
  } else if (next === "CANCELLED") {
    if (isSeller && (order.status === "PENDING" || order.status === "ACCEPTED")) {
      await setOrderStatus(order.id, "CANCELLED");
    } else if (isBuyer && order.status === "PENDING") {
      await setOrderStatus(order.id, "CANCELLED");
    } else {
      return fail("Sipariş iptal edilemez durumda.");
    }
  } else {
    return fail("Geçersiz durum.");
  }

  const updated = await getOrderById(order.id);
  return NextResponse.json(updated);
}
