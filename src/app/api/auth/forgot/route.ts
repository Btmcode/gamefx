import { NextResponse } from "next/server";
import crypto from "crypto";
import { getUserByEmail, createPasswordReset } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/mail";

export const dynamic = "force-dynamic";

/* Şifre sıfırlama isteği: hesap varlığına bakılmaksızın aynı yanıt döner. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const generic = NextResponse.json({ ok: true });
  if (!email || !email.includes("@")) return generic;

  const user = await getUserByEmail(email);
  if (user) {
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    await createPasswordReset(email, tokenHash, expiresAt);
    const base =
      process.env.APP_URL?.trim().replace(/\/$/, "") || new URL(req.url).origin;
    await sendPasswordResetEmail(email, `${base}/sifre-sifirla?token=${token}`);
  }
  return generic;
}
