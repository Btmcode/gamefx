import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import Header from "@/components/Header";
import { LogoMark } from "@/components/Logo";
import { getSession, isAdminEmail } from "@/lib/auth";

export const metadata: Metadata = {
  title: "GameFX — Oyun Varlıkları Borsası",
  description:
    "GB, CS2 skinleri, PUBG UC, LoL RP ve Valorant VP için canlı borsa: mum grafiği, emir defteri ve USDT takası ile eşler arası güvenli ticaret.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = getSession();
  const year = new Date().getFullYear();
  return (
    <html lang="tr">
      <body>
        <Header
          user={session ? { uid: session.uid, name: session.name, email: session.email } : null}
          isAdmin={session ? isAdminEmail(session.email) : false}
        />
        <main className="mx-auto w-full max-w-[1440px] px-4 pb-20 pt-6 sm:px-6">{children}</main>
        <footer className="border-t border-white/[0.06] bg-panel/40">
          <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <LogoMark size={30} />
                <span className="text-lg font-extrabold tracking-tight text-white">
                  Game<span className="text-brand">FX</span>
                </span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
                Oyun içi varlıkların eşler arası borsası: GB çiftleri, CS2 skinleri,
                PUBG UC, LoL RP/hesapları ve Valorant VP. Gerçek emir defteri, emanet
                akışı ve USDT takası.
              </p>
              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <span className="h-2 w-2 animate-pulse2 rounded-full bg-up" />
                Piyasa canlı · fiyatlar düzenli aralıklarla güncellenir
              </p>
            </div>
            <nav>
              <p className="panel-title mb-3">Keşfet</p>
              <ul className="space-y-2 text-sm text-slate-300">
                <li><Link href="/borsa-terminali" className="hover:text-brand">Borsa Terminali</Link></li>
                <li><Link href="/borsa" className="hover:text-brand">GB Piyasa</Link></li>
                <li><Link href="/pazar" className="hover:text-brand">Pazar</Link></li>
                <li><Link href="/ilan-ver" className="hover:text-brand">İlan Ver</Link></li>
              </ul>
            </nav>
            <nav>
              <p className="panel-title mb-3">Hesap</p>
              <ul className="space-y-2 text-sm text-slate-300">
                <li><Link href="/siparisler" className="hover:text-brand">Siparişlerim</Link></li>
                <li><Link href="/favoriler" className="hover:text-brand">Favorilerim</Link></li>
                <li><Link href="/profil" className="hover:text-brand">Profil ve Cüzdan</Link></li>
                <li><Link href="/giris" className="hover:text-brand">Giriş Yap</Link></li>
              </ul>
            </nav>
          </div>
          <div className="border-t border-white/[0.06]">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted sm:px-6">
              <span>© {year} GameFX. Tüm hakları saklıdır.</span>
              <span className="max-w-xl">
                GameFX bağımsız bir eşler arası platformdur; oyun yapımcılarıyla bağı yoktur.
                USDT transferleri kullanıcı cüzdanları arasında gerçekleşir.
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
