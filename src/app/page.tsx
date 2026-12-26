import Link from "next/link";
import { listAssets, listGamesWithServers, type AssetRow } from "@/lib/db";
import { tickIfDue } from "@/lib/simulation";
import { fmtTRY, fmtPct, changePct } from "@/lib/format";
import AssetIcon from "@/components/AssetIcon";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  tickIfDue();

  const assets = listAssets();
  const games = listGamesWithServers();

  const withChange = assets.map((a) => ({ ...a, change: changePct(a.price, a.basePrice) }));
  const topGainers = [...withChange].sort((a, b) => b.change - a.change).slice(0, 5);
  const topLosers = [...withChange].sort((a, b) => a.change - b.change).slice(0, 5);
  const gbAssets = withChange.filter((a) => a.kind === "GB").sort((a, b) => b.price - a.price);
  const totalVolume = assets.reduce((s, a) => s + a.volume, 0);
  const serverCount = games.reduce((s, g) => s + g.servers.length, 0);

  return (
    <div className="space-y-10">
      {/* Hero */}
      <section className="rounded-2xl border border-edge bg-gradient-to-br from-panel via-panel2 to-bg p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-widest text-brand">
          <span className="h-2 w-2 animate-pulse2 rounded-full bg-up" />
          Canlı Borsa Simülasyonu
        </div>
        <h1 className="mt-3 max-w-2xl text-4xl font-black leading-tight md:text-5xl">
          Oyun item&apos;larını borsa gibi al, sat, kâr et.
        </h1>
        <p className="mt-3 max-w-xl text-muted">
          Knight Online ve Rise Online&apos;ın GB ve eşya piyasasını gerçek zamanlı
          simüle ediyoruz. Fiyatlar her saniye dalgalanıyor — doğru anı yakala.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/piyasa"
            className="rounded-lg bg-brand px-5 py-2.5 font-semibold text-bg transition hover:brightness-110"
          >
            Piyasayı Gör
          </Link>
          <Link
            href="/kayit"
            className="rounded-lg border border-edge px-5 py-2.5 font-semibold text-white transition hover:bg-panel"
          >
            100.000 ₺ Sanal Bakiye ile Başla
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          <Stat label="İşlem Gören Varlık" value={String(assets.length)} />
          <Stat label="Oyun" value={String(games.length)} />
          <Stat label="Sunucu" value={String(serverCount)} />
          <Stat label="Toplam Hacim" value={fmtTRY(totalVolume)} />
        </div>
      </section>

      {/* GB tablosu */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-bold">GB Fiyatları (sunucuya göre)</h2>
          <Link href="/piyasa?kind=GB" className="text-sm text-brand hover:underline">
            Tümünü gör →
          </Link>
        </div>
        <div className="overflow-hidden rounded-xl border border-edge">
          <table className="w-full text-sm">
            <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Oyun</th>
                <th className="px-4 py-3">Sunucu</th>
                <th className="px-4 py-3 text-right">GB Fiyatı</th>
                <th className="px-4 py-3 text-right">24s Değişim</th>
              </tr>
            </thead>
            <tbody>
              {gbAssets.map((a) => (
                <tr key={a.id} className="border-t border-edge transition hover:bg-panel/60">
                  <td className="px-4 py-2.5">
                    <Link href={`/varlik/${encodeURIComponent(a.symbol)}`} className="font-medium hover:text-brand">
                      {a.gameName}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-muted">{a.serverName}</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold">{fmtTRY(a.price)}</td>
                  <td className={`px-4 py-2.5 text-right font-mono ${a.change >= 0 ? "text-up" : "text-down"}`}>
                    {fmtPct(a.change)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* En çok artan / azalan */}
      <section className="grid gap-6 md:grid-cols-2">
        <MoverList title="📈 En Çok Artanlar" items={topGainers} />
        <MoverList title="📉 En Çok Düşenler" items={topLosers} />
      </section>

      {/* Oyunlar */}
      <section>
        <h2 className="mb-3 text-xl font-bold">Oyunlar &amp; Sunucular</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {games.map((g) => (
            <div key={g.id} className="rounded-xl border border-edge bg-panel p-5">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg font-black text-white"
                  style={{ background: g.color }}
                >
                  {g.short}
                </span>
                <div>
                  <div className="font-bold">{g.name}</div>
                  <div className="text-xs text-muted">{g.servers.length} sunucu</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {g.servers.map((s) => (
                  <Link
                    key={s.id}
                    href={`/piyasa?game=${g.slug}&server=${encodeURIComponent(s.name)}`}
                    className="rounded-full border border-edge px-2.5 py-1 text-xs text-slate-300 transition hover:border-brand hover:text-brand"
                  >
                    {s.name}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-edge bg-bg/60 px-4 py-3">
      <div className="text-lg font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

function MoverList({ title, items }: { title: string; items: (AssetRow & { change: number })[] }) {
  return (
    <div className="rounded-xl border border-edge bg-panel p-5">
      <h3 className="mb-3 font-bold">{title}</h3>
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id}>
            <Link
              href={`/varlik/${encodeURIComponent(a.symbol)}`}
              className="flex items-center gap-3 rounded-lg px-2 py-1.5 transition hover:bg-bg"
            >
              <AssetIcon icon={a.icon} size={24} color={a.gameColor} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{a.name}</span>
                <span className="block text-xs text-muted">
                  {a.gameShort} · {a.serverName}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-mono text-sm">{fmtTRY(a.price)}</span>
                <span className={`block font-mono text-xs ${a.change >= 0 ? "text-up" : "text-down"}`}>
                  {fmtPct(a.change)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
