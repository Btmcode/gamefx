import Link from "next/link";

/* GameFX marka işareti: yükselen altın barlar (GB ekonomisi + borsa grafiği) */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-gradient-to-br from-[#F6CE6B] via-[#E9B94B] to-[#B9821E] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(233,185,75,0.25)]"
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none">
        <rect x="3.5" y="13" width="3.6" height="7" rx="1.2" fill="#171207" opacity="0.85" />
        <rect x="10.2" y="9.5" width="3.6" height="10.5" rx="1.2" fill="#171207" opacity="0.75" />
        <rect x="16.9" y="5" width="3.6" height="15" rx="1.2" fill="#171207" />
      </svg>
    </span>
  );
}

export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="GameFX ana sayfa">
      <LogoMark />
      {!compact && (
        <span className="text-[19px] font-extrabold tracking-tight text-white">
          Game<span className="text-brand">FX</span>
        </span>
      )}
    </Link>
  );
}
