/* Parser testleri — fetch_page ile GÖZLEMLENEN gerçek kart metinlerinden
 * türetilmiş fixture HTML'leri üzerinde çalışır (ağ erişimi gerekmez).
 * Kullanım: npx tsx scripts/test-collector.ts
 */
import {
  parseTrNumber,
  parseByNoGame,
  parseOyuneks,
  parseKlasGameGoldbar,
  parseKlasGameCategory,
  type ParsedQuote,
} from "../src/lib/collector";

let failures = 0;
function check(label: string, cond: boolean, extra = "") {
  if (cond) {
    console.log(`  ✓ ${label}`);
  } else {
    failures++;
    console.log(`  ✗ ${label} ${extra}`);
  }
}
function find(rows: ParsedQuote[], name: string) {
  return rows.find((r) => r.serverName === name);
}

/* --- parseTrNumber --- */
check("1.200,50 → 1200.5", parseTrNumber("1.200,50") === 1200.5);
check("15,00 → 15", parseTrNumber("15,00") === 15);
check("120 → 120", parseTrNumber("120") === 120);
check("24,30 → 24.3", parseTrNumber("24,30") === 24.3);

/* --- ByNoGame (KO, 10M birim) --- */
const bynogameHtml = `
<div><h3>Knight Online Atlas Gold Bar GB (10 M)</h3><span>ByNoGame-Global</span>
<span>120TL</span><button>Şimdi Al</button><span>103 TL'den Bize Sat</span></div>
<div><h3>Knight Online Oracle Gold Bar GB (10 M)</h3><span>140TL</span>
<span>120 TL'den Bize Sat</span></div>
<div><h3>Knight Online Zero Gold Bar GB (10 M)</h3><span>24,30TL</span>
<span>22,3 TL'den Bize Sat</span></div>`;
const bg = parseByNoGame(bynogameHtml);
console.log("ByNoGame:", JSON.stringify(bg));
check("ATLAS 1030/1200", find(bg, "ATLAS")?.buyPrice === 1030 && find(bg, "ATLAS")?.sellPrice === 1200);
check("ORACLE 1200/1400", find(bg, "ORACLE")?.buyPrice === 1200 && find(bg, "ORACLE")?.sellPrice === 1400);
check("ZERO→ZEROBİRLEŞİK 223/243", find(bg, "ZEROBİRLEŞİK")?.buyPrice === 223 && find(bg, "ZEROBİRLEŞİK")?.sellPrice === 243);

/* --- OyunEks KO (1M + 10M karışık; SELL→alış, BUY→satış) --- */
const oyuneksKoHtml = `
<div><a>Carnac GB (1M)</a><a>Knight Online Goldbar</a><span>SELL</span><span>13,50 TL</span><span>BUY</span><span>15,00 TL</span></div>
<div><a>Atlas GB (1M)</a><span>SELL</span><span>10,50 TL</span><span>BUY</span><span>12,00 TL</span></div>
<div><a>Zero GB (10M)</a><span>SELL</span><span>22,30 TL</span><span>BUY</span><span>23,50 TL</span></div>`;
const oe = parseOyuneks(oyuneksKoHtml, "knight-online");
console.log("OyunEks KO:", JSON.stringify(oe));
check("CARNAC 1350/1500", find(oe, "CARNAC")?.buyPrice === 1350 && find(oe, "CARNAC")?.sellPrice === 1500);
check("ATLAS 1050/1200", find(oe, "ATLAS")?.buyPrice === 1050 && find(oe, "ATLAS")?.sellPrice === 1200);
check("ZERO 223/235", find(oe, "ZEROBİRLEŞİK")?.buyPrice === 223 && find(oe, "ZEROBİRLEŞİK")?.sellPrice === 235);

/* --- OyunEks Rise (Gold 10M; yakında açılacak sunucular atlanmalı) --- */
const oyuneksRiseHtml = `
<div><a>Galantis Gold 10M</a><a>Rise Online Gold</a><span>SELL</span><span>32,60 TL</span><span>BUY</span><span>34,80 TL</span></div>
<div><a>Aarvad Gold 10M</a><span>SELL</span><span>28,00 TL</span><span>BUY</span><span>31,00 TL</span></div>
<div><a>Göktürk Gold 10M</a><a href="#">Sales start 15 January 19:00 SOON</a></div>`;
const or = parseOyuneks(oyuneksRiseHtml, "rise-online");
console.log("OyunEks Rise:", JSON.stringify(or));
check("GALANTIS 326/348", find(or, "GALANTIS")?.buyPrice === 326 && find(or, "GALANTIS")?.sellPrice === 348);
check("AARVAD 280/310", find(or, "AARVAD")?.buyPrice === 280 && find(or, "AARVAD")?.sellPrice === 310);
check("GÖKTÜRK yok (SOON)", find(or, "GÖKTÜRK") === undefined);

/* --- KlasGame /goldbar (Rise, Alış/Satış ₺, 1M; stok dışı atlanır) --- */
const klasGoldbarHtml = `
<div><h3>Rise Online World Gordon Gold -1M</h3><p>1.000.000 Coins</p><p>—</p><p>9.999,00 ₺</p><p>Stok Dışı</p></div>
<div><h3>Rise Online World Galantis Gold - 1M</h3><p>1.000.000 Coins</p>
<p>Alış</p><p>3,25 ₺</p><p>Satış</p><p>3,45 ₺</p><p>Stokta</p></div>
<div><h3>Rise Online World Aarvad Gold - 1M</h3><p>1.000.000 Coins</p>
<p>Alış</p><p>2,95 ₺</p><p>Satış</p><p>3,15 ₺</p><p>Stokta</p></div>`;
const kg = parseKlasGameGoldbar(klasGoldbarHtml);
console.log("KlasGame goldbar:", JSON.stringify(kg));
check("GALANTIS 325/345", find(kg, "GALANTIS")?.buyPrice === 325 && find(kg, "GALANTIS")?.sellPrice === 345);
check("AARVAD 295/315", find(kg, "AARVAD")?.buyPrice === 295 && find(kg, "AARVAD")?.sellPrice === 315);
check("GORDON yok (stok dışı)", find(kg, "GORDON") === undefined);

/* --- KlasGame KO kategori (yalnız satış) --- */
const klasCatHtml = `
<div><h3>Carnac GB - 1M</h3><p>1.000.000 Coins</p><p>PlatformPC</p><p>Teslimat Bölgesi Carnac 6</p><p>15,00 ₺</p></div>
<div><h3>Zero - 10M</h3><p>10.000.000 Coins</p><p>23,50 ₺</p></div>
<div><h3>Zion GB - 100M</h3><p>Zion 100.000.000 Coins - stok bilgisi talep ediniz.</p><p>535,00 ₺</p></div>`;
const kc = parseKlasGameCategory(klasCatHtml);
console.log("KlasGame KO:", JSON.stringify(kc));
check("CARNAC satış 1500, alış null", find(kc, "CARNAC")?.sellPrice === 1500 && find(kc, "CARNAC")?.buyPrice === null);
check("ZERO satış 235", find(kc, "ZEROBİRLEŞİK")?.sellPrice === 235);
check("ZION satış 535", find(kc, "ZION")?.sellPrice === 535);

console.log(failures === 0 ? "\n✅ TÜM TESTLER GEÇTİ" : `\n❌ ${failures} test başarısız`);
process.exit(failures === 0 ? 0 : 1);
