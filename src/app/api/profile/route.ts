import { NextResponse } from "next/server";
import { getUserById, updateUserProfile } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { validateUsdtAddress, USDT_NETWORKS } from "@/lib/usdt";

export const dynamic = "force-dynamic";

function publicProfile(user: Awaited<ReturnType<typeof getUserById>>) {
  if (!user) return null;
  const { passwordHash: _hidden, ...rest } = user;
  return rest;
}

export async function GET() {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });
  const user = await getUserById(session.uid);
  if (!user) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  return NextResponse.json(publicProfile(user));
}

export async function PATCH(req: Request) {
  const session = getSession();
  if (!session) return NextResponse.json({ error: "Giriş gerekli." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const fields: Parameters<typeof updateUserProfile>[1] = {};

  if (typeof body?.name === "string" && body.name.trim()) {
    fields.name = body.name.trim().slice(0, 60);
  }
  if ("discord" in (body ?? {})) fields.discord = typeof body.discord === "string" && body.discord.trim() ? body.discord.trim().slice(0, 60) : null;
  if ("whatsapp" in (body ?? {})) fields.whatsapp = typeof body.whatsapp === "string" && body.whatsapp.trim() ? body.whatsapp.trim().slice(0, 32) : null;
  if ("city" in (body ?? {})) fields.city = typeof body.city === "string" && body.city.trim() ? body.city.trim().slice(0, 40) : null;

  /* USDT cüzdan: boş gönderilirse adres kaldırılır */
  if ("usdtAddress" in (body ?? {})) {
    const addr = typeof body.usdtAddress === "string" ? body.usdtAddress.trim() : "";
    const net = typeof body.usdtNetwork === "string" && body.usdtNetwork.trim()
      ? body.usdtNetwork.trim().toUpperCase()
      : "TRC20";
    if (!addr) {
      fields.usdtAddress = null;
      fields.usdtNetwork = net;
    } else {
      if (!(USDT_NETWORKS as readonly string[]).includes(net)) {
        return NextResponse.json({ error: "Geçersiz USDT ağı." }, { status: 400 });
      }
      if (!validateUsdtAddress(addr, net)) {
        return NextResponse.json({ error: `${net} ağı için geçersiz USDT adresi.` }, { status: 400 });
      }
      fields.usdtAddress = addr;
      fields.usdtNetwork = net;
    }
  }

  const user = await updateUserProfile(session.uid, fields);
  if (!user) return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
  return NextResponse.json(publicProfile(user));
}
