import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { consumePasswordReset, setUserPasswordByEmail } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!token) {
    return NextResponse.json({ error: "Sıfırlama bağlantısı eksik." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Şifre en az 6 karakter olmalı." }, { status: 400 });
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const email = await consumePasswordReset(tokenHash);
  if (!email) {
    return NextResponse.json(
      { error: "Bağlantı geçersiz veya süresi dolmuş. Yeni bir sıfırlama isteyin." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await setUserPasswordByEmail(email, passwordHash);
  return NextResponse.json({ ok: true });
}
