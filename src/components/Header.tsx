"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Header({
  user,
}: {
  user: { uid: string; name: string; email: string } | null;
}) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const linkCls =
    "rounded-md px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-panel hover:text-white whitespace-nowrap";

  return (
    <header className="sticky top-0 z-40 border-b border-edge bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-black text-bg">
              G
            </span>
            <span className="text-lg font-bold tracking-tight">
              Game<span className="text-brand">FX</span>
            </span>
            <span className="hidden rounded-full border border-edge px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted lg:inline">
              Oyun Pazarı
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/pazar" className={linkCls}>
              Pazar
            </Link>
            <Link href="/borsa" className={linkCls}>
              GB Borsası
            </Link>
            <Link href="/borsa-terminali" className={linkCls}>
              Borsa Terminali
            </Link>
            <Link href="/canli-pazar" className={linkCls}>
              Canlı Pazar
            </Link>
            {user && (
              <>
                <Link href="/siparisler" className={linkCls}>
                  Siparişlerim
                </Link>
                <Link href="/ilanlarim" className={linkCls}>
                  İlanlarım
                </Link>
                <Link href="/favoriler" className={linkCls}>
                  Favorilerim
                </Link>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={user ? "/ilan-ver" : "/giris?next=/ilan-ver"}
            className="rounded-md bg-brand px-3.5 py-1.5 text-sm font-semibold text-bg transition hover:brightness-110"
          >
            + İlan Ver
          </Link>
          {user ? (
            <>
              <Link
                href="/profil"
                className="hidden text-sm text-slate-300 hover:text-white md:inline"
                title="Profilim ve USDT cüzdanım"
              >
                <span className="font-semibold">{user.name}</span>
              </Link>
              <button
                onClick={logout}
                className="rounded-md border border-edge px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-panel hover:text-white"
              >
                Çıkış
              </button>
            </>
          ) : (
            <>
              <Link href="/giris" className={linkCls}>
                Giriş Yap
              </Link>
              <Link
                href="/kayit"
                className="rounded-md border border-edge px-3 py-1.5 text-sm font-medium text-white transition hover:bg-panel"
              >
                Kayıt Ol
              </Link>
            </>
          )}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t border-edge px-4 py-1.5 md:hidden">
        <Link href="/pazar" className={linkCls}>Pazar</Link>
        <Link href="/borsa" className={linkCls}>GB Borsası</Link>
        <Link href="/borsa-terminali" className={linkCls}>Borsa Terminali</Link>
        <Link href="/canli-pazar" className={linkCls}>Canlı Pazar</Link>
        {user && (
          <>
            <Link href="/siparisler" className={linkCls}>Siparişlerim</Link>
            <Link href="/ilanlarim" className={linkCls}>İlanlarım</Link>
            <Link href="/favoriler" className={linkCls}>Favorilerim</Link>
            <Link href="/profil" className={linkCls}>Profilim</Link>
          </>
        )}
      </nav>
    </header>
  );
}
