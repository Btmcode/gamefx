import { listAssets, updateAssetTick, insertPricePoint, cullHistory, withTransaction } from "./db";
import { randn } from "./math";

// Varlık türüne göre oynaklık (volatilite). GB daha stabil, pet/aksesuar daha oynak.
const VOL: Record<string, number> = {
  GB: 0.01,
  WEAPON: 0.018,
  SHIELD: 0.018,
  ACCESSORY: 0.022,
  PET: 0.028,
  ETC: 0.02,
};

const MEANREV = 0.04; // taban fiyata doğru ortalama geri dönüş katsayısı
const HISTORY_CAP = 500; // varlık başına tutulan en fazla fiyat noktası

let lastTick = 0;
let started = false;

export function startSimulator() {
  if (started || typeof setInterval === "undefined") return;
  started = true;
  setInterval(() => {
    try {
      tick();
    } catch {
      /* ignore */
    }
  }, 3000);
}

export function tick() {
  const assets = listAssets();
  if (assets.length === 0) return;
  withTransaction(() => {
    for (const a of assets) {
      const vol = VOL[a.kind] ?? 0.02;
      const reversion = MEANREV * (a.basePrice / a.price - 1);
      const shock = randn() * vol;
      let next = a.price * (1 + reversion + shock);
      if (!isFinite(next) || next <= 0) next = a.price;
      next = Math.round(next * 100) / 100;
      const prev = a.price;
      const volume = a.volume + Math.abs(next - prev) * 10;
      updateAssetTick(a.id, next, prev, volume);
      insertPricePoint(a.id, next);
    }
  });
  for (const a of assets) cullHistory(a.id, HISTORY_CAP);
  lastTick = Date.now();
}

// İstek başına en fazla 2sn'de bir tick — fiyatlar tarayıcıda canlı akar.
export function tickIfDue() {
  const now = Date.now();
  if (now - lastTick > 2000) {
    tick();
  }
}
