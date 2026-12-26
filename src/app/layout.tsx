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
        <Header user={session ? { uid: session.uid, name: session.name, email: session.email } : null} />
        <main className="mx-auto max-w-7xl px-4 pb-16 pt-6">{children}</main>
        <footer className="border-t border-edge py-6 text-center text-xs leading-relaxed text-muted">
          GameFX oyuncular arası bir pazar yeridir; alışverişler alıcı ve satıcı arasında
          gerçekleşir. Teslim almadan önce satıcıyla mesajlaşarak teyit edin, kişisel
          bilgilerinizi paylaşmayın.
          <span className="mx-1">·</span>
          Enucuzgb.com tersine mühendislik analiziyle türetilmiştir; oyun şirketleriyle bağlantılı değildir.
        </footer>
      </body>
    </html>
  );
}
