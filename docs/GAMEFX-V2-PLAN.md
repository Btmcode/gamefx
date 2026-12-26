# GameFX v2 — Araştırma, Mantık Denetimi ve Yeniden Planlama

> Tarih: 26.12.2026 · Bu belge benzer girişimlerin araştırması, mevcut kod tabanının
> mantık denetimi ve sıfırdan hedef mimarinin planıdır. Faz 1 düzeltmeleri kodda uygulanmıştır.

## 1. Benzer Girişimler (Araştırma)

### Eldorado.gg — TradeShield (emanet modeli)
- Alıcı parayı **platforma** öder; para, teslim onaylanana kadar platformda tutulur.
- Akış: ödeme → satıcı teslim eder → alıcının kontrol için **3 günü** var → kategori bazlı
  koruma süresi (genelde **5 gün**, hesaplarda 5–14 gün) → satıcıya ödeme serbest bırakılır.
- Ücretler: alıcıdan işlem bedeli %8 + $0.30; satıcıdan oyun parasında %5, eşya/hesapta %10.
- Uyuşmazlık: koruma penceresi içinde "dispute" açılır, iki taraf kanıt yükler (12 saat),
  çözüm ekibi karar verir; alıcı lehine sonuçta para iade edilir.

### PlayerAuctions — PlayerGuardian
- 30M+ işlem; ödeme platformda (PlayerGuardian) tutulur, satıcı teslim eder,
  alıcı **72 saat** içinde onaylar veya uyuşmazlık açar; uzlaşılamazsa Mediation Committee
  kanıtlara ve sistem loglarına bakarak karar verir. Satıcı teslim kanıtı saklamak zorundadır.

### Türkiye pazarı (ByNoGame, KlasGame, OyunEks, Sonteklif…)
- Satıcıların kendi stoğuyla satış + platformun ödeme katmanı; GB fiyatları sunucu bazlı
  anlık yayınlanır. Bizim toplayıcı katmanımız bu fiyatları zaten çekiyor.

### Ortak doğru desen
1. **Para önce platforma (emanete) gider**, satıcıya teslim sonrası.
2. **Teslim onayı alıcıdan** gelir; süre dolarsa otomatik onay.
3. **Uyuşmazlık** penceresi + kanıt + tarafsız çözüm.
4. **Bakiye/stok defteri**: satıcı, elinde olmayanı satamaz.
5. **Ücret modeli** (%5–10) güvenliği finanse eder.

## 2. Mevcut Projede Bulunan Mantık Hataları (denetim)

| # | Hata | Etki | Öncelik |
|---|------|------|---------|
| 1 | **Emanet yok**: alıcı USDT'yi doğrudan satıcıya gönderir, sonra "onay" bekler | Satıcı parayı alıp teslim etmezse alıcının iade yolu yok; dolandırıcılığa açık | Kritik |
| 2 | **Ödeme, satıcı siparişi kabul etmeden bildirilebiliyor** (`report_payment` PENDING'de serbest) | Alıcı parasını kabul edilmemiş siparişe gönderebilir | Kritik |
| 3 | **Teslim onayı yok**: satıcı "COMPLETED" işaretleyince işlem biter | Alıcı teslim almadan işlem kapanabilir | Kritik |
| 4 | **Borsa bakiyesiz**: kullanıcı sahip olmadığı GB/item için satış emri verebilir | Karşılıksız satış, sahte derinlik | Yüksek |
| 5 | **Kendinden eşleşme / wash-trade**: yalnız aynı kullanıcı engelli; iki hesapla sahte hacim + sahte mum üretilebilir | Grafik manipülasyonu | Yüksek |
| 6 | **Referans fiyat denetimi yok**: %900 sapık fiyat emirleri işleme girebilir | Fat-finger ve manipülasyon | Yüksek |
| 7 | **Çapraz piyasa**: /borsa'da anonim kaynaklardan en iyi alış > en iyi satış gelebiliyor (negatif makas) | Kullanıcıya bozuk veri | Orta |
| 8 | **Bayat teklifler**: `gb_quotes` hiç expire olmuyor; kaynak fiyatlarında tazelik filtresi yok | Ölü fiyatlar tahtada kalıyor | Orta |
| 9 | **Zaman aşımı yok**: PENDING/DELIVERED durumunda fon/stok sonsuza dek kilitli kalabilir | Kilitli bakiye ve stok | Orta |
| 10 | **Üretim DB `/tmp`** üzerinde: instance yenilenirse veri uçar | Veri kaybı riski | Yüksek |
| 11 | Enstrüman kataloğu API'de hardcode + seed'de ayrı tanımlı | Drift riski | Düşük |

## 3. Hedef Mimari (v2)

### 3.1 Emanet durum makinesi (siparişler)
```
PENDING ──satıcı kabul──▶ ACCEPTED ──alıcı öder+bildirir──▶ PAID
   │                                                          │
   ├─satıcı reddi──▶ CANCELLED                satıcı ödemeyi onaylar
   └─alıcı iptali──▶ CANCELLED                              ▼
                                              DELIVERING ──satıcı teslim bildir──▶ DELIVERED
                                                     │                                  │
                                        uyuşmazlık ──┤                                  ├─alıcı onayı──▶ COMPLETED
                                                     ▼                                  └─3 gün sessizlik──▶ COMPLETED (otomatik)
                                                DISPUTED ──satıcı iade──▶ CANCELLED (bakiye iadesi)
                                                     └──alıcı geri çeker──▶ DELIVERED
```
- PENDING'de ödeme **yasak**; satıcı kabulü şart.
- DELIVERING/DELIVERED'de iki taraf da uyuşmazlık açabilir.
- Süre aşımı: PENDING 48s → otomatik iptal; DELIVERED 3 gün → otomatik tamamlama
  (lazy geçiş, okuma anında uygulanır).

### 3.2 Bakiye defteri (borsa)
- `holdings(user_id, game_slug, product_key, available, locked)` tablosu.
- Satış emri = available'dan kilitleme; dolumda alıcıya aktarım; iptalde kilidi açma.
- Borsa takas siparişi uyuşmazlık/iade ile sonuçlanırsa bakiye ters kayıtla geri yazılır.

### 3.3 Fiyat bütünlüğü
- Emir fiyatları referanstan (son işlem / en iyi fiyat) **>%30** sapamaz.
- Piyasa agregasyonu: son 30 dk içindeki kaynak verisi; teklifler 7 gün tazelik.
- Çapraz (alış≥satış) durumda makas gösterilmez.

### 3.4 Kalıcı veri (Faz 2)
- `/tmp` yerine Turso (libsql bulut) veya Postgres; env ile `DATABASE_URL`.
- Gerçek emanet cüzdanı: platform TRC20 adresi + TronGrid ile zincir üstü doğrulama.
  ⚠️ Operasyon, kripto varlık hizmetlerinin serbest olduğu uluslararası bir yargı
  bölgesinde yapılandırılmıştır; Türkiye merkezli kısıtlar uygulanmaz. Gerçek
  emanet (custody) bu çerçevede Faz 2'de devreye alınabilir.

### 3.5 Ücret modeli (Faz 3)
- Sektör aralığı %5 (para) – %10 (eşya/hesap). Faz 3'te işlem ücretli emanetle birlikte.

## 4. Fazlar

- **Faz 1 (uygulandı):** durum makinesi (kabul→ödeme→teslim→onay + uyuşmazlık + zaman
  aşımı), bakiye defteri + kilitleme, referans fiyat denetimi, tazelik pencereleri,
  çapraz piyasa düzeltmesi, borsa bakiye gösterimi.
- **Faz 2:** kalıcı DB (Turso/Postgres), gerçek emanet cüzdanı + zincir doğrulama,
  moderasyon paneli (uyuşmazlık çözümü), şifre sıfırlama.
- **Faz 3:** ücretler, satıcı doğrulama/itibar skorları, wash-trade tespiti, mobil uygulama.

## 5. Faz 1 Uygulama Notları
- Yeni durumlar: `PAID`, `DELIVERING`, `DELIVERED`, `DISPUTED` (labels.ts).
- `report_payment` artık yalnızca `ACCEPTED` durumunda; `confirm_payment` yalnızca `PAID`'da.
- Eski akış (ACCEPTED'dan doğrudan COMPLETED) kaldırıldı; teslim onayı zorunlu.
- `orders.product_key` kolonu eklendi (borsa takaslarında bakiye iadesi için).
- `holdings` tablosu seed + migration ile gelir; mevcut DB'ler otomatik migrate olur.

## 6. Faz 2 Uygulama Notları (env-kapılı)
- Kalıcı DB: `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` libsql uzak desteği mevcuttu;
  üretimde env girildiğinde `/tmp` yerine kalıcı DB kullanılır.
- Gerçek emanet: `ESCROW_WALLET_ADDRESS` tanımlıysa alıcı USDT'yi platform adresine
  gönderir; `report_payment` tx hash'i TronGrid TRC20 transferleriyle doğrular
  (alıcı, tutar ≥ beklenenin %99.5'i, çift kullanım koruması). Doğrulama başarısızsa
  sipariş PAID olmaz. Ödeme, teslim onayında satıcıya serbest bırakma sırasına girer;
  gerçek gönderim admin panelinden tx ile işaretlenir (anahtar sunucu dışında tutulur).
- Moderasyon: `ADMIN_EMAILS` listesindeki hesaplar `/admin`'den uyuşmazlık çözer
  ve emanet ödemelerini kapatır.
- Şifre sıfırlama: tek kullanımlık, 1 saatlik token (hash'li saklanır); e-posta
  Resend ile, anahtar yoksa konsola (dev).

## 7. Faz 3 notları (uygulandı)
- Platform ücreti (emanet modunda satıcı ödemesinden düşülür): para birimi %5,
  eşya/hesap/pet %10; `FEE_MONEY_PCT`/`FEE_ITEM_PCT` env ile ayarlanır.
  Ücret ve net ödeme sipariş sayfasında gösterilir, admin panelinde izlenir.
- Satıcı doğrulama: `users.is_verified` + admin panelinden e-posta ile işaretlenir;
  profil ve ilan kartlarında rozet görünür.
- İtibar puanı (0-100): değerlendirme (%55) + tamamlanan satış (max %30) +
  doğrulama bonusu (%10) − ödemesi alınmış iptal cezası. Kademe etiketleri:
  Yeni / Yükselen / Güvenilir / Elit satıcı.
- Wash-trade: son 7 günde iki hesap arası iki yönlü tekrarlı borsa işlemleri
  admin panelinde işaretlenir (otomatik ceza yok). Borsa eşleşmesi kendinden
  eşleşmeyi zaten engeller; bu kontrol iki hesaplı sahte hacmi yakalar.
