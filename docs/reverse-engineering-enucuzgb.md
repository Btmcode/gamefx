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

Bu fiyatlar, seed verisindeki varlıkların `basePrice` referansları olarak alınmıştır.

## 5. GameFX'e Dönüşüm

| enucuzgb kavramı | GameFX karşılığı |
|---|---|
| Oyun | `games` tablosu (Knight Online, Rise Online) |
| Sunucu | `servers` tablosu |
| GB / eşya ilanı | `assets` tablosu (symbol: `KO-ATLAS-GB`) |
| Günlük fiyat değişimi | `basePrice` vs `price` (24s değişim %) |
| Fiyat geçmişi grafiği | `price_points` tablosu |
| Satıcı fiyatları | Simülasyon motoru (her 3 sn tick) |
| Kullanıcı işlemleri | `trades`, `holdings`, `users.cash` |

## 6. Telif Notu

- enucuzgb.com'a ait logo, ikon, ekran görüntüsü veya metin içeriği projede **bulunmaz**.
- İkonlar uygulama içi basit SVG yollarıdır (`src/components/AssetIcon.tsx`).
- Oyun/item adları ve fiyatlar olgusal veridir; ticari marka sahiplerine aittir.
  GameFX bir hayran/egitim simülasyonudur ve oyun şirketleriyle bağlantılı değildir.
