import { redirect } from "next/navigation";
import { listGamesWithServers, getUserById } from "@/lib/db";
import { getSession } from "@/lib/auth";
import ListingForm from "@/components/ListingForm";

export const dynamic = "force-dynamic";

export default async function NewListingPage() {
  const session = getSession();
  if (!session) redirect("/giris?next=/ilan-ver");

  const [games, user] = await Promise.all([
    listGamesWithServers(),
    getUserById(session.uid),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-1 text-2xl font-black">İlan Ver</h1>
      <p className="mb-6 text-sm text-muted">
        İlanınız anında pazarda yayınlanır. Doğru oyun/sunucu seçimi alıcıların sizi
        bulmasını kolaylaştırır.
      </p>
      <div className="rounded-2xl border border-edge bg-panel p-6">
        <ListingForm
          games={games}
          initialDiscord={user?.discord}
          initialWhatsapp={user?.whatsapp}
        />
      </div>
    </div>
  );
}
