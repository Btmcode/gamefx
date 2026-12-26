"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [discord, setDiscord] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [city, setCity] = useState("");
  const [usdtAddress, setUsdtAddress] = useState("");
  const [usdtNetwork, setUsdtNetwork] = useState("TRC20");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          discord: discord.trim() || undefined,
          whatsapp: whatsapp.trim() || undefined,
          city: city.trim() || undefined,
          usdtAddress: usdtAddress.trim() || undefined,
          usdtNetwork,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kayıt başarısız.");
      } else {
        router.push("/ilanlarim");
        router.refresh();
      }
    } catch {
      setError("Ağ hatası oluştu.");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "input-gfx";

  return (
    <div className="relative mx-auto max-w-md pt-12">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-96 -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />
      <h1 className="relative mb-2 text-center text-3xl font-black tracking-tight">Aramıza katıl</h1>
      <p className="relative mb-6 text-center text-sm text-muted">
        Hesabını oluştur, ilan vermeye ve alışverişe başla.
      </p>
      <div className="card-gfx relative p-6 sm:p-8">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-300">Kullanıcı adı</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Oyuncu adı"
              className={inputCls}
            />
          </div>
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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 6 karakter"
              className={inputCls}
            />
          </div>
          <div className="border-t border-edge pt-4">
            <p className="mb-3 text-xs text-muted">
              İletişim bilgileri (isteğe bağlı) — ilanlarınızda alıcılara görünür, güven artırır.
            </p>
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Discord kullanıcı adı</label>
                <input
                  type="text"
                  value={discord}
                  onChange={(e) => setDiscord(e.target.value)}
                  placeholder="kullanici.adi"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">WhatsApp numarası</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="05xx xxx xx xx"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">Şehir</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="İstanbul"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">
                  USDT cüzdan adresi (satıcı olacaksanız — isteğe bağlı)
                </label>
                <input
                  type="text"
                  value={usdtAddress}
                  onChange={(e) => setUsdtAddress(e.target.value)}
                  placeholder={usdtNetwork === "TRC20" ? "T..." : "0x..."}
                  className={`${inputCls} font-mono text-sm`}
                  spellCheck={false}
                />
                <p className="mt-1 text-[11px] text-muted">
                  Alıcılar ödemeyi bu adrese yapar. Sonradan profilden de ekleyebilirsiniz.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-300">USDT ağı</label>
                <select
                  value={usdtNetwork}
                  onChange={(e) => setUsdtNetwork(e.target.value)}
                  className={inputCls}
                >
                  <option value="TRC20">TRC20 (önerilen, düşük ücret)</option>
                  <option value="BEP20">BEP20 (BNB Chain)</option>
                  <option value="ERC20">ERC20 (Ethereum)</option>
                </select>
              </div>
            </div>
          </div>
          {error && (
            <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="btn-gold w-full py-3"
          >
            {busy ? "Hesap oluşturuluyor..." : "Hesabı Oluştur"}
          </button>
          <p className="text-center text-sm text-muted">
            Zaten hesabınız var mı?{" "}
            <Link href="/giris" className="text-brand hover:underline">
              Giriş yap
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
