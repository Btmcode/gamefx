import { leaderboard } from "@/lib/db";
import { tickIfDue } from "@/lib/simulation";
import { fmtTRY } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  tickIfDue();

  const ranked = leaderboard(25);
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div>
      <h1 className="mb-1 text-2xl font-black">Liderlik Tablosu</h1>
      <p className="mb-5 text-sm text-muted">En yüksek toplam varlığa sahip traderlar</p>

      <div className="overflow-hidden rounded-xl border border-edge">
        <table className="w-full text-sm">
          <thead className="bg-panel text-left text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">#</th>
              <th className="px-4 py-3">Oyuncu</th>
              <th className="px-4 py-3 text-right">Toplam Varlık</th>
              <th className="px-4 py-3 text-right">Pozisyon</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r, i) => (
              <tr
                key={r.name + i}
                className={`border-t border-edge ${i === 0 ? "bg-brand/5" : ""} hover:bg-panel/60`}
              >
                <td className="px-4 py-2.5 font-mono">
                  {medals[i] ?? <span className="text-muted">{i + 1}</span>}
                </td>
                <td className="px-4 py-2.5 font-medium">{r.name}</td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold">{fmtTRY(r.equity)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-muted">{fmtTRY(r.positions)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
