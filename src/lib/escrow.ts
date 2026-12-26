/* Gerçek emanet (escrow) — platform TRC20 adresi + TronGrid zincir doğrulama.
 *
 * Etkinleştirme (env):
 *   ESCROW_WALLET_ADDRESS = platformun USDT (TRC20) emanet adresi
 *   ESCROW_NETWORK        = TRC20 (varsayılan; zincir doğrulama yalnızca TRC20'de)
 *   TRONGRID_API_KEY      = opsiyonel (hız limiti için)
 *
 * Adres tanımlı değilse emanet devre dışıdır ve eski "alıcı→satıcı doğrudan
 * ödeme + manuel onay" akışı çalışır (geliştirme/demo modu).
 *
 * Release (satıcıya ödeme): emanet fonları platform cüzdanından gönderilir.
 * Bu katman gönderimi otomatik imzalamaz; admin panelinden gerçek tx hash
 * girilerek "ödendi" işaretlenir (bkz. /admin). Platform anahtarı sunucu
 * dışında, insan kontrolünde tutulur.
 */

export interface EscrowConfig {
  enabled: boolean;
  address: string | null;
  network: string;
}

const USDT_TRC20_CONTRACT = "TR7NHqjeKQxGTCi8q071QTYzqZbGcL5bhh";

export function escrowConfig(): EscrowConfig {
  const address = process.env.ESCROW_WALLET_ADDRESS?.trim() || null;
  const network = (process.env.ESCROW_NETWORK?.trim() || "TRC20").toUpperCase();
  return {
    enabled: !!address && network === "TRC20",
    address,
    network,
  };
}

export interface TronTransfer {
  txId: string;
  from: string;
  to: string;
  amountUsdt: number;
  timestamp: number;
  contract: string;
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Emanet adresine gelen onaylı USDT (TRC20) transferlerini TronGrid'den çeker. */
export async function fetchEscrowTransfers(
  address: string,
  fetchImpl: FetchLike = fetch
): Promise<TronTransfer[]> {
  const url =
    `https://api.trongrid.io/v1/accounts/${encodeURIComponent(address)}/transactions/trc20` +
    `?only_to=true&only_confirmed=true&limit=200&contract_address=${USDT_TRC20_CONTRACT}`;
  const headers: Record<string, string> = { Accept: "application/json" };
  const apiKey = process.env.TRONGRID_API_KEY?.trim();
  if (apiKey) headers["TRON-PRO-API-KEY"] = apiKey;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetchImpl(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`TronGrid HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: Array<{
        transaction_id?: string;
        from?: string;
        to?: string;
        value?: string;
        block_timestamp?: number;
        token_info?: { address?: string; decimals?: number };
      }>;
    };
    return (json.data ?? [])
      .filter((t) => t.transaction_id && t.value != null)
      .map((t) => {
        const decimals = t.token_info?.decimals ?? 6;
        return {
          txId: String(t.transaction_id),
          from: String(t.from ?? ""),
          to: String(t.to ?? ""),
          amountUsdt: Number(t.value) / Math.pow(10, decimals),
          timestamp: Number(t.block_timestamp ?? 0),
          contract: String(t.token_info?.address ?? ""),
        };
      });
  } finally {
    clearTimeout(timer);
  }
}

export type VerifyResult =
  | { ok: true; from: string; amountUsdt: number; timestamp: number }
  | { ok: false; reason: "not_found" | "amount_low" | "api_error"; foundAmount?: number; message: string };

/**
 * Alıcının bildirdiği tx hash'in emanet adresine gerçekten geldiğini doğrular.
 * expectedUsdt null ise yalnızca "emanete >0 USDT geldi mi" kontrol edilir
 * (kur alınamadığı siparişlerde) ve bulunan tutar kaydedilir.
 */
export async function verifyEscrowDeposit(args: {
  txHash: string;
  expectedUsdt: number | null;
  fetchImpl?: FetchLike;
}): Promise<VerifyResult> {
  const cfg = escrowConfig();
  if (!cfg.enabled || !cfg.address) {
    return { ok: false, reason: "api_error", message: "Emanet yapılandırılmadı." };
  }
  let transfers: TronTransfer[];
  try {
    transfers = await fetchEscrowTransfers(cfg.address, args.fetchImpl);
  } catch {
    return {
      ok: false,
      reason: "api_error",
      message: "Zincir doğrulama servisine şu an ulaşılamıyor. Birkaç dakika sonra tekrar deneyin.",
    };
  }
  const txHash = args.txHash.trim().toLowerCase();
  const hit = transfers.find(
    (t) => t.txId.toLowerCase() === txHash && t.to === cfg.address
  );
  if (!hit) {
    return {
      ok: false,
      reason: "not_found",
      message:
        "Bu tx hash emanet adresinde bulunamadı. Transferin tamamlandığını (onayları bekleyin) ve USDT'yi doğru adrese gönderdiğinizi kontrol edin.",
    };
  }
  if (args.expectedUsdt != null && hit.amountUsdt < args.expectedUsdt * 0.995) {
    return {
      ok: false,
      reason: "amount_low",
      foundAmount: hit.amountUsdt,
      message: `Transfer tutarı yetersiz: beklenen en az ${args.expectedUsdt.toFixed(2)} USDT, zincirde bulunan ${hit.amountUsdt.toFixed(2)} USDT.`,
    };
  }
  return { ok: true, from: hit.from, amountUsdt: hit.amountUsdt, timestamp: hit.timestamp };
}

/* ---------------- Faz 3: platform ücreti ----------------
 * Para birimi (GB/KC/UC/RP/VP) işlemlerinde %5, eşya/hesap/pet işlemlerinde %10.
 * Env ile değiştirilebilir: FEE_MONEY_PCT / FEE_ITEM_PCT (yüzde, örn. 5 / 10).
 * Ücret yalnızca emanet modunda tahsil edilir (satıcıya ödenecek tutardan düşülür).
 */
export type FeeKind = "money" | "item";

export interface FeeResult {
  feeUsdt: number;
  payoutUsdt: number;
  rate: number;
}

function pctEnv(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  if (!Number.isFinite(v) || v < 0) return fallback;
  return Math.min(v, 50);
}

export function computeFee(kind: FeeKind, amountUsdt: number): FeeResult {
  const pct = kind === "money" ? pctEnv("FEE_MONEY_PCT", 5) : pctEnv("FEE_ITEM_PCT", 10);
  const rate = pct / 100;
  const feeUsdt = Math.round(amountUsdt * rate * 100) / 100;
  return {
    feeUsdt,
    payoutUsdt: Math.round((amountUsdt - feeUsdt) * 100) / 100,
    rate,
  };
}
