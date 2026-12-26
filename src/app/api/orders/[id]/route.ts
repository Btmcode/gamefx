import { NextResponse } from "next/server";
import {
  getOrderById,
  getListingById,
  listMessages,
  getReviewForOrder,
  setOrderStatus,
  completeOrder,
  reportOrderPayment,
  confirmOrderPayment,
  cancelOrderWithRevert,
  findOrderIdByTxHash,
  markOrderEscrowVerified,
} from "@/lib/db";
import { escrowConfig, verifyEscrowDeposit, computeFee, type FeeKind } from "@/lib/escrow";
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
  const escrow = escrowConfig();
  return NextResponse.json({
    order,
    listing,
    messages,
    review,
    escrow: { enabled: escrow.enabled, address: escrow.address, network: escrow.network },
  });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });

  const { order, error } = await loadParticipant(params.id, session.uid);
  if (error || !order) return error;

  const body = await req.json().catch(() => null);
  const isSeller = order.sellerId === session.uid;
  const isBuyer = order.buyerId === session.uid;

  const fail = (msg: string) => NextResponse.json({ error: msg }, { status: 400 });

  /*
   * Emanet durum makinesi (v2):
   * PENDING →(satıcı kabul)→ ACCEPTED →(alıcı ödeme bildir)→ PAID
   * →(satıcı ödeme onay)→ DELIVERING →(satıcı teslim bildir)→ DELIVERED
   * →(alıcı teslim onayı / 3 gün)→ COMPLETED
   * İptal: PENDING/ACCEPTED'da taraflar; uyuşmazlık DELIVERING/DELIVERED'de açılır,
   * satıcının iade kabulüyle CANCELLED (borsa bakiyesi geri yazılır).
   */
  const action = body?.action as string | undefined;

  const done = async () => NextResponse.json(await getOrderById(order.id));

  if (action === "report_payment") {
    if (!isBuyer) return NextResponse.json({ error: "Yalnızca alıcı ödeme bildirebilir." }, { status: 403 });
    if (order.status !== "ACCEPTED") {
      return fail(
        order.status === "PENDING"
          ? "Satıcı siparişi henüz kabul etmedi. Kabul onayı gelmeden ödeme yapmayın."
          : "Bu siparişe ödeme bildirilemez."
      );
    }
    const txHash = typeof body?.txHash === "string" ? body.txHash.trim() : "";
    if (!/^[A-Za-z0-9]{16,128}$/.test(txHash)) {
      return fail("Geçerli bir tx hash girin (16-128 karakter).");
    }
    const escrow = escrowConfig();
    if (escrow.enabled) {
      /* Gerçek emanet: fon platform adresine geldi mi zincirden doğrula. */
      const usedBy = await findOrderIdByTxHash(txHash);
      if (usedBy && usedBy !== order.id) {
        return fail("Bu tx hash başka bir siparişte kullanılmış. Ödemeyi bu sipariş için tekrar göndermeyin; destekle görüşün.");
      }
      const res = await verifyEscrowDeposit({ txHash, expectedUsdt: order.usdtAmount });
      if (!res.ok) {
        return NextResponse.json(
          { error: res.message },
          { status: res.reason === "api_error" ? 502 : 400 }
        );
      }
      /* Platform ücreti: para birimi %5, eşya/hesap %10 (env ile ayarlanır). */
      let feeKind: FeeKind = "item";
      if (order.listingId) {
        const l = await getListingById(order.listingId);
        if (l && (l.category === "GB" || l.category === "KC" || l.category === "CURRENCY")) {
          feeKind = "money";
        }
      } else if (order.productKey) {
        const pk = order.productKey.toUpperCase();
        if (pk.startsWith("GB:") || pk.includes(" UC ") || pk.endsWith(" UC") || pk.includes(" RP ") || pk.endsWith(" RP") || pk.includes(" VP ") || pk.endsWith(" VP")) {
          feeKind = "money";
        }
      }
      const fee = computeFee(feeKind, res.amountUsdt);
      await reportOrderPayment(order.id, txHash);
      await markOrderEscrowVerified(order.id, res.amountUsdt, fee.feeUsdt, fee.payoutUsdt, fee.rate);
      return done();
    }
    if (!order.payAddress) return fail("Satıcının USDT cüzdan adresi tanımlı değil. Satıcıyla mesajlaşarak ödeme detayını netleştirin.");
    await reportOrderPayment(order.id, txHash);
    return done();
  }

  if (action === "confirm_payment") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı ödemeyi onaylayabilir." }, { status: 403 });
    if (order.status !== "PAID" && order.status !== "ACCEPTED") return fail("Ödeme bildirimi yok veya sipariş uygun durumda değil.");
    if (!order.txHash) return fail("Önce alıcının ödeme bildirimi (tx hash) gerekli.");
    if (order.paymentConfirmed) return fail("Ödeme zaten onaylanmış.");
    await confirmOrderPayment(order.id);
    return done();
  }

  if (action === "mark_delivered") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı teslimi bildirebilir." }, { status: 403 });
    if (order.status !== "DELIVERING") return fail("Teslim, ödeme onayından sonra bildirilebilir.");
    await setOrderStatus(order.id, "DELIVERED");
    return done();
  }

  if (action === "confirm_receipt") {
    if (!isBuyer) return NextResponse.json({ error: "Yalnızca alıcı teslimi onaylayabilir." }, { status: 403 });
    if (order.status !== "DELIVERED") return fail("Teslim bildirimi henüz yok.");
    await completeOrder(order.id);
    return done();
  }

  if (action === "open_dispute") {
    if (order.status !== "DELIVERING" && order.status !== "DELIVERED") {
      return fail("Uyuşmazlık yalnızca ödeme onayından sonra açılabilir.");
    }
    await setOrderStatus(order.id, "DISPUTED");
    return done();
  }

  if (action === "resolve_refund") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı iade kabul edebilir." }, { status: 403 });
    if (order.status !== "DISPUTED") return fail("Aktif uyuşmazlık yok.");
    await cancelOrderWithRevert(order);
    return done();
  }

  if (action === "withdraw_dispute") {
    if (!isBuyer) return NextResponse.json({ error: "Yalnızca alıcı şikayeti geri çekebilir." }, { status: 403 });
    if (order.status !== "DISPUTED") return fail("Aktif uyuşmazlık yok.");
    await setOrderStatus(order.id, "DELIVERED");
    return done();
  }

  /* --- Eski durum aksiyonları (geriye uyumlu köprü) --- */
  const next = body?.status as string;

  if (next === "ACCEPTED") {
    if (!isSeller) return NextResponse.json({ error: "Yalnızca satıcı onaylayabilir." }, { status: 403 });
    if (order.status !== "PENDING") return fail("Sipariş onaylanamaz durumda.");
    await setOrderStatus(order.id, "ACCEPTED");
  } else if (next === "COMPLETED") {
    /* Eski "teslimi tamamla" çağrısı: aşamaya göre doğru aksiyona çevir */
    if (isSeller && order.status === "DELIVERING") {
      await setOrderStatus(order.id, "DELIVERED");
    } else if (isBuyer && order.status === "DELIVERED") {
      await completeOrder(order.id);
    } else {
      return fail("Sipariş bu aşamada tamamlanamaz. Önce ödeme ve teslim adımları tamamlanmalıdır.");
    }
  } else if (next === "CANCELLED") {
    if (isSeller && (order.status === "PENDING" || order.status === "ACCEPTED")) {
      await cancelOrderWithRevert(order);
    } else if (isBuyer && (order.status === "PENDING" || order.status === "ACCEPTED")) {
      await cancelOrderWithRevert(order);
    } else {
      return fail("Sipariş iptal edilemez durumda.");
    }
  } else {
    return fail("Geçersiz durum.");
  }

  return done();
}
