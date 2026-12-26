export const CATEGORIES = ["GB", "ITEM", "KC", "PET", "ACCOUNT", "CURRENCY", "OTHER"] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  GB: "Gold Bar (GB)",
  ITEM: "Eşya",
  KC: "Knight Cash",
  PET: "Pet",
  ACCOUNT: "Hesap/Karakter",
  CURRENCY: "Oyun Parası",
  OTHER: "Diğer",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: "Satıcı Onayı Bekliyor",
  ACCEPTED: "Kabul Edildi — Ödeme Bekleniyor",
  PAID: "Ödeme Bildirildi — Satıcı Onayı Bekleniyor",
  DELIVERING: "Ödeme Onaylandı — Teslimat Bekleniyor",
  DELIVERED: "Teslim Edildi — Alıcı Onayı Bekleniyor",
  DISPUTED: "Uyuşmazlık — Çözüm Bekleniyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal Edildi",
};

export const LISTING_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Aktif",
  SOLD: "Satıldı",
  PASSIVE: "Pasif",
};

export function iconForCategory(category: string): string {
  switch (category) {
    case "GB":
      return "gb";
    case "KC":
      return "kc";
    case "PET":
      return "pet";
    default:
      return "item";
  }
}

export const LISTING_ICONS = [
  "item",
  "gb",
  "kc",
  "bow",
  "hammer",
  "axe",
  "sword",
  "staff",
  "shield",
  "ring",
  "belt",
  "earring",
  "pet",
];

export function orderStatusCls(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "bg-up/15 text-up";
    case "CANCELLED":
      return "bg-down/15 text-down";
    case "ACCEPTED":
      return "bg-brand2/15 text-brand2";
    default:
      return "bg-amber-400/15 text-amber-300";
  }
}
