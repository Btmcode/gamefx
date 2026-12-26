# Tersine Mühendislik Analizi — enucuzgb.com

> Bu doküman, GameFX projesinin veri modelinin nasıl türetildiğini belgeler.
> Analiz, REA ("Reverse Engineer Anything", github.com/morluto/rea) metodolojisi
> referans alınarak, sitenin herkese açık sayfalarının gözlemlenmesiyle yapılmıştır.
> Siteye ait kod, görsel, logo veya içerik **kopyalanmamıştır**; yalnızca kamuya açık
> olgusal bilgiler (oyun adları, sunucu adları, eşya adları, fiyat verisi) kullanılmıştır.

## 1. Site Profili

enucuzgb.com, Türkiye merkezli bir **oyun GB (Gold Bar) fiyat karşılaştırma ve
oyuncu pazarı** sitesidir. Ana işlevleri:

- Oyunlara ve sunuculara göre GB alış/satış fiyatlarını satıcılar arasında karşılaştırma
- Oyuncuların eşya (item) ilanları — başlık, sunucu, fiyat (₺), satıcı
- Duyurular ve forum

## 2. Gözlemlenen Veri Modeli

```
Oyun (Game)
└── Sunucu (Server)
    └── Varlık (Asset: GB / eşya)
        ├── Güncel fiyat (₺)
        ├── Referans (günlük) fiyat
        └── Fiyat geçmişi

Satıcı (Seller) — fiyat toplayan kaynaklar:
  sonteklif, bynogame, kopazar, klasgame, oyuneks,
  gamesatis, bursagb, kabasakal, oyunfor

Oyuncu İlanı (Player Listing):
  eşya adı + sunucu + fiyat (₺) + satıcı adı
```

## 3. Oyunlar ve Sunucular (gözlemlenen)

| Oyun | Sunucular |
|---|---|
| Knight Online | ATLASNEW, ORACLENEW, LUNANEW, CARNACNEW, ZEROBİRLEŞİK, DRYADS, DESTAN, MINARK, OREADS |
| Rise Online | GÖKTÜRK, GORDON, ARES, ZENON (gözlemlenen) |
| Rise Mobile | (sitede listeleniyor) |

GameFX seed verisinde sunucu adlarının kısa biçimi (ATLAS, ORACLE, ...) kullanılır.

## 4. Örnek Eşya/Fiyat Gözlemleri (analiz anı)

- `+8 Enion Bow` — ATLAS — 21.500 ₺
- `+7 Lobo Hammer` — CARNAC — 27.000 ₺
- `Chitin Shield` — ORACLE — 60.000 ₺
- `Hepa's Iron Bow +8` — 42.500 ₺

Bu fiyatlar, seed verisindeki demo ilanların fiyat referansları olarak alınmıştır.

## 5. GameFX'e Dönüşüm

| enucuzgb kavramı | GameFX karşılığı |
|---|---|
| Oyun | `games` tablosu (Knight Online, Rise Online) |
| Sunucu | `servers` tablosu |
| GB / eşya ilanı | `listings` tablosu (kullanıcı ilanları: başlık, fiyat ₺, stok, satıcı) |
| Satıcı alış/satış fiyatları | `gb_quotes` tablosu → GB Borsası tahtası (en iyi alış/satış, makas) |
| Oyuncu pazarı | `orders` (sipariş akışı), `messages` (taraflar arası mesajlaşma), `reviews` (satıcı puanı) |
| Satıcı kaynakları | Kayıtlı kullanıcılar (demo seed'inde gözlemlenen satıcı adlarıyla hesaplar) |

> Not: GameFX'in ilk sürümünde fiyatlar bir simülasyon motoruyla türetiliyordu.
> Kullanıcı geri bildirimiyle bu kaldırıldı; tahta ve ilanlar artık gerçek
> kullanıcı girişlerine dayanır. Seed verisindeki fiyatlar/ilanlar yalnızca
> ilk kurulum demosudur.

## 6. Telif Notu

- enucuzgb.com'a ait logo, ikon, ekran görüntüsü veya metin içeriği projede **bulunmaz**.
- İkonlar uygulama içi basit SVG yollarıdır (`src/components/AssetIcon.tsx`).
- Oyun/item adları ve fiyatlar olgusal veridir; ticari marka sahiplerine aittir.
  GameFX bir hayran projesidir ve oyun şirketleriyle bağlantılı değildir.

## 7. Resmi API İncelemesi (2026-12-26)

EnUcuzGB'nin herkese açık dokümante bir REST API'si vardır
(`https://www.enucuzgb.com/api/docs/`):

- **API v1 (Fiyat Geçmişi):** `GET /api/v1/prices/current`, `/prices/compare`,
  `/prices/history`, `/prices/stats`, `/catalog/games|servers|sources`.
  Oyun kodları: `knight`, `rise`, `risemobile`. Fiyatlar `*_price_int / 10000`
  (TRY) olarak da döner; `status=1` ve null olmayan fiyatlar kullanılmalıdır.
  Collector veriyi ~30 sn'de bir günceller.
- **API v2 (Canlı Pazar/USKO):** `/api/v2/items`, `/market/live`, `/market/history`.
- **Kimlik:** `X-API-Key` başlığı zorunlu; anahtarsız istek `401` döner.
  Anahtar herkese açık bir formla verilmiyor — EnUcuzGB ekibi seçilmiş
  hesaplara elle açıyor (ücretli planlar: Basic 15, Pro 120, Enterprise
  300 istek/dk; v1+v2 aynı sayaca girer). Doküman, anahtarın yalnızca
  sunucu tarafında kullanılmasını ve sonuçların ~30 sn önbelleğe alınmasını öneriyor.

GameFX entegrasyonu bu kurallara uygun tasarlandı (`src/lib/enucuzgb.ts`):
anahtar yalnızca sunucu env'inde (`ENUCUZGB_API_KEY`) tutulur, yanıtlar 30 sn
önbelleklenir, kaynak logoları (`image_url`) kullanılmaz — yalnızca kaynak adı
ve fiyat gösterilir. Anahtar yoksa `/borsa` GameFX kullanıcı teklifleriyle çalışır.
