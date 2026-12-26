import Link from "next/link";
import { redirect } from "next/navigation";
import { listFavorites } from "@/lib/db";
import { getSession } from "@/lib/auth";
import ListingCard from "@/components/ListingCard";

export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const session = getSession();
  if (!session) redirect("/giris?next=/favoriler");

  const items = await listFavorites(session.uid);

  return (
    <div>
      <h1 className="mb-1 text-2xl font-black">Favorilerim</h1>
      <p className="mb-5 text-sm text-muted">{items.length} favori ilan</p>
      {items.length === 0 ? (
        <div className="rounded-xl border border-edge bg-panel p-10 text-center text-muted">
          Henüz favori ilanınız yok.{" "}
          <Link href="/pazar" className="text-brand hover:underline">
            Pazarda keşfet →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((l) => (
            <ListingCard key={l.id} listing={l} loggedIn isFavorite />
          ))}
        </div>
      )}
    </div>
  );
}
