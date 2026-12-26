import { cookies } from "next/headers";
import crypto from "crypto";

const SECRET = process.env.APP_SECRET || "gamefx-dev-secret-change-me-please";

export type SessionPayload = { uid: string; name: string; email: string };

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 gün

function b64url(buf: Buffer): string {
  return buf.toString("base64url");
}

export function signSession(payload: SessionPayload): string {
  const body = b64url(Buffer.from(JSON.stringify(payload)));
  const sig = crypto.createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto
    .createHmac("sha256", SECRET)
    .update(body)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload.uid) return null;
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

export function getSession(): SessionPayload | null {
  const c = cookies().get(SESSION_COOKIE);
  return verifySession(c?.value);
}

/* Yönetim yetkisi: ADMIN_EMAILS env listesindeki e-postalar (virgülle ayrılır). */
export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export function isAdminUser(): boolean {
  const s = getSession();
  return !!s && isAdminEmail(s.email);
}
