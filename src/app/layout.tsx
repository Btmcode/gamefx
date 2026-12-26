import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = {
  title: "GameFX — Online Oyun Borsası",
  description:
    "Knight Online ve Rise Online item/GB borsası simülasyonu. Canlı fiyatlar, grafikler ve portföy takibi.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = getSession();
  return (
    <html lang="tr">
      <body>
        <Header user={session ? { name: session.name, email: session.email } : null} />
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-6">{children}</main>
        <footer className="border-t border-edge py-6 text-center text-xs text-muted">
          GameFX bir eğitim/simülasyon projesidir. Enucuzgb.com tersine mühendislik
          analiziyle türetilmiştir; gerçek oyun şirketleriyle bağlantılı değildir.
        </footer>
      </body>
    </html>
  );
}
