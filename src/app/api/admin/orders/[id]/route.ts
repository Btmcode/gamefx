import { NextResponse } from "next/server";
import {
  getOrderById,
  cancelOrderWithRevert,
  completeOrder,
  setEscrowReleaseTx,
} from "@/lib/db";
import { getSession, isAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

/* Moderasyon: yalnızca ADMIN_EMAILS listesindeki hesaplar. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  if (!isAdminEmail(session.email)) return NextResponse.json({ error: "Yetkisiz." }, { status: 403 });

  const order = await getOrderById(params.id);
  if (!order) return NextResponse.json({ error: "Sipariş bulunamadı." }, { status: 404 });

  const body = await req.json().catch(() => null);
  const action = body?.action as string | undefined;
  const fail = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

  if (action === "refund_buyer") {
    /* Uyuşmazlığı alıcı lehine çözer: sipariş iptal + borsa bakiyesi geri yazılır. */
    if (order.status !== "DISPUTED") return fail("Yalnızca uyuşmazlıktaki sipariş alıcı lehine kapatılabilir.");
    await cancelOrderWithRevert(order);
  } else if (action === "release_seller") {
    /* Uyuşmazlığı satıcı lehine çözer: sipariş tamamlanır (emanet ödemesi sırasına girer). */
    if (order.status !== "DISPUTED") return fail("Yalnızca uyuşmazlıktaki sipariş satıcı lehine kapatılabilir.");
    await completeOrder(order.id);
  } else if (action === "mark_paid") {
    /* Emanet fonunun satıcıya (veya hak sahibine) gönderildiği tx ile işaretlenir. */
    const txHash = typeof body?.txHash === "string" ? body.txHash.trim() : "";
    if (!/^[A-Za-z0-9]{16,128}$/.test(txHash)) return fail("Geçerli bir tx hash girin.");
    if (!order.escrowVerified) return fail("Bu siparişte zincir doğrulaması yok; emanet ödemesi gerekmiyor.");
    if (order.escrowReleaseTx) return fail("Emanet ödemesi zaten işaretlenmiş.");
    await setEscrowReleaseTx(order.id, txHash);
  } else {
    return fail("Geçersiz işlem.");
  }

  return NextResponse.json(await getOrderById(order.id));
}
