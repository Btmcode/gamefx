import Link from "next/link";
import { hasLiveMarket, fetchLiveListings, CHANNEL_BY_SERVER } from "@/lib/canlipazar";
import { fmtTRY } from "@/lib/format";

export const dynamic = "force-dynamic";

const CHANNEL_OPTIONS = [
  "ATLAS-3", "ATLAS",
  "ORACLE-3", "ORACLE",
  "LUNA-3", "LUNA",
  "CARNAC-3", "CARNAC",
  "ZERO", "ZERO3",
  "DRYADS", "DESTAN", "MINARK", "OREADS",
];

export default async function LiveMarketPage({
  searchParams,
}: {
  searchParams: { server?: string; q?: string; type?: string; sort?: string };
}) {
  const server = (searchParams.server || CHANNEL_BY_SERVER["ATLAS"] || "ATLAS-3").toUpperCase();
  const q = (searchParams.q || "").slice(0, 100);
  const type = searchParams.type === "buy" ? "buy" : "sell";
  const sort = searchParams.sort === "price_desc" || searchParams.sort === "time_desc"
    ? searchParams.sort
    : "price_asc";

  const live = hasLiveMarket();
  const result = live
    ? await fetchLiveListings({ server, query: q || undefined, type, sort, limit: 50 })
    : { rows: [], error: null as string | null };

  const inputCls =
    "rounded-lg border border-edge bg-bg px-3 py-2 text-sm text-white focus:border-brand focus:outline-none";

  return (
    <div>
      <h1 className="text-2xl font-black">Canlı Pazar</h1>
      <p className="mb-1 mt-1 text-sm text-muted">
        Knight Online (USKO) oyuncularının oyun içindeki canlı pazarcı ilanları — EnUcuzGB
        resmi API v2 (&ldquo;Canlı Pazar&rdquo;) üzerinden. Fiyatlar ~30 saniyede bir
        yenilenir.
      </p>

      {!live ? (
        <div className="mt-4 rounded-xl border border-edge bg-panel p-5">
          <p className="font-bold text-slate-200">Canlı pazar şu an kapalı</p>
          <p className="mt-1 text-sm text-muted">
            Sunucuda <span className="font-mono text-slate-300">ENUCUZGB_API_KEY</span> tanımlı
            değil. Anahtar, EnUcuzGB ekibi tarafından seçilmiş hesaplara elle veriliyor ve
            v2 kapsamının ayrıca açılması gerekiyor (bkz.{" "}
            <span className="font-mono">enucuzgb.com/api/docs/market</span>). Anahtar
            tanımlandığında bu sayfa otomatik olarak canlı ilanları gösterir.
          </p>
          <p className="mt-2 text-sm text-muted">
            Bu arada GameFX kullanıcı ilanlarına{" "}
            <Link href="/pazar" className="text-brand hover:underline">
              Pazardan
            </Link>{" "}
            göz atabilirsiniz.
          </p>
        </div>
      ) : (
        <>
          <p className="mt-3 rounded-lg border border-up/40 bg-up/10 px-3 py-2 text-sm text-up">
            Canlı fiyatlar bağlı: EnUcuzGB Canlı Pazar (USKO_MERCHANT) verisi gösteriliyor.
          </p>

          <form method="GET" className="mt-4 flex flex-wrap items-end gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Kanal / Sunucu</label>
              <select name="server" defaultValue={server} className={inputCls}>
                {CHANNEL_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Eşya / tüccar ara</label>
              <input
                type="text"
                name="q"
                defaultValue={q}
                placeholder="örn. Iron Bow"
                className={`${inputCls} w-52`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Tür</label>
              <select name="type" defaultValue={type} className={inputCls}>
                <option value="sell">Satış</option>
                <option value="buy">Alım</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">Sırala</label>
              <select name="sort" defaultValue={sort} className={inputCls}>
                <option value="price_asc">Fiyat ↑</option>
                <option value="price_desc">Fiyat ↓</option>
                <option value="time_desc">En yeni</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-bg transition hover:brightness-110"
            >
              Göster
            </button>
          </form>

          {result.error && (
            <p className="mt-4 rounded-lg border border-down/40 bg-down/10 px-3 py-2 text-sm text-down">
              {result.error}
            </p>
          )}

          {!result.error && result.rows.length === 0 && (
            <p className="mt-4 rounded-lg border border-edge bg-panel px-3 py-3 text-sm text-muted">
              Bu kanal/arama için aktif canlı ilan bulunamadı. Kanalın anahtarınızda onaylı
              olduğundan emin olun.
            </p>
          )}

          {result.rows.length > 0 && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-edge">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-edge bg-panel text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 font-semibold">Eşya</th>
                    <th className="px-4 py-3 font-semibold">Tüccar</th>
                    <th className="px-4 py-3 font-semibold">Kanal</th>
                    <th className="px-4 py-3 text-right font-semibold">Fiyat</th>
                    <th className="px-4 py-3 font-semibold">Koordinat</th>
                    <th className="px-4 py-3 font-semibold">İlan zamanı</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r, i) => (
                    <tr key={i} className="border-b border-edge/60 last:border-0 hover:bg-panel/60">
                      <td className="px-4 py-2.5 font-medium">{r.itemName}</td>
                      <td className="px-4 py-2.5 text-slate-300">{r.username}</td>
                      <td className="px-4 py-2.5 text-muted">{r.server}</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-brand">
                        {r.price != null ? fmtTRY(r.price) : "—"}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs text-muted">
                        {r.posX != null && r.posZ != null ? `${r.posX}, ${r.posZ}` : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted">
                        {r.createdAt ? new Date(r.createdAt).toLocaleString("tr-TR") : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="mt-3 text-[11px] text-muted">
            Kaynak: EnUcuzGB Canlı Pazar API v2 (USKO_MERCHANT). Tüccar adları ve koordinatlar
            yalnızca bilgi amaçlıdır; alışveriş koşulları satıcıyla oyun içinde netleştirilir.
          </p>
        </>
      )}
    </div>
  );
}
