/**
 * USDT ödeme yardımcıları — 3. parti ödeme firması YOKTUR (self-custodial model).
 *
 * Akış: Satıcı profiline kendi USDT cüzdan adresini tanımlar (varsayılan TRC20).
 * Alıcı ödemeyi doğrudan satıcının adresine yapar ve tx hash'i siparişe işler.
 * Satıcı, ödemeyi kendi cüzdanında/explorer'da doğrulayıp siparişte onaylar.
 * Platform paraya hiç temas etmez; aracı komisyonu yoktur.
 *
 * Kur (USDT/TRY): Önce `USDT_TRY_RATE` env değişkeni, yoksa herkese açık
 * piyasa verisi (CoinGecko/Binance, anahtarsız) denenir; hiçbiri yoksa null
 * döner ve tutar taraflar arasında mesajlaşarak netleştirilir.
 */

export const USDT_NETWORKS = ["TRC20", "BEP20", "ERC20"] as const;
export type UsdtNetwork = (typeof USDT_NETWORKS)[number];

const TRC20_RE = /^T[A-Za-z1-9]{33}$/;
const EVM_RE = /^0x[a-fA-F0-9]{40}$/;

export function validateUsdtAddress(address: string, network: string): boolean {
  const a = address.trim();
  if (network === "TRC20") return TRC20_RE.test(a);
  if (network === "BEP20" || network === "ERC20") return EVM_RE.test(a);
  return false;
}

export function explorerAddressUrl(network: string, address: string): string {
  switch (network) {
    case "BEP20":
      return `https://bscscan.com/address/${address}`;
    case "ERC20":
      return `https://etherscan.io/address/${address}`;
    case "TRC20":
    default:
      return `https://tronscan.org/#/address/${address}`;
  }
}

export function explorerTxUrl(network: string, txHash: string): string {
  switch (network) {
    case "BEP20":
      return `https://bscscan.com/tx/${txHash}`;
    case "ERC20":
      return `https://etherscan.io/tx/${txHash}`;
    case "TRC20":
    default:
      return `https://tronscan.org/#/transaction/${txHash}`;
  }
}

/** 1 USDT kaç TRY? Env override > CoinGecko (anahtarsız) > Binance > null. */
export async function getUsdtTryRate(): Promise<number | null> {
  const envRate = parseFloat(process.env.USDT_TRY_RATE || "");
  if (isFinite(envRate) && envRate > 0) return envRate;

  // CoinGecko free (no key)
  try {
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=try",
      { signal: AbortSignal.timeout(6000), next: { revalidate: 60 } }
    );
    if (res.ok) {
      const json = (await res.json()) as { tether?: { try?: number } };
      const v = json?.tether?.try;
      if (typeof v === "number" && v > 0) return v;
    }
  } catch {
    /* fallback */
  }

  // Binance public ticker (no key)
  try {
    const res = await fetch(
      "https://api.binance.com/api/v3/ticker/price?symbol=USDTTRY",
      { signal: AbortSignal.timeout(6000), next: { revalidate: 60 } }
    );
    if (res.ok) {
      const json = (await res.json()) as { price?: string };
      const v = parseFloat(json?.price || "");
      if (isFinite(v) && v > 0) return v;
    }
  } catch {
    /* fallback */
  }

  return null;
}

/** TRY tutarını USDT'ye çevirir (6 ondalığa yuvarlar). */
export function tryToUsdt(amountTry: number, rate: number | null): number | null {
  if (!rate || rate <= 0) return null;
  return Math.round((amountTry / rate) * 1_000_000) / 1_000_000;
}
