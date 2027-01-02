// Bir dersin önceki dönemlerdeki harf dağılımı. ÖBS'nin herkese açık "Ders Not Dağılımı" sayfasından, giriş istemeden okunur.
import { cv, yuzdeYaz } from "./dil.js";
import { h, ikon, dis, yazSayi } from "./arac.js";
import { OBS, ACIK_ISTEK, denkDersler } from "./obs.js";
import { gectiMi } from "./onsart.js";

const EN_AZ = 5, DONEM = 6; // daha az kişilik dönem bir şey söylemez; en çok bu kadar dönem
const sonucBellek = new Map(), acikKodlar = new Set(), secilenDonem = new Map();
const sayfasi = (kod, yil) => `${OBS}/public/DersNotDagilimi?${new URLSearchParams({ bransKodu: kod.split(" ")[0], dersNo: kod.split(" ")[1], yil })}`;
// 202610: 2025-2026 güzü, 202620 baharı, 202630 yazı
const donemAdi = (k) => { const yil = Number(k.slice(0, 4)), t = k.slice(4); return t === "10" ? cv`Güz ${yil - 1}` : t === "20" ? cv`Bahar ${yil}` : t === "30" ? cv`Yaz ${yil}` : k; };

export function dagilimAyikla(html) {
  const ham = /const ALL_DATA = (\[.*?\]);/s.exec(html)?.[1];
  if (!ham) return [];
  return JSON.parse(ham).map((x) => ({ donem: String(x.DonemKodu), ad: donemAdi(String(x.DonemKodu)), dagilim: (x.Dagilim ?? []).map((y) => ({ harf: y.HarfNotu, sayi: Number(y.Sayi) || 0 })) }))
    .filter((x) => x.dagilim.reduce((t, y) => t + y.sayi, 0) >= EN_AZ);
}
async function yilAl(kod, yil) {
  const [bransKodu, dersNo] = kod.split(" ");
  const yanit = await fetch(`${OBS}/public/DersNotDagilimi/NotDagilimiSearch?${new URLSearchParams({ bransKodu, dersNo, yil })}`, ACIK_ISTEK);
  if (!yanit.ok) throw new Error(cv`Kepler ${yanit.status}`);
  return dagilimAyikla(await yanit.text());
}
async function kodAl(kod) {
  const t = new Date(), son = t.getFullYear() + (t.getMonth() >= 8 ? 1 : 0);
  return (await Promise.all([son, son - 1, son - 2].map((y) => yilAl(kod, y)))).flat().sort((a, b) => b.donem.localeCompare(a.donem)).slice(0, DONEM);
}
// Kodu değişen derslerde (END 411E → IND 411E) önceki dönemler eski koddadır.
async function dagilimAl(kod) {
  const kendi = await kodAl(kod);
  if (kendi.length) return { kod, donemler: kendi };
  for (const k of (await denkDersler(kod).catch(() => [])).slice(0, 4)) { const l = await kodAl(k); if (l.length) return { kod: k, donemler: l }; }
  return { kod, donemler: [] };
}

function ozet(l) {
  const toplam = l.reduce((t, x) => t + x.sayi, 0), kalan = l.filter((x) => !gectiMi(x.harf)).reduce((t, x) => t + x.sayi, 0), yuzde = (n) => yuzdeYaz(yazSayi(n / toplam * 100, 0));
  if (!l.some((x) => x.harf === "AA")) return cv`${yazSayi(toplam)} öğrenci, kalma oranı ${yuzde(kalan)}.`;
  let t = 0;
  const orta = l.find((x) => (t += x.sayi) >= toplam / 2).harf;
  return cv`${yazSayi(toplam)} öğrenci. Yarısı ${orta} ya da daha yüksek aldı, kalma oranı ${yuzde(kalan)}.`;
}

// Açılınca okuyan kutu. Yeniden çizilen sayfalarda açık kalır.
export function dagilimKutusu(kod, acik = false) {
  const ic = h("div.notDagilimIc", { "aria-live": "polite" });
  const ciz = (r) => {
    if (!r.donemler.length) return ic.replaceChildren(h("p.taslakNot", cv("Son üç yılda bu ders için açıklanmış dağılım yok.")));
    const x = r.donemler.find((y) => y.donem === secilenDonem.get(kod)) ?? r.donemler.find((y) => !y.donem.endsWith("30")) ?? r.donemler[0]; // yaz okulu yanıltıcı olabilir, ilk o açılmaz
    ic.replaceChildren(
      h("div.dagilimDonem", { role: "group", "aria-label": cv("Dönem") }, r.donemler.map((y) => h("button", { type: "button", "aria-pressed": String(y === x), onclick: () => { secilenDonem.set(kod, y.donem); ciz(r); ic.querySelector("[aria-pressed=true]").focus(); } }, y.ad))),
      dagilimCiz({ dagilim: x.dagilim, ad: `${kod} ${x.ad}`, aciklama: ozet(x.dagilim) }),
      h("p.taslakNot", r.kod !== kod && cv`${r.kod} koduyla verildiği dönemler. `, cv("Bütün şubeler birlikte. "), dis(sayfasi(r.kod, x.donem.slice(0, 4)), cv("ÖBS'de aç"), ikon("dis"))));
  };
  const yukle = async () => {
    if (sonucBellek.has(kod)) return ciz(sonucBellek.get(kod));
    ic.replaceChildren(h("div.iskelet", h("i"), h("i")));
    try { const r = await dagilimAl(kod); sonucBellek.set(kod, r); ciz(r); }
    catch { ic.replaceChildren(h("p.taslakNot", cv("Dağılım şu an okunamadı. "), h("button.metinDugme", { type: "button", onclick: yukle }, cv("Yeniden dene")))); }
  };
  if (acik) acikKodlar.add(kod);
  const e = h("details.notDagilim", { open: acikKodlar.has(kod), ontoggle: () => { acikKodlar[e.open ? "add" : "delete"](kod); if (e.open && !ic.firstChild) yukle(); } }, h("summary", ikon("not"), h("span", cv("Önceki dönem notları")), ikon("asagi")), ic);
  if (e.open && sonucBellek.has(kod)) ciz(sonucBellek.get(kod));
  return e;
}

export function dagilimCiz({ dagilim, harf, ad, aciklama }) {
  const toplam = dagilim.reduce((t, x) => t + x.sayi, 0), enCok = Math.max(...dagilim.map((x) => x.sayi));
  const yer = dagilim.findIndex((x) => x.harf === harf);
  // Geçti/kaldı (BL, BZ) dağılımında sıralama anlamsız.
  const ust = yer >= 0 && dagilim.some((x) => x.harf === "AA") ? dagilim.slice(0, yer).reduce((t, x) => t + x.sayi, 0) : null;
  return h("section.dagilim", !aciklama && h("h3", cv("Harf dağılımı")),
    aciklama ? h("p", aciklama) : h("p", cv`${yazSayi(toplam)} öğrenci`, ust != null && cv`, senden yüksek alan ${yazSayi(ust)}`, yer >= 0 && cv`, seninle aynı notu alan ${yazSayi(dagilim[yer].sayi - 1)}`),
    h("ul", { "aria-label": cv`${ad} harf dağılımı` }, dagilim.map((x, i) => {
      const metin = cv`${x.harf}: ${yazSayi(x.sayi)} öğrenci, %${yazSayi(x.sayi / toplam * 100, 1)}${i === yer ? cv(", senin notun") : ""}`;
      return h(`li${i === yer ? ".benim" : ""}`, { title: metin, "aria-label": metin, stil: { "--o": x.sayi / enCok } }, h("small", yazSayi(x.sayi)), h("i"), h("b", x.harf));
    })));
}
