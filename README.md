# GameFX — Online Oyun Pazarı ve GB Borsası

Knight Online ve Rise Online için **oyuncular arası gerçek pazar yeri**: kullanıcılar
item/GB/Knight Cash ilanı verir, alıcılar sipariş oluşturur, taraflar uygulama içinden
mesajlaşır, teslim sonrası puanlama yapılır. Ayrıca satıcıların sunucu bazlı GB
alış/satış tekliflerini gösteren bir **fiyat tahtası (borsa)** vardır.

Veri modeli ve katalog, [enucuzgb.com](https://www.enucuzgb.com/) sitesinin tersine
mühendislik (RE) analizinden türetilmiştir — bkz.
[`docs/reverse-engineering-enucuzgb.md`](docs/reverse-engineering-enucuzgb.md).

> Not: Bu sürüm bir fiyat simülasyonu **değildir**. Fiyatlar ve ilanlar gerçek
> kullanıcılar tarafından oluşturulur; demo verisi (seed) yalnızca ilk kurulumda
> sitreyi dolu göstermek içindir. Ödeme altyapısı (örn. iyzico/Stripe) ayrı bir
> merchant hesabı gerektirir — mevcut akışta ödeme, teslimat öncesi satıcıyla
> anlaşılır ve sipariş uygulama üzerinden yönetilir.

## Özellikler

- **Pazar** (`/pazar`) — oyun/sunucu/kategori filtreleri, arama, sıralama; ilan kartlarında
  satıcı puanı, stok ve görüntülenme.
- **İlan verme** (`/ilan-ver`, `/ilanlarim`) — başlık, kategori (GB/Eşya/KC/Pet/Hesap),
  fiyat, stok, birim, açıklama ve Discord/WhatsApp iletişim bilgileri; durum yönetimi
  (Aktif/Pasif/Satıldı), silme.
- **GB Borsası** (`/borsa`) — sunucu bazlı en iyi alış/satış özeti ve tüm satıcı
  teklifleri; giriş yapan satıcılar kendi teklifini ekleyip güncelleyebilir.
- **Sipariş sistemi** (`/siparisler`, `/siparis/[id]`) — alıcı sipariş oluşturur,
  satıcı onaylar, teslimi tamamlar; stok otomatik düşer. Her siparişte uygulama içi
  mesajlaşma ve tamamlanan alışverişte satıcıya yıldızlı puan/yorum.
- **Favoriler** ve **satıcı profilleri** (`/satici/[id]`) — puan ortalaması,
  tamamlanan satış sayısı, yorum geçmişi.
- **Hesap** — bcrypt şifre + HMAC imzalı httpOnly cookie oturumu; kayıtta isteğe
  bağlı Discord/WhatsApp/şehir bilgileri.

## Teknolojiler

| Katman | Seçim |
|---|---|
| Framework | Next.js 14 (App Router) + React 18 + TypeScript |
| Styling | Tailwind CSS |
| Veritabanı | `@libsql/client` (SQLite dosya / Turso) — `src/lib/db.ts` |
| Auth | bcryptjs + HMAC-SHA256 imzalı httpOnly cookie |
| Deploy | Vercel (bkz. aşağı) |

## Kurulum

Gereksinim: Node.js ≥ 20.

```bash
npm install
npm run setup     # data/gamefx.db oluşturur + demo verisi yükler
npm run dev       # http://localhost:3000
```

Demo hesaplar (şifre: `demo1234`): `gamefx_demo@gamefx.io` (alıcı),
`sonteklif@gamefx.io` ve diğer satıcılar (`bynogame@`, `kopazar@`, `klasgame@`,
`oyuneks@`, `gamesatis@`, `bursagb@`, `kabasakal@`, `oyunfor@` — hepsi `@gamefx.io`).

## Vercel Deploy

1. Vercel projesine şu ortam değişkenlerini tanımlayın:
   - `APP_SECRET` — uzun rastgele bir değer (oturum imzalama).
   - `SQLITE_PATH=/tmp/gamefx.db` — demo modu: uygulama boş veritabanını ilk
     açılışta otomatik seed eder. **Uyarı:** `/tmp` geçicidir; fonksiyon kapsayıcısı
     yenilendiğinde demo verisi geri yüklenir, kullanıcı verileri kalıcı olmayabilir.
   - **Kalıcı üretim için** Turso/libsql önerilir: `TURSO_DATABASE_URL` +
     `TURSO_AUTH_TOKEN` tanımlayın (aynı kod, değişken tanımıyla uzak veritabanına geçer).
2. Build komutu: `next build` (otomatik algılanır).

PostgreSQL şeması [`docs/schema.sql`](docs/schema.sql) içinde hazırdır.

## Canlı Fiyatlar (EnUcuzGB API)

EnUcuzGB'nin resmi **Fiyat Geçmişi API v1**'i (`/api/v1/prices/current`,
`/prices/compare`, `/catalog/*`) GameFX'e opsiyonel olarak bağlanabilir:

1. enucuzgb.com'da hesap açın ve API erişimi için site ekibiyle iletişime geçin
   (anahtarlar herkese açık formla verilmiyor; seçilmiş hesaplara elle açılıyor).
2. Anahtarı **yalnızca sunucu tarafında** tanımlayın:
   `ENUCUZGB_API_KEY=...` (Vercel > Settings > Environment Variables).
   Anahtarı tarayıcıya veya GitHub'a asla koymayın.
3. `/borsa` sayfası canlı tahtayı ve kaynak karşılaştırmasını gösterir
   (30 sn önbellek, plan limitleri: Basic 15/dk).

Anahtar tanımlı değilse `/borsa` GameFX kullanıcılarının teklifleriyle çalışır.
Ayrıntılar: [`src/lib/enucuzgb.ts`](src/lib/enucuzgb.ts) ve
[`docs/reverse-engineering-enucuzgb.md`](docs/reverse-engineering-enucuzgb.md) §7.

Aynı anahtar, v2 kapsamı da açılmışsa **Canlı Pazar**'ı (`/canli-pazar`) besler:
USKO oyun içi canlı pazarcı ilanları (item adı, tüccar, kanal, fiyat, koordinat).
v2 istemcisi: [`src/lib/canlipazar.ts`](src/lib/canlipazar.ts). Anahtarda v2 yoksa
veya kanal onaylı değilse sayfa durumu açıkça gösterir (403).

Anahtar hiç olmasa bile `/borsa`, **kaynak satıcı sitelerinden doğrudan** canlı
GB fiyatlarını çeker (herkese açık fiyat sayfalarından, 5 dk tazeleme). Bu,
EnUcuzGB'nin yaptığı toplama işinin bağımsız karşılığıdır; politika gereği
robots.txt'inde toplu fiyat çıkarımını yasaklayan kaynaklar (ör. KoPazar)
bilinçli olarak hariç tutulur. Üretimde KlasGame beslemesi aktif çalışıyor;
ByNoGame/OyunEks Cloudflare bot koruması nedeniyle Vercel'den çekilemiyor
(parser'lar hazır ve testli, kaynak açıldığında otomatik devreye girer).
Toplayıcı: [`src/lib/collector.ts`](src/lib/collector.ts), mimari notlar:
[`docs/reverse-engineering-enucuzgb.md`](docs/reverse-engineering-enucuzgb.md) §8.
Kapatmak için: `EXTERNAL_SOURCES_DISABLED=1`.

## Ödeme: USDT (3. parti firma yok)

Ödemeler tamamen **self-custodial**dır; iyzico/Stripe vb. bir ödeme kuruluşu
kullanılmaz ve GameFX paraya hiç temas etmez:

1. Satıcı, profiline (`/profil`) kendi USDT cüzdan adresini ve ağını tanımlar
   (varsayılan TRC20; BEP20/ERC20 de desteklenir).
2. Sipariş oluşturulurken TRY tutarının USDT karşılığı, o anki kurla siparişe
   kilitlenir (`USDT_TRY_RATE` env > CoinGecko > Binance açık kur verisi).
3. Alıcı ödemeyi **doğrudan satıcının adresine** yapar ve tx hash'i siparişe işler.
4. Satıcı ödemeyi kendi cüzdanında/explorer'da (TronScan/BscScan/Etherscan)
   doğrulayıp siparişten onaylar; ardından teslimatı tamamlar.

Yardımcılar: [`src/lib/usdt.ts`](src/lib/usdt.ts).

## Sayfalar & API

| Rota | Açıklama |
|---|---|
| `/` | Ana sayfa: GB tahtası özeti, son ilanlar, öne çıkan satıcılar |
| `/pazar` | İlan pazarı (filtreli) |
| `/ilan/[id]` | İlan detayı + satın al + satıcı iletişim |
| `/ilan-ver` | İlan oluştur (giriş gerekli) |
| `/ilanlarim` | İlan yönetimi |
| `/borsa` | GB alış/satış tahtası + teklif formu |
| `/canli-pazar` | USKO canlı pazarcı ilanları (EnUcuzGB API v2, anahtar-güdümlü) |
| `/profil` | Profil + USDT cüzdan adresi yönetimi |
| `/siparisler` | Alış/satış siparişleri |
| `/siparis/[id]` | Sipariş detayı: durum akışı, mesajlaşma, puanlama |
| `/favoriler` | Favori ilanlar |
| `/satici/[id]` | Satıcı profili: ilanlar, puanlar, yorumlar |

| API | Açıklama |
|---|---|
| `POST /api/auth/register` · `/login` · `/logout` | Oturum |
| `GET /api/catalog` | Oyunlar + sunucular kataloğu |
| `GET/POST /api/listings`, `GET/PATCH/DELETE /api/listings/[id]` | İlan CRUD |
| `GET/POST /api/orders`, `GET/PATCH /api/orders/[id]` | Siparişler |
| `POST /api/orders/[id]/messages` · `/reviews` | Mesaj / puan |
| `GET/POST /api/favorites` | Favoriler |
| `GET/POST/DELETE /api/quotes` | GB teklif tahtası |

## Proje Yapısı

```
src/
  app/            sayfalar + API route'ları (App Router)
  components/     Header, ListingCard, BuyBox, ListingForm, QuoteForm,
                  ChatBox, OrderActions, ReviewForm, FavoriteButton, ...
  lib/            db.ts (libsql repository + otomatik seed), auth.ts,
                  labels.ts, format.ts
scripts/          seedData.js (şema + demo veri), seed.cjs (yerel seed)
docs/             RE analizi + şema referansları
```

## Yasal Not

Bu proje bir pazar yeri uygulamasıdır. Oyun adları ve markalar ilgili sahiplerinin
mülküdür; enucuzgb.com'a ait hiçbir görsel/logo/metnin kopyası projede bulunmaz.
Alışverişler kullanıcılar arasında gerçekleşir; güvenliği sağlamak için teslimat
öncesi teyit ve ekran görüntüsü önerilir.

## Borsa Terminali (`/borsa-terminali`)

TradingView tarzı çok oyunlu borsa ekranı: **GB çiftleri** (KO/Rise sunucuları),
**CS2 skinleri**, **PUBG Mobile UC**, **LoL RP/hesapları** ve **Valorant VP**.
- Mum grafikleri ve hacim, gerçekleşen işlemlerden (`trades`) üretilir; GB çiftlerinde
  kaynak satıcı fiyat geçmişi (`quote_history`) çizgi yedeği olarak gösterilir.
- Emir defteri gerçek limit emirlerden (`trade_orders`) oluşur; fiyat-zaman önceliğiyle
  eşleşme `placeTradeOrder` ile yapılır. Her dolum bir USDT takas siparişi üretir.
- Satıcı cüzdanı yoksa takas siparişi yine oluşur; USDT tutarı canlı kur gelince hesaplanır.

API: `/api/trade/instruments`, `/book`, `/trades`, `/chart`, `/orders` (GET/POST),
`/orders/[id]` (PATCH iptal).
