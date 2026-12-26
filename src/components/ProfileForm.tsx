"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UserRow } from "@/lib/db";
import { USDT_NETWORKS, explorerAddressUrl } from "@/lib/usdt";

export default function ProfileForm({ user }: { user: UserRow }) {
  const router = useRouter();
  const [name, setName] = useState(user.name);
  const [discord, setDiscord] = useState(user.discord ?? "");
  const [whatsapp, setWhatsapp] = useState(user.whatsapp ?? "");
  const [city, setCity] = useState(user.city ?? "");
  const [usdtAddress, setUsdtAddress] = useState(user.usdtAddress ?? "");
  const [usdtNetwork, setUsdtNetwork] = useState(user.usdtNetwork || "TRC20");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(false);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          discord: discord.trim(),
          whatsapp: whatsapp.trim(),
          city: city.trim(),
          usdtAddress: usdtAddress.trim(),
          usdtNetwork,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kaydedilemedi.");
      } else {
        setOk(true);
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
  const labelCls = "mb-1 block text-sm font-medium text-slate-300";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-2xl border border-edge bg-panel p-6">
        <h2 className="mb-4 font-bold">Profil Bilgileri</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Kullanıcı adı</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Şehir</label>
            <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="İstanbul" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Discord kullanıcı adı</label>
            <input type="text" value={discord} onChange={(e) => setDiscord(e.target.value)} placeholder="kullanici.adi" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>WhatsApp numarası</label>
            <input type="text" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="05xx xxx xx xx" className={inputCls} />
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-edge bg-panel p-6">
        <h2 className="mb-1 font-bold">USDT Cüzdan Adresi</h2>
        <p className="mb-4 text-xs text-muted">
          Satış yaptığınızda alıcılar ödemeyi bu adrese USDT olarak gönderir. Adresinizi
          yalnızca kendi cüzdanınızla değiştirin; yanlış ağ seçimi fon kaybına yol açar.
          GameFX hiçbir zaman paranızı tutmaz.
        </p>
        <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
          <div>
            <label className={labelCls}>Ağ</label>
            <select
              value={usdtNetwork}
              onChange={(e) => setUsdtNetwork(e.target.value)}
              className={inputCls}
            >
              {USDT_NETWORKS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>USDT adresi</label>
            <input
              type="text"
              value={usdtAddress}
              onChange={(e) => setUsdtAddress(e.target.value)}
              placeholder={usdtNetwork === "TRC20" ? "T..." : "0x..."}
              className={`${inputCls} font-mono text-sm`}
              spellCheck={false}
            />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted">
          {usdtNetwork === "TRC20"
            ? "TRC20: T ile başlayan 34 karakter adres (düşük ücret önerilir)."
            : usdtNetwork === "BEP20"
              ? "BEP20: 0x ile başlayan 42 karakter adres (BNB Chain)."
              : "ERC20: 0x ile başlayan 42 karakter adres (Ethereum)."}
          {" "}Alıcılar ödemeyi yaparken bu adresi görür.
        </p>
        {usdtAddress.trim() && (
          <a
            href={explorerAddressUrl(usdtNetwork, usdtAddress.trim())}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block text-xs text-brand hover:underline"
          >
            Adresi explorer&apos;da önizle ↗
          </a>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">{error}</p>
      )}
      {ok && (
        <p className="rounded-lg border border-up/40 bg-up/10 px-3 py-2 text-sm text-up">
          Profil güncellendi.
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-brand py-2.5 font-bold text-bg transition hover:brightness-110 disabled:opacity-50"
      >
        {busy ? "Kaydediliyor..." : "Kaydet"}
      </button>
    </form>
  );
}
