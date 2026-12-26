"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Logo from "@/components/Logo";

export default function Header({
  user,
  isAdmin,
}: {
  user: { uid: string; name: string; email: string } | null;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const nav = [
    { href: "/pazar", label: "Pazar" },
    { href: "/borsa", label: "GB Piyasa" },
    { href: "/borsa-terminali", label: "Borsa Terminali" },
    ...(user
      ? [
          { href: "/siparisler", label: "Siparişlerim" },
          { href: "/ilanlarim", label: "İlanlarım" },
          { href: "/favoriler", label: "Favorilerim" },
          ...(isAdmin ? [{ href: "/admin", label: "Admin" }] : []),
        ]
      : []),
  ];

  const initials = user
    ? user.name
        .split(/\s+/)
        .map((w) => w[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const linkCls = (href: string) =>
    `rounded-lg px-3 py-1.5 text-sm font-medium transition whitespace-nowrap ${
      pathname === href || pathname.startsWith(href + "/")
        ? "bg-brand/15 text-brand"
        : "text-slate-300 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-7">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className={linkCls(n.href)}>
                {n.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={user ? "/ilan-ver" : "/giris?next=/ilan-ver"}
            className="hidden rounded-xl bg-brand px-3.5 py-2 text-sm font-bold text-[#171207] shadow-[0_4px_16px_rgba(233,185,75,0.25)] transition hover:brightness-110 sm:inline-flex"
          >
            + İlan Ver
          </Link>
          {user ? (
            <>
              <Link
                href="/profil"
                className="flex items-center gap-2 rounded-xl border border-edge bg-panel py-1.5 pl-1.5 pr-3 transition hover:border-slate-500"
                title="Profilim ve USDT cüzdanım"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/20 text-xs font-bold text-brand">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate text-sm font-semibold text-slate-200 md:inline">
                  {user.name}
                </span>
              </Link>
              <button
                onClick={logout}
                className="rounded-xl border border-edge px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-panel2 hover:text-white"
              >
                Çıkış
              </button>
            </>
          ) : (
            <>
              <Link
                href="/giris"
                className="hidden rounded-xl px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white sm:inline"
              >
                Giriş Yap
              </Link>
              <Link
                href="/kayit"
                className="rounded-xl border border-edge px-3.5 py-2 text-sm font-semibold text-white transition hover:border-brand/60 hover:text-brand"
              >
                Kayıt Ol
              </Link>
            </>
          )}
        </div>
      </div>

      <nav className="flex gap-1 overflow-x-auto border-t border-white/[0.06] px-3 py-1.5 lg:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className={linkCls(n.href)}>
            {n.label}
          </Link>
        ))}
        <Link href={user ? "/ilan-ver" : "/giris?next=/ilan-ver"} className="rounded-lg bg-brand px-3 py-1.5 text-sm font-bold text-[#171207] sm:hidden">
          + İlan Ver
        </Link>
      </nav>
    </header>
  );
}
