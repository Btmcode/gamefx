/* Item görselleri + özellikleri.
   CS2 görselleri oyun istemcisinin resmi render'ları (Steam CDN);
   KO/RO'da oyun sprite'ları ve tarzı eş görseller; para birimleri oyun ikonları. */

export interface ItemProperty {
  label: string;
  value: string;
}

export interface ItemVisual {
  image: string | null;
  pixelated?: boolean;
  rarityColor?: string;
  rarityLabel?: string;
  bonus: number | null;
  properties: ItemProperty[];
}

function trLower(s: string): string {
  return s.replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
}

export function parseBonus(text: string): number | null {
  const m = text.match(/\+(\d{1,2})\b/);
  return m ? parseInt(m[1], 10) : null;
}

function parseAmount(text: string): string | null {
  const m = text.match(/(\d[\d.]*)/);
  return m ? m[1] : null;
}

/* ---------------- CS2 ---------------- */

const STEAM = "https://community.steamstatic.com/economy/image/";

interface CS2Meta {
  image: string;
  rarityTr: string;
  rarityEn: string;
  color: string;
  type: string;
  collection: string | null;
  stattrak: boolean;
  extra?: string;
}

const CS2_MAP: Record<string, CS2Meta> = {
  redline: {
    image:
      STEAM +
      "i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwlcK3wiFO0POlPPNSI_-RHGavzedxuPUnFniykEtzsWWBzoyuIiifaAchDZUjTOZe4RC_w4buM-6z7wzbgokUyzK-0H08hRGDMA",
    rarityTr: "Sınıflandırılmış",
    rarityEn: "Classified",
    color: "#D32CE6",
    type: "Tüfek",
    collection: "Phoenix Koleksiyonu",
    stattrak: true,
  },
  asiimov: {
    image:
      STEAM +
      "i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyLwiYbf_jdk7uW-V6V-Kf2cGFidxOp_pewnF3nhxEt0sGnSzN76dH3GOg9xC8FyEORftRe-x9PuYurq71bW3d8UnjK-0H0YSTpMGQ",
    rarityTr: "Gizli",
    rarityEn: "Covert",
    color: "#EB4B4B",
    type: "Keskin Nişancı Tüfeği",
    collection: "Phoenix Koleksiyonu",
    stattrak: true,
  },
  doppler: {
    image:
      STEAM +
      "i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL6kJ_m-B1Q7uCvZaZkNM-SA1iUzv5mvOR7cDm7lA4i4AKJk4jxNWWebgAlA8dwQLMOshmwm9y0Puni5Qba3ohEni-r33xA7X5o4uZTV6ch5OSJ2C8W7sST",
    rarityTr: "★ Gizli",
    rarityEn: "★ Covert",
    color: "#EB4B4B",
    type: "Bıçak",
    collection: null,
    stattrak: true,
    extra: "Doppler desen fazları (1–4, Black Pearl, Sapphire, Ruby, Emerald)",
  },
  "hyper beast": {
    image:
      STEAM +
      "i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Dx60noTyL8ypexwjFS4_ega6F_H_OGMWrEwL9JuPh5SjuMlxgmoCm6lob-KT-JbwF1WZEjR-YJskK9k9XiYePltAeNjYlAxSn5j34dvCZstb4LB6Ut-7qX0V8Xkv5_2A",
    rarityTr: "Gizli",
    rarityEn: "Covert",
    color: "#EB4B4B",
    type: "Tüfek (Susturuculu)",
    collection: "Chroma 2 Koleksiyonu",
    stattrak: true,
  },
  vice: {
    image:
      STEAM +
      "i0CoZ81Ui0m-9KwlBY1L_18myuGuq1wfhWSaZgMttyVfPaERSR0Wqmu7LAocGIGz3UqlXOLrxM-vMGmW8VNxu5Tk5UvzWCL2kpn2-DFk_OKherB0H_KfG2Kv0ed4u95lRi67gVNx4T-Bw434IHyVb1QlAsd1FOUDthG4xNznMu3m4QXXg90Wzn_33C1I8G81tLaDi_rK",
    rarityTr: "★ Olağanüstü",
    rarityEn: "★ Extraordinary",
    color: "#E4AE39",
    type: "Eldiven",
    collection: "Clutch Koleksiyonu",
    stattrak: false,
  },
};

const EXTERIORS: { key: string; tr: string; en: string; float: string }[] = [
  { key: "factory new", tr: "Fabrika Çıkışı", en: "Factory New", float: "0.00 – 0.07" },
  { key: "minimal wear", tr: "Az Aşınmış", en: "Minimal Wear", float: "0.07 – 0.15" },
  { key: "field-tested", tr: "Saha Testi", en: "Field-Tested", float: "0.15 – 0.38" },
  { key: "well-worn", tr: "İyi Aşınmış", en: "Well-Worn", float: "0.38 – 0.45" },
  { key: "battle-scarred", tr: "Savaş Yarası", en: "Battle-Scarred", float: "0.45 – 1.00" },
];

function cs2Visual(name: string): ItemVisual | null {
  const n = trLower(name);
  const key = Object.keys(CS2_MAP).find((k) => n.includes(k));
  if (!key) return null;
  const meta = CS2_MAP[key];
  const ext = EXTERIORS.find((e) => n.includes(e.key));
  const isGloves = meta.type === "Eldiven";
  const props: ItemProperty[] = [
    { label: "Nadirlik", value: `${meta.rarityTr} (${meta.rarityEn})` },
    { label: "Tür", value: meta.type },
  ];
  if (meta.collection) props.push({ label: "Koleksiyon", value: meta.collection });
  if (ext) {
    props.push({ label: "Durum (Exterior)", value: `${ext.tr} (${ext.en})` });
    props.push({
      label: "Float Aralığı",
      value: isGloves ? "0.06 – 0.80" : ext.float,
    });
  }
  if (meta.extra) props.push({ label: "Desen", value: meta.extra });
  props.push({ label: "StatTrak™", value: meta.stattrak ? "Mevcut" : "—" });
  props.push({ label: "Teslim", value: "Steam takası ile" });
  return {
    image: meta.image,
    rarityColor: meta.color,
    rarityLabel: `${meta.rarityTr} (${meta.rarityEn})`,
    bonus: null,
    properties: props,
  };
}

/* ---------------- KO / RO itemleri ---------------- */

interface StaticMeta {
  image: string | null;
  pixelated?: boolean;
  props: ItemProperty[];
}

const KO_MAP: { key: string; meta: StaticMeta }[] = [
  {
    key: "lobo hammer",
    meta: {
      image: "/items/ko-lobo-hammer.jpg",
      props: [
        { label: "Tür", value: "Çekiç (Priest)" },
        { label: "Derece", value: "Unique" },
        { label: "Sınıf", value: "Priest" },
        { label: "Saldırı Gücü", value: "60" },
        { label: "HP Bonusu", value: "170" },
        { label: "MP Yenileme", value: "10" },
        { label: "Dexterity", value: "+18" },
        { label: "Intelligence", value: "+7" },
        { label: "Magic Power", value: "+16" },
        { label: "Yıldırım Direnci", value: "50" },
      ],
    },
  },
  {
    key: "gigantic axe",
    meta: {
      image: "/items/ko-gigantic-axe.gif",
      pixelated: true,
      props: [
        { label: "Tür", value: "Tek El Balta" },
        { label: "Derece", value: "Unique" },
        { label: "Sınıf", value: "Warrior" },
        { label: "Saldırı Gücü (+8)", value: "88" },
        { label: "Ekstra", value: "Yıldırım hasarı, HP/MP bonusu" },
        { label: "Not", value: "+6'dan itibaren element dirençleri kazanır" },
      ],
    },
  },
  {
    key: "smite hammer",
    meta: {
      image: "/items/ko-smite-hammer.png",
      pixelated: true,
      props: [
        { label: "Tür", value: "Çekiç" },
        { label: "Derece", value: "Unique" },
        { label: "Sınıf", value: "Priest" },
      ],
    },
  },
  {
    key: "enion bow",
    meta: {
      image: "/items/ko-enion-bow.jpg",
      props: [
        { label: "Tür", value: "Yay" },
        { label: "Derece", value: "Unique" },
        { label: "Sınıf", value: "Rogue" },
        { label: "Ekstra", value: "Elf yapımı özel yay" },
      ],
    },
  },
  {
    key: "hepa",
    meta: {
      image: "/items/ko-hepa-bow.jpg",
      props: [
        { label: "Tür", value: "Yay" },
        { label: "Derece", value: "High Class" },
        { label: "Sınıf", value: "Rogue" },
        { label: "Ekstra", value: "Zehir hasarı (Poison Damage)" },
      ],
    },
  },
  {
    key: "chitin shield",
    meta: {
      image: "/items/ko-chitin-shield.jpg",
      props: [
        { label: "Tür", value: "Kalkan" },
        { label: "Derece", value: "Unique" },
        { label: "Sınıf", value: "Warrior ağırlıklı" },
        { label: "Ekstra", value: "Silah türlerine karşı savunma + element dirençleri" },
      ],
    },
  },
  {
    key: "ring of life",
    meta: {
      image: "/items/ko-old-ring-of-life.png",
      pixelated: true,
      props: [
        { label: "Tür", value: "Yüzük" },
        { label: "Derece", value: "Unique (Old serisi)" },
        { label: "Sınıf", value: "Tümü" },
        { label: "Ekstra", value: "HP & MP yenileme bonusu" },
      ],
    },
  },
  {
    key: "ring of power",
    meta: {
      image: "/items/ko-ring-of-power.jpg",
      props: [
        { label: "Tür", value: "Yüzük" },
        { label: "Derece", value: "Unique (Old serisi)" },
        { label: "Sınıf", value: "Tümü" },
        { label: "Ekstra", value: "Saldırı gücü bonusu" },
      ],
    },
  },
  {
    key: "gryphon",
    meta: { image: "/items/ko-gryphon-pet.jpg", props: [{ label: "Tür", value: "Pet (Familiar)" }] },
  },
  {
    key: "snowman",
    meta: { image: "/items/ko-snowman-pet.jpg", props: [{ label: "Tür", value: "Pet (Familiar)" }] },
  },
];

const RO_MAP: { key: string; meta: StaticMeta }[] = [
  {
    key: "asedai",
    meta: { image: "/items/ro-asedai-sword.jpg", props: [{ label: "Tür", value: "Kılıç" }] },
  },
  {
    key: "knight blade",
    meta: { image: "/items/ro-knight-blade.jpg", props: [{ label: "Tür", value: "Kılıç" }] },
  },
  {
    key: "magic ring",
    meta: { image: "/items/ro-magic-ring.jpg", props: [{ label: "Tür", value: "Yüzük" }] },
  },
  {
    key: "tarian shield",
    meta: { image: "/items/ro-tarian-shield.jpg", props: [{ label: "Tür", value: "Kalkan" }] },
  },
  {
    key: "phoenix",
    meta: { image: "/items/ro-phoenix-pet.jpg", props: [{ label: "Tür", value: "Pet (Familiar)" }] },
  },
];

/* ---------------- Para birimleri ---------------- */

function currencyVisual(kind: "GB" | "KC" | "UC" | "VP" | "RP", amount: string | null): ItemVisual {
  const images: Record<string, string> = {
    GB: "/items/currency-gb.jpg",
    KC: "/items/currency-kc.jpg",
    UC: "/items/currency-uc.jpg",
    VP: "/items/currency-vp.jpg",
    RP: "/items/currency-rp.jpg",
  };
  const labels: Record<string, string> = {
    GB: "Gold Bar (GB)",
    KC: "Knight Cash (KC)",
    UC: "Unknown Cash (UC)",
    VP: "Valorant Points (VP)",
    RP: "Riot Points (RP)",
  };
  const teslim: Record<string, string> = {
    GB: "Oyun içi teslim",
    KC: "Hesaba tanımlanır",
    UC: "ID üzerinden anında",
    VP: "ID üzerinden anında",
    RP: "ID üzerinden anında",
  };
  const props: ItemProperty[] = [{ label: "Tür", value: labels[kind] }];
  if (amount) props.push({ label: "Miktar", value: amount });
  props.push({ label: "Teslim", value: teslim[kind] });
  return { image: images[kind], bonus: null, properties: props };
}

/* ---------------- Ana çözümleyici ---------------- */

export function getItemVisual(input: {
  gameSlug: string;
  itemName?: string | null;
  title?: string | null;
  category?: string | null;
}): ItemVisual {
  const name = input.itemName || input.title || "";
  const n = trLower(name);
  const bonus = parseBonus(name);
  const base: ItemVisual = { image: null, bonus, properties: [] };
  const withBonus = (v: ItemVisual): ItemVisual => {
    if (v.bonus == null && bonus != null) {
      v.properties = [...v.properties, { label: "Basım Seviyesi", value: `+${bonus}` }];
      v.bonus = bonus;
    }
    return v;
  };

  if (input.gameSlug === "cs2") {
    const v = cs2Visual(name);
    if (v) return withBonus(v);
    return base;
  }

  if (input.gameSlug === "knight-online" || input.gameSlug === "rise-online") {
    if (input.category === "GB" || n.includes("gold bar")) {
      return currencyVisual("GB", null);
    }
    if (input.category === "KC" || n.includes("knight cash")) {
      return withBonus(currencyVisual("KC", parseAmount(name)));
    }
    const map = input.gameSlug === "knight-online" ? KO_MAP : RO_MAP;
    const hit = map.find((e) => n.includes(e.key));
    if (hit) {
      return withBonus({
        image: hit.meta.image,
        pixelated: hit.meta.pixelated,
        bonus,
        properties: [...hit.meta.props],
      });
    }
    // RO/KO bilinmeyen item: kategori ipucu
    const catProps: Record<string, string> = {
      ITEM: "Eşya",
      PET: "Pet (Familiar)",
      ACCOUNT: "Hesap",
    };
    if (input.category && catProps[input.category]) {
      base.properties = [{ label: "Tür", value: catProps[input.category] }];
    }
    return withBonus(base);
  }

  if (input.gameSlug === "pubg-mobile") {
    return currencyVisual("UC", parseAmount(name));
  }
  if (input.gameSlug === "valorant") {
    return currencyVisual("VP", parseAmount(name));
  }
  if (input.gameSlug === "league-of-legends") {
    if (input.category === "ACCOUNT" || n.includes("hesap")) {
      const props: ItemProperty[] = [{ label: "Tür", value: "Hesap" }];
      if (n.includes("challenger")) props.push({ label: "Lig", value: "Challenger (TR)" });
      if (n.includes("tüm şampiyon")) props.push({ label: "İçerik", value: "Tüm şampiyonlar açık" });
      return { image: null, bonus: null, properties: props };
    }
    return currencyVisual("RP", parseAmount(name));
  }

  return withBonus(base);
}

/* Terminaldeki enstrümanlar için küçük görsel */
export function instrumentImage(gameSlug: string, productKey: string): string | null {
  const n = trLower(productKey);
  if (gameSlug === "cs2") {
    const key = Object.keys(CS2_MAP).find((k) => n.includes(k));
    return key ? CS2_MAP[key].image : null;
  }
  if (productKey.startsWith("GB:")) return "/items/currency-gb.jpg";
  if (gameSlug === "pubg-mobile") return "/items/currency-uc.jpg";
  if (gameSlug === "valorant") return "/items/currency-vp.jpg";
  if (gameSlug === "league-of-legends") {
    return n.includes("hesap") ? null : "/items/currency-rp.jpg";
  }
  return null;
}
