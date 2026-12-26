import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getUserByEmail, createUser } from "@/lib/db";
import { signSession, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/auth";
import { validateUsdtAddress, USDT_NETWORKS } from "@/lib/usdt";

const opt = (v: unknown, max = 60) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!name || !email || !email.includes("@") || password.length < 6) {
    return NextResponse.json(
      { error: "Ad, geçerli bir e-posta ve en az 6 karakter şifre gerekli." },
      { status: 400 }
    );
  }

  if (await getUserByEmail(email)) {
    return NextResponse.json({ error: "Bu e-posta zaten kayıtlı." }, { status: 409 });
  }

  /* USDT cüzdan adresi (isteğe bağlı, 3. parti firma yok — self-custodial) */
  const usdtAddressRaw = typeof body?.usdtAddress === "string" ? body.usdtAddress.trim() : "";
  const usdtNetworkRaw =
    typeof body?.usdtNetwork === "string" && body.usdtNetwork.trim()
      ? body.usdtNetwork.trim().toUpperCase()
      : "TRC20";
  let usdtAddress: string | null = null;
  let usdtNetwork: string = "TRC20";
  if (usdtAddressRaw) {
    if (!(USDT_NETWORKS as readonly string[]).includes(usdtNetworkRaw)) {
      return NextResponse.json({ error: "Geçersiz USDT ağı." }, { status: 400 });
    }
    if (!validateUsdtAddress(usdtAddressRaw, usdtNetworkRaw)) {
      return NextResponse.json(
        { error: `${usdtNetworkRaw} ağı için geçersiz USDT adresi.` },
        { status: 400 }
      );
    }
    usdtAddress = usdtAddressRaw;
    usdtNetwork = usdtNetworkRaw;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await createUser({
    name,
    email,
    passwordHash,
    discord: opt(body?.discord),
    whatsapp: opt(body?.whatsapp),
    city: opt(body?.city, 40),
    usdtAddress,
    usdtNetwork,
  });

  const token = signSession({ uid: user.id, name: user.name, email: user.email });
  const res = NextResponse.json({ ok: true, user: { name: user.name, email: user.email } });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
