"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function FavoriteButton({
  listingId,
  initialFavorite,
  loggedIn,
}: {
  listingId: string;
  initialFavorite: boolean;
  loggedIn: boolean;
}) {
  const router = useRouter();
  const [fav, setFav] = useState(initialFavorite);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!loggedIn) {
      router.push("/giris?next=/pazar");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      if (res.ok) {
        const data = await res.json();
        setFav(!!data.favorite);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      title={fav ? "Favorilerden çıkar" : "Favorilere ekle"}
      className={`flex h-8 w-8 items-center justify-center rounded-full border transition disabled:opacity-50 ${
        fav
          ? "border-down/50 bg-down/15 text-down"
          : "border-edge bg-bg text-slate-400 hover:text-down"
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={fav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M12 21s-7.5-4.6-10-9C.4 8.6 2.3 5 5.7 5c2 0 3.4 1.1 4.3 2.4h4C15 6.1 16.4 5 18.3 5c3.4 0 5.3 3.6 3.7 7-2.5 4.4-10 9-10 9z" transform="scale(0.92) translate(1,1)" />
      </svg>
    </button>
  );
}
