export function fmtTRY(n: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtNum(n: number, max = 2): string {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: max }).format(n);
}

export function fmtQty(n: number): string {
  return new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n);
}

export function fmtPct(n: number): string {
  const s = n >= 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

export function changePct(price: number, base: number): number {
  if (!base) return 0;
  return ((price - base) / base) * 100;
}

/** USDT tutarı: en fazla 6 ondalık, gereksiz sıfırlar gösterilmez. */
export function fmtUsdt(n: number): string {
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 6,
  }).format(n);
}
