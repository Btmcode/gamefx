import { notFound } from "next/navigation";
import Link from "next/link";
import { getUserById } from "@/lib/db";
import { getSession } from "@/lib/auth";
import ProfileForm from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = getSession();
  if (!session) notFound();
  const user = await getUserById(session.uid);
  if (!user) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-2xl font-black">Profilim</h1>
      <p className="mb-6 text-sm text-muted">
        {user.email} ·{" "}
        <Link href={`/satici/${user.id}`} className="text-brand hover:underline">
          Herkese açık profilim
        </Link>
      </p>
      <ProfileForm user={user} />
    </div>
  );
}
