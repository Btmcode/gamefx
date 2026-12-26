import { NextResponse } from "next/server";
import { verifySellerByEmail } from "@/lib/db";
import { getSession, isAdminEmail } from "@/lib/auth";

export const dynamic = "force-dynamic";

/* Satıcı doğrulama: yalnızca ADMIN_EMAILS listesindeki hesaplar. */
export async function POST(req: Request) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  if (!isAdminEmail(session.email)) return NextResponse.json({ error: "Yetkisiz." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Geçerli bir e-posta girin." }, { status: 400 });
  }

  const ok = await verifySellerByEmail(email);
  if (!ok) return NextResponse.json({ error: "Bu e-postayla kayıtlı kullanıcı bulunamadı." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
