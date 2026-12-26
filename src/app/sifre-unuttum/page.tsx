"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      setSent(true);
    } catch {
      setSent(true); // hesap varlığına bakılmaksızın aynı mesaj
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative mx-auto max-w-md pt-12">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-96 -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />
      <h1 className="relative mb-2 text-center text-3xl font-black tracking-tight">Şifreni mi unuttun?</h1>
      <p className="relative mb-6 text-center text-sm text-muted">
        E-postanı yaz, sana şifre sıfırlama bağlantısı gönderelim.
      </p>
      <div className="card-gfx relative p-6 sm:p-8">
        {sent ? (
          <div className="space-y-4 text-center">
            <p className="rounded-lg border border-up/40 bg-up/10 px-3 py-3 text-sm text-up">
              Hesap mevcutsa sıfırlama bağlantısı e-postana gönderildi. Bağlantı 1 saat geçerlidir.
            </p>
            <Link href="/giris" className="btn-gold w-full">
              Giriş sayfasına dön
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label-gfx" htmlFor="email">E-posta</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@mail.com"
                className="input-gfx"
              />
            </div>
            <button type="submit" disabled={busy} className="btn-gold w-full py-3">
              {busy ? "Gönderiliyor..." : "Sıfırlama bağlantısı gönder"}
            </button>
            <p className="text-center text-sm text-muted">
              <Link href="/giris" className="text-brand hover:underline">
                Giriş sayfasına dön
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
