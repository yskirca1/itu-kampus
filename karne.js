// Karne: seçilen dönemin bütün dersleri, sınav notları ve harfleri tek sayfada.
import { cv, yuzdeYaz, cvKayit, dilDegisince } from "./dil.js";
import { dersTonu } from "./veri.js";
import { SAFARI, KEPLER_GIRIS } from "./ortam.js";
import { h, ikon, dis, sayi, yazSayi } from "./arac.js";
import { donemleriAl, donemNotlari, OBS_GIRIS } from "./obs.js";
import { OturumKapali } from "./mail.js";
import { notlariBirlestir } from "./veri.js";
import { kepleriGoster } from "./yanmenu.js";
import { dagilimCiz } from "./dagilim.js";

let kok, model, donemler, secili, acik = new Set(), istek = 0, girisBekliyor = false;
const notlar = new Map(); // dönem no -> dersler; önce depodaki son hâl gösterilir, sonra tazelenir

export function karneGorunumu(yeniModel) {
  model = yeniModel;
  if (!kok) {
    kok = h("div.karne");
    if (donemler) ciz();
    baslat();
  } else if (donemler) ciz();
  return kok;
}
dilDegisince(() => (kok = null));
export const karneYenile = () => { if (kok) baslat(); };
addEventListener("focus", () => { if (girisBekliyor && kok?.isConnected) baslat(); });

const depola = () => chrome.storage.local.set({ karne: { donemler, notlar: [...notlar] } });

async function baslat() {
  girisBekliyor = false;
  if (!donemler) {
    kok.replaceChildren(h("div.iskelet", h("i"), h("i"), h("i"), h("i")));
    const { karne } = await chrome.storage.local.get("karne");
    if (karne?.donemler?.length) {
      donemler = karne.donemler;
      for (const [no, d] of karne.notlar) notlar.set(no, d);
      secili ??= donemler[0].id;
      ciz();
    }
  }
  try {
    donemler = await donemleriAl();
    if (!donemler.some((d) => d.id === secili)) secili = donemler[0]?.id;
    await donemYukle();
  } catch (hata) { hataCiz(hata); }
}

async function donemYukle() {
  const no = ++istek, donem = donemler.find((d) => d.id === secili);
  ciz();
  if (!donem) return;
  try {
    const sonuc = await donemNotlari(donem);
    notlar.set(donem.id, sonuc);
    depola();
    if (no === istek) ciz();
  } catch (hata) { if (no === istek) hataCiz(hata); }
}

function hataCiz(hata) {
  const kapali = hata instanceof OturumKapali;
  girisBekliyor = kapali;
  const uyari = h("div.bosDurum", h("h3", kapali ? (SAFARI ? cv("Açık bir Kepler sekmesi gerekiyor") : cv("Kepler'e giriş yapman gerekiyor")) : cv("Notlar okunamadı")), h("p", kapali ? (SAFARI ? cv("Kepler yeni sekmede açılır, açık kalsın. Dönünce notların gelir.") : cv("Giriş yeni sekmede açılır. Dönünce notların gelir.")) : hata.message),
    h("div.dugmeler", kapali && h("a.ana", { href: OBS_GIRIS, target: "_blank" }, SAFARI ? KEPLER_GIRIS : cv("Giriş yap")), !kapali && h("button.ikincil", { type: "button", onclick: kepleriGoster }, ikon("kilit"), cv("Kepler'e bağlı olduğundan emin ol")), h("button.ikincil", { type: "button", onclick: baslat }, cv("Tekrar dene"))));
  if (donemler && notlar.has(secili)) { ciz(); kok.append(uyari); } else { if (donemler) ciz(); else kok.replaceChildren(); kok.querySelector(".iskelet")?.remove(); kok.append(uyari); }
}

const sec = (id) => { secili = id; acik = new Set(); donemYukle(); };
// "Final Project", "Final Presentation" gibi ödevler sınav sütununa girmez.
const finalMi = (ad) => /^\s*(final|f[iı]nal (exam|sınavı)|yar[ıi]y[ıi]l ?sonu.*|dönem sonu.*)\s*$/i.test(ad);

function ciz() {
  const sira = donemler.findIndex((d) => d.id === secili);
  const gec = (fark, ad, simge) => h("button.simge", { type: "button", "aria-label": ad, title: ad, disabled: !donemler[sira + fark], onclick: () => sec(donemler[sira + fark].id) }, ikon(simge));
  const secici = h("select", { id: "karneDonem", "aria-label": cv("Dönem"), onchange: (e) => sec(Number(e.target.value)) }, donemler.map((d) => h("option", { value: d.id }, cvKayit(d.ad))));
  secici.value = secili;
  const odakta = document.activeElement?.id === "karneDonem";
  const dersler = notlar.get(secili);
  kok.replaceChildren(
    h("div.donemSec", gec(1, cv("Önceki dönem"), "sol"), secici, gec(-1, cv("Sonraki dönem"), "sag")),
    dersler ? tablo(dersler) : h("div.iskelet", h("i"), h("i"), h("i"), h("i")));
  if (odakta) secici.focus();
}

function tablo(dersler) {
  const satirlar = dersler.map((d) => {
    const ders = model.dersler.find((m) => m.crn === d.crn);
    const kepler = notlariBirlestir(d.notlar.map((n) => ({ baslik: n.ad, kaynak: "Kepler", olcu: n })));
    // Yalnız Ninova'ya girilmiş notlar da karnede görünür.
    const ninova = (ders?.notlar ?? []).filter((n) => !n.kaynaklar.includes("Kepler") && !kepler.some((k) => k.ad.toLocaleLowerCase("tr") === n.ad.toLocaleLowerCase("tr").trim()));
    const hepsi = [...kepler, ...ninova];
    return { ...d, ders, ad: ders?.ad ?? d.ad, hepsi, final: hepsi.find((n) => finalMi(n.ad)) };
  }).sort((a, b) => !!b.hepsi.length - !!a.hepsi.length || a.kod.localeCompare(b.kod, "tr"));
  return h("div.karneTablo", h("div.karneBaslik", { "aria-hidden": "true" }, h("span", cv("Ders")), h("span", cv("Dönem içi")), h("span", cv("Final")), h("span", cv("Harf"))),
    satirlar.map(satir));
}

const hucre = (n, adli = true) => h("span.not", h("b", n.puan != null ? yazSayi(n.puan, 1) : n.metin), adli && h("small", n.ad));
function satir(d) {
  const ozet = [h("span.karneDers", { stil: { "--ton": d.ders?.ton ?? dersTonu(d.kod) } }, h("b", d.ad), h("small", d.kod)),
    h("span.karneNotlar", d.hepsi.filter((n) => n !== d.final).map((n) => hucre(n)), !d.hepsi.length && !d.harf && h("small", cv("Henüz not yok"))),
    h("span.karneFinal", d.final ? hucre(d.final) : h("small.yok", "–")),
    h("span.karneHarf", d.harf ? h(`strong${/^(FF|VF|BZ)$/.test(d.harf) ? ".kotu" : ""}`, d.harf) : h("small.yok", "–"))];
  if (!d.hepsi.length && !d.dagilim) return h("div.karneSatir.duz", ozet);
  return h("details.karneSatir", { open: acik.has(d.crn), ontoggle: (e) => acik[e.target.open ? "add" : "delete"](d.crn) }, h("summary", ozet), h("div.karneAyrinti", d.hepsi.length > 0 && notAyrintilari(d.hepsi), d.dagilim && dagilimCiz(d)));
}

const y = (n) => `${Math.max(0, Math.min(100, n))}%`;
export function notAyrintilari(liste) {
  const agirlikli = liste.filter((n) => n.puan != null && n.yuzde);
  const agirlik = agirlikli.reduce((t, n) => t + n.yuzde, 0), toplanan = agirlikli.reduce((t, n) => t + n.puan * n.yuzde / 100, 0);
  const deger = (ad, v) => h("span", h("small", ad), v ?? "–");
  return h("div.ayrintiNot", liste.map((n) => h("div.sinav", h("b", n.ad),
    n.puan == null ? h("i") : h("div.cetvel", { role: "img", "aria-label": cv`Puanın ${n.metin}${n.ortalama != null ? cv`, ortalama ${yazSayi(n.ortalama)}` : ""}` },
      n.ortalama != null && h("i.ort", { stil: { left: y(n.ortalama) } }), h("i.sen", { stil: { left: y(n.puan) } })),
    h("strong", n.puan != null ? yazSayi(n.puan) : n.metin),
    deger(cv("Ortalama"), n.ortalama != null ? yazSayi(n.ortalama, 1) : null), deger(cv("Std. sapma"), n.sapma != null ? yazSayi(n.sapma, 1) : null),
    deger(cv("Sıralama"), n.sira && n.sayi ? `${n.sira}/${n.sayi}` : null), deger(cv("Ağırlık"), n.yuzde ? yuzdeYaz(yazSayi(n.yuzde)) : null))),
  agirlik > 0 && h("p", cv`Girilen notların ağırlığı %${yazSayi(agirlik)}, bundan ${yazSayi(toplanan, 1)} puan topladın.`));
}
