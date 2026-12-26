"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Header({
  user,
}: {
  user: { name: string; email: string } | null;
}) {
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/piyasa");
    router.refresh();
  }

  const linkCls =
    "rounded-md px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-panel hover:text-white";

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
            <span className="hidden rounded-full border border-edge px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted sm:inline">
              Borsa Simülasyonu
            </span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            <Link href="/piyasa" className={linkCls}>
              Piyasa
            </Link>
            <Link href="/portfoy" className={linkCls}>
              Portföyüm
            </Link>
            <Link href="/liderlik" className={linkCls}>
              Liderlik
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-edge px-2.5 py-1 text-xs text-muted sm:flex">
            <span className="h-2 w-2 animate-pulse2 rounded-full bg-up" />
            Canlı
          </span>
          {user ? (
            <>
              <span className="hidden text-sm text-slate-300 md:inline">
                Merhaba, <span className="font-semibold text-white">{user.name}</span>
              </span>
              <button
                onClick={logout}
                className="rounded-md border border-edge px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-panel hover:text-white"
              >
                Çıkış Yap
              </button>
            </>
          ) : (
            <>
              <Link href="/giris" className={linkCls}>
                Giriş Yap
              </Link>
              <Link
                href="/kayit"
                className="rounded-md bg-brand px-3.5 py-1.5 text-sm font-semibold text-bg transition hover:brightness-110"
              >
                Kayıt Ol
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
