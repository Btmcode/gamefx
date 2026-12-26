"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/siparisler";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Giriş başarısız.");
      } else {
        router.push(next);
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-edge bg-bg px-3 py-2.5 text-white placeholder:text-muted focus:border-brand focus:outline-none";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-300">E-posta</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ornek@mail.com"
          className={inputCls}
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-slate-300">Şifre</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className={inputCls}
        />
      </div>
      {error && (
        <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-brand py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
      >
        {busy ? "Giriş yapılıyor..." : "Giriş Yap"}
      </button>
      <p className="text-center text-sm text-muted">
        Hesabınız yok mu?{" "}
        <Link href="/kayit" className="text-brand hover:underline">
          Kayıt ol
        </Link>
      </p>
      <div className="rounded-lg border border-edge bg-bg px-3 py-2 text-center text-xs text-muted">
        Demo hesaplar (şifre: <span className="font-mono text-slate-200">demo1234</span>)
        <br />
        Alıcı: <span className="font-mono text-slate-200">gamefx_demo@gamefx.io</span>
        <br />
        Satıcı: <span className="font-mono text-slate-200">altinpazar@gamefx.io</span>
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md pt-10">
      <h1 className="mb-6 text-center text-2xl font-black">Giriş Yap</h1>
      <div className="rounded-2xl border border-edge bg-panel p-6">
        <Suspense fallback={<p className="text-center text-muted">Yükleniyor...</p>}>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
