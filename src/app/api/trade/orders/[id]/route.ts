import { NextResponse } from "next/server";
import { getTradeOrderById, cancelTradeOrder } from "@/lib/db";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });

  const existing = await getTradeOrderById(params.id);
  if (!existing) return NextResponse.json({ error: "Emir bulunamadı." }, { status: 404 });
  if (existing.userId !== session.uid) {
    return NextResponse.json({ error: "Bu emir size ait değil." }, { status: 403 });
  }
  if (existing.status === "FILLED" || existing.status === "CANCELLED") {
    return NextResponse.json({ error: "Bu emir iptal edilemez." }, { status: 400 });
  }

  const updated = await cancelTradeOrder(params.id, session.uid);
  return NextResponse.json(updated);
}
