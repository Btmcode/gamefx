# GameFX — Online Oyun Borsası

Knight Online ve Rise Online item/GB piyasası üzerine kurulu, tam fonksiyonel bir
**borsa simülasyonu**: canlı dalgalanan fiyatlar, grafikler, al/sat emirleri,
portföy takibi ve liderlik tablosu.

Veri modeli, [enucuzgb.com](https://www.enucuzgb.com/) sitesinin tersine mühendislik
(RE) analizinden türetilmiştir — detaylar için bkz.
[`docs/reverse-engineering-enucuzgb.md`](docs/reverse-engineering-enucuzgb.md).

## Özellikler

- **Canlı piyasa simülasyonu** — her varlık için geometrik Brownian-benzeri fiyat
  motoru (volatilite türe göre değişir, taban fiyata ortalama geri dönüş uygular),
  3 saniyede bir tick; piyasa sayfası canlı akar ve fiyat hareketlerinde yanıp söner.
- **Piyasa sayfası** — oyun/sunucu/tür filtreleri, arama, sıralama.
- **Varlık detay** — fiyat grafiği (Recharts), istatistikler, son işlemler, al/sat paneli.
- **Kimlik & portföy** — e-posta/şifre ile kayıt-giriş (bcrypt + HMAC imzalı cookie),
  100.000 ₺ sanal bakiye, ortalama maliyet takibi, gerçekleşmemiş K/Z.
- **Liderlik tablosu** — toplam varlığa göre sıralama.
- **Demo verisi** — 2 oyun, 13 sunucu, ~100 varlık, 120'şer fiyat noktası ve
  8 demo kullanıcı (şifre: `demo1234`, örn. `gamefx_demo@gamefx.io`).

## Teknolojiler

| Katman | Seçim |
|---|---|
| Framework | Next.js 14 (App Router) + React 18 + TypeScript |
| Styling | Tailwind CSS |
| Grafik | Recharts |
| Veritabanı | Node'un yerleşik `node:sqlite`'i (sıfır bağımlılık; Postgres DDL'i `docs/schema.sql`) |
| Auth | bcryptjs + HMAC-SHA256 imzalı httpOnly cookie |
| Deploy | Vercel uyumlu |

> Not: Uygulama ilk olarak Prisma + PostgreSQL mimarisiyle tasarlandı; ancak
> `node:sqlite` sayesinde kurulum gerektirmeyen, her ortamda çalışan bir veri katmanı
> tercih edildi. Prisma şeması referans olarak `docs/schema.prisma.reference`
> dosyasında durur; Postgres'e geçiş yolu `docs/schema.sql` + `src/lib/db.ts`
> repository fonksiyonlarının taşınmasıdır.

## Kurulum

Gereksinim: **Node.js ≥ 22** (yerleşik sqlite için).

```bash
npm install
npm run setup        # veritabanını oluşturur + demo verisini yükler
npm run dev          # http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## Sayfalar & API

| Rota | Açıklama |
|---|---|
| `/` | Ana sayfa: GB fiyatları, en çok artan/düşenler, oyunlar |
| `/piyasa` | Canlı piyasa tablosu (filtreli) |
| `/varlik/[symbol]` | Varlık detayı + grafik + al/sat |
| `/portfoy` | Portföy ve işlem geçmişi (giriş gerekli) |
| `/liderlik` | Liderlik tablosu |
| `/giris`, `/kayit` | Giriş / kayıt |

| API | Açıklama |
|---|---|
| `POST /api/auth/register` | Kayıt (100.000 ₺ bakiye) |
| `POST /api/auth/login` · `/logout` | Oturum |
| `GET /api/assets?game=&server=&kind=&q=` | Filtreli varlık listesi |
| `POST /api/trade` | `{ symbol, side: BUY/SELL, qty }` |
| `GET /api/portfolio` | Portföy özeti |

## Proje Yapısı

```
src/
  app/            sayfalar + API route'ları (App Router)
  components/     Header, PriceChart, TradePanel, AssetIcon
  lib/            db.ts (sqlite repository), simulation.ts (fiyat motoru),
                  auth.ts (oturum), format.ts, math.ts
scripts/seed.cjs  demo veri üreteci
docs/             RE analizi + şema referansları
```

## Yasal Not

Bu proje bir eğitim/simülasyon çalışmasıdır. Oyun adları ve markalar ilgili
sahiplerinin mülküdür; enucuzgb.com'a ait hiçbir görsel/logo/metnin kopyası
projede bulunmaz. Fiyatlar simüle edilmiştir, gerçek para ile işlem yapılmaz.
