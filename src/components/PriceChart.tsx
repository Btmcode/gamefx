"use client";

import { useMemo } from "react";
import { fmtTRY, fmtNum } from "@/lib/format";

export interface ChartTrade {
  price: number;
  qty: number;
  createdAt: string;
}

export interface ChartPoint {
  buyPrice: number | null;
  sellPrice: number | null;
  at: string;
}

interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

const W = 840;
const H = 380;
const PAD_L = 8;
const PAD_R = 74;
const PAD_T = 12;
const PLOT_H = 258;
const VOL_TOP = 292;
const VOL_H = 62;

function bucketize(trades: ChartTrade[], intervalMin: number): Candle[] {
  const ms = intervalMin * 60000;
  const map = new Map<number, Candle>();
  for (const tr of trades) {
    const t = Math.floor(new Date(tr.createdAt).getTime() / ms) * ms;
    if (!isFinite(t)) continue;
    const cur = map.get(t);
    if (!cur) {
      map.set(t, { t, o: tr.price, h: tr.price, l: tr.price, c: tr.price, v: tr.qty });
    } else {
      cur.h = Math.max(cur.h, tr.price);
      cur.l = Math.min(cur.l, tr.price);
      cur.c = tr.price;
      cur.v += tr.qty;
    }
  }
  return [...map.values()].sort((a, b) => a.t - b.t);
}

function niceTicks(min: number, max: number, n: number): number[] {
  if (min === max) return [min];
  const ticks: number[] = [];
  for (let i = 0; i <= n; i++) ticks.push(min + ((max - min) * i) / n);
  return ticks;
}

function CandlesView({ candles }: { candles: Candle[] }) {
  const visible = candles.slice(-110);
  const plotW = W - PAD_L - PAD_R;
  const minP = Math.min(...visible.map((c) => c.l));
  const maxP = Math.max(...visible.map((c) => c.h));
  const pad = (maxP - minP) * 0.08 || maxP * 0.02 || 1;
  const lo = minP - pad;
  const hi = maxP + pad;
  const y = (p: number) => PAD_T + ((hi - p) / (hi - lo)) * PLOT_H;
  const step = plotW / visible.length;
  const bodyW = Math.max(1.5, step * 0.62);
  const maxV = Math.max(1, ...visible.map((c) => c.v));
  const last = visible[visible.length - 1];
  const lastY = y(last.c);
  const upColor = "#2ebd85";
  const downColor = "#f6465d";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Mum grafiği">
      {niceTicks(lo, hi, 4).map((p, i) => (
        <g key={i}>
          <line x1={PAD_L} x2={W - PAD_R} y1={y(p)} y2={y(p)} stroke="#23262f" strokeWidth="1" />
          <text x={W - PAD_R + 8} y={y(p) + 4} fontSize="11" fill="#8a8f98" fontFamily="monospace">
            {fmtNum(p, p >= 100 ? 0 : 2)}
          </text>
        </g>
      ))}
      {visible.map((c, i) => {
        const x = PAD_L + i * step + step / 2;
        const up = c.c >= c.o;
        const color = up ? upColor : downColor;
        const vh = (c.v / maxV) * VOL_H;
        return (
          <g key={c.t}>
            <line x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth="1" />
            <rect
              x={x - bodyW / 2}
              y={y(Math.max(c.o, c.c))}
              width={bodyW}
              height={Math.max(1, Math.abs(y(c.o) - y(c.c)))}
              fill={color}
            />
            <rect x={x - bodyW / 2} y={VOL_TOP + VOL_H - vh} width={bodyW} height={vh} fill={color} opacity="0.45" />
          </g>
        );
      })}
      <line x1={PAD_L} x2={W - PAD_R} y1={lastY} y2={lastY} stroke="#f0b90b" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
      <rect x={W - PAD_R + 2} y={lastY - 9} width={PAD_R - 6} height="18" rx="3" fill="#f0b90b" />
      <text x={W - PAD_R + 6} y={lastY + 4} fontSize="11" fontWeight="700" fill="#111" fontFamily="monospace">
        {fmtNum(last.c, last.c >= 100 ? 0 : 2)}₺
      </text>
      <line x1={PAD_L} x2={W - PAD_R} y1={VOL_TOP} y2={VOL_TOP} stroke="#23262f" strokeWidth="1" />
      <text x={PAD_L} y={H - 4} fontSize="10" fill="#8a8f98">
        {new Date(visible[0].t).toLocaleString("tr-TR")}
      </text>
      <text x={W - PAD_R} y={H - 4} fontSize="10" fill="#8a8f98" textAnchor="end">
        {new Date(last.t).toLocaleString("tr-TR")}
      </text>
    </svg>
  );
}

function LineView({ points }: { points: ChartPoint[] }) {
  const sells = points.filter((p) => p.sellPrice != null) as { sellPrice: number; buyPrice: number | null; at: string }[];
  const series = sells.length >= 2 ? sells : (points.filter((p) => p.buyPrice != null) as { sellPrice: number | null; buyPrice: number; at: string }[]);
  if (series.length < 2) {
    return (
      <div className="flex h-[380px] items-center justify-center text-sm text-muted">
        Bu ürün için henüz yeterli fiyat geçmişi yok.
      </div>
    );
  }
  const plotW = W - PAD_L - PAD_R;
  const t0 = new Date(series[0].at).getTime();
  const t1 = new Date(series[series.length - 1].at).getTime();
  const val = (p: { sellPrice: number | null; buyPrice: number | null }) => p.sellPrice ?? p.buyPrice ?? 0;
  const prices = series.map(val);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const pad = (maxP - minP) * 0.1 || maxP * 0.02 || 1;
  const lo = minP - pad;
  const hi = maxP + pad;
  const x = (t: number) => PAD_L + ((t - t0) / Math.max(1, t1 - t0)) * plotW;
  const y = (p: number) => PAD_T + ((hi - p) / (hi - lo)) * (PLOT_H + VOL_H - 20);
  const line = series.map((p) => `${x(new Date(p.at).getTime())},${y(val(p))}`).join(" ");
  const last = series[series.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Fiyat çizgisi">
      {niceTicks(lo, hi, 4).map((p, i) => (
        <g key={i}>
          <line x1={PAD_L} x2={W - PAD_R} y1={y(p)} y2={y(p)} stroke="#23262f" strokeWidth="1" />
          <text x={W - PAD_R + 8} y={y(p) + 4} fontSize="11" fill="#8a8f98" fontFamily="monospace">
            {fmtNum(p, p >= 100 ? 0 : 2)}
          </text>
        </g>
      ))}
      <polyline points={line} fill="none" stroke="#f0b90b" strokeWidth="2" />
      <circle cx={x(new Date(last.at).getTime())} cy={y(val(last))} r="3.5" fill="#f0b90b" />
      <text x={PAD_L} y={H - 4} fontSize="10" fill="#8a8f98">
        {new Date(series[0].at).toLocaleString("tr-TR")} (kaynak geçmişi)
      </text>
      <text x={W - PAD_R} y={H - 4} fontSize="10" fill="#8a8f98" textAnchor="end">
        {new Date(last.at).toLocaleString("tr-TR")}
      </text>
    </svg>
  );
}

export default function PriceChart({
  trades,
  sourcePoints,
  intervalMin,
}: {
  trades: ChartTrade[];
  sourcePoints: ChartPoint[];
  intervalMin: number;
}) {
  const candles = useMemo(() => bucketize(trades, intervalMin), [trades, intervalMin]);
  if (candles.length >= 2) return <CandlesView candles={candles} />;
  return <LineView points={sourcePoints} />;
}

export function fmtPriceShort(n: number | null): string {
  if (n == null) return "—";
  return fmtTRY(n);
}
