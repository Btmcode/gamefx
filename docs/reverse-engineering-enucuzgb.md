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

## 8. Veri Kaynağı Mimarisi ve Bağımsız Toplama Yolu (2026-12-26)

### 8.1 EnUcuzGB veriyi nasıl alıyor?

- **GB fiyatları (v1):** EnUcuzGB bir toplayıcıdır; fiyatları kendisi üretmez.
  Kaynak satıcı sitelerinden (özel anlaşmalı/"kaynak" statülü firmalar) ~30 sn'de
  bir çeker (API'deki `source_refreshed_at` alanı bunu doğrular) ve kendi
  veritabanında birleştirir. Aynı modeli kullanan başka toplayıcılar da mevcut
  (KoUcuzGB, GB Takip, gbhesap) — hepsi aynı satıcı evrenini izler.
- **Canlı Pazar (v2):** `USKO_MERCHANT` kaynağı oyun içindeki pazarcıları tarar
  (item, tüccar adı, kanal, `pos_x/pos_z` koordinatları bunu gösteriyor):
  bu, oyun istemcisi/bot gerektirir. Aynı yolu izlemek oyun ToS'unu ihlal eder
  ve pratik değildir → GameFX bu katmanı kopyalamaz (yalnızca resmî v2 API
  anahtarı varsa kullanılır).

### 8.2 Kaynak satıcı evreni (gözlemlendi)

| Satıcı | Alan adı | Fiyat sayfası biçimi | Çekilebilir mi? |
|---|---|---|---|
| SonTeklif | sonteklif.com | E-ticaret ürün kartları; anonim çekimde USD fiyat | Ertelendi (USD çeviri + ürün bazlı sayfalar) |
| KoPazar | kopazar.com | Temiz fiyat tablosu (1M/10M) | **HAYIR** — robots.txt bildirimi toplu fiyat çıkarımını yasaklıyor |
| ByNoGame | bynogame.com | Kategori kartları: satış ₺ + "₺'den Bize Sat" alış (10M) | Evet (robots: Allow) |
| OyunEks | oyuneks.com | Kategori kartları: SELL/BUY ₺ (1M/10M) | Evet (robots: Allow, Content-Signal açık) |
| KlasGame | klasgame.com | /goldbar hub tablosu (Alış/Satış ₺, 1M) + KO kategori (yalnız satış) | Evet (robots: Allow) |

### 8.3 GameFX'in bağımsız toplama yolu (`src/lib/collector.ts`)

EnUcuzGB'ye hiç ihtiyaç duymadan aynı yöntem: satıcıların **herkese açık**
fiyat sayfaları sunucuda 5 dk'da bir çekilir, 1 GB başına TRY'ye normalize
edilir (çarpan = 100 / birimM; birim 1M/10M/100M olabilir) ve `source_quotes`
tablosuna yazılır. `/borsa` bu değerleri "Kaynaklardan Canlı Fiyatlar" olarak
gösterir. Kurallar:

- Dürüst User-Agent (`GameFX-Borsa/1.0`), 10 sn timeout, hata durumunda ısrar yok;
  son başarılı değerler DB'de saklanır.
- **KoPazar bilinçli olarak hariçtir** (robots.txt yasağı). İstemediği bilinen
  hiçbir kaynaktan veri çekilmez.
- OyunEks etiket tuzağı: kartlardaki **SELL = satıcının alış teklifi**,
  **BUY = satıcının satış teklifidir** (ziyaretçi perspektifi). Doğrulama
  (alış < satış) ters eşlemeyi yakalar.
- Kill-switch: `EXTERNAL_SOURCES_DISABLED=1`.
- Parser testleri: `scripts/test-collector.ts` (gözlemlenen kart metinleriyle).

Katman sırası: EnUcuzGB resmî API (anahtar varsa) → kaynak toplayıcı →
GameFX kullanıcı teklifleri. Her katman bağımsız çalışır; biri eksikse
diğerleri devreye girer.

### 8.4 Üretim durumu (26.12.2026, Vercel doğrulaması)

- **KlasGame: çalışıyor.** Vercel sunucu fonksiyonundan çekim başarılı;
  /borsa'da KO (10 sunucu, satış) + Rise (Aarvad/Galantis, alış+satış)
  canlı satırları gerçek değerlerle görünüyor.
- **ByNoGame / OyunEks: çekilemedi.** İki satıcı da Cloudflare bot koruması
  kullanıyor; Vercel datacenter IP'lerinden gelen istekler engelleniyor
  (parser'lar testlerde doğrulandı, ancak canlı çekim veri döndürmüyor).
  Tarayıcı taklidi (UA spoofing) bilinçli olarak yapılmadı.
- Sonuç: tablo şu an KlasGame ile besleniyor; diğer kaynaklar koruması
  kalktığında/izin verildiğinde otomatik devreye girer (5 dk'lık tazeleme
  döngüsüyle). Sonteklif de ileride USD→TRY çevirisiyle eklenebilir.
