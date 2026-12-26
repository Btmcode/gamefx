import type { Metadata } from "next";
import ExchangeTerminal from "@/components/ExchangeTerminal";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Borsa Terminali",
  description:
    "Oyun ürünleri için TradingView tarzı canlı borsa: GB, CS2 item, PUBG UC, LoL RP ve Valorant VP — mum grafiği, emir defteri ve gerçek kullanıcılar arası limit emir eşleşmesi.",
};

export default function ExchangePage() {
  const user = getSession();
  return (
    <main className="mx-auto w-full max-w-[1500px] px-3 py-6 sm:px-4">
      <header className="mb-5">
        <p className="panel-title">Canlı Borsa</p>
        <h1 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
          Borsa <span className="text-brand">Terminali</span>
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          GB, CS2 skinleri, PUBG UC, LoL RP/hesapları ve Valorant VP&apos;leri tek ekranda: mum grafiği,
          emir defteri ve limit emirler. Emirler gerçek kullanıcılarla eşleşir; her eşleşme USDT takas
          siparişine dönüşür.
        </p>
      </header>
      <ExchangeTerminal loggedIn={!!user} />
    </main>
  );
}
