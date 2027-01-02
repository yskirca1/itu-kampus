// Ders programı taslağı: şubeleri okur, planlara ekletir, çakışma ve önşartları söyler.
import { cv, YEREL, cvKayit, dilde, dilDegisince } from "./dil.js";
import { KEPLER_GIRIS, sekmeAc } from "./ortam.js";
import { h, ikon, dis, saat, tost, onlineRozet } from "./arac.js";
import { OBS, OBS_GIRIS, gecmisAl, mezuniyetAl, grupDersleriAl, denkDersler, kayitZamaniAl, ACIK_ISTEK } from "./obs.js";
import { kalanlar, programYeniMi, butunKodlar, secmeliAdi } from "./mezuniyet.js";
import { OturumKapali } from "./mail.js";
import { izgara, sinirlar } from "./takvim.js";
import { dersTonu } from "./veri.js";
import { pencere } from "./kampus.js";
import { keplerUyarisi } from "./yanmenu.js";
import { otoAc } from "./otoekran.js";
import { onlineMi, doluMu, bitirmeMi } from "./otoplan.js";
import { dagilimKutusu } from "./dagilim.js";
import { programiAyikla, onsartlariAyikla, onsartCozumle, gecmisKur, degerlendir, gerekenler, yapraklar, cakisanlar, gectiMi, kok as dersKoku, GUN_ADI } from "./onsart.js";

const ACIK = `${OBS}/public`, SAYFA = `${ACIK}/DersProgram`, TASLAK = `${OBS}/ogrenci/DersKayitIslemleri/DersKayitTaslak`, KAYIT = `${OBS}/ogrenci/DersKayitIslemleri/DersKayit`;
let SEVIYELER;
dilde(() => { SEVIYELER = [["LS", cv("Lisans"), 2], ["OL", cv("Önlisans"), 1], ["LU", cv("Lisansüstü"), 3], ["LUI", cv("Lisansüstü 2. öğretim"), 5]]; });
// Plandaki dersler, panelin geri kalanındaki renklerini korur.
const renklendir = (l) => { const dolu = new Set(); return l.map((s) => { const ton = dersTonu(s.kod, dolu); dolu.add(ton); return { ...s, ton }; }); };
const PLANLAR = ["A", "B", "C"];
const kucuk = (s) => s.toLocaleLowerCase("tr");
const sayfaAl = async (yol) => {
  const yanit = await fetch(`${ACIK}/${yol}`, ACIK_ISTEK);
  if (!yanit.ok) throw new Error(cv`Kepler ${yanit.status}`);
  return yanit;
};
const belge = async (yol) => new DOMParser().parseFromString(await (await sayfaAl(yol)).text(), "text/html");

// Aynı sayfa panel açıkken bir kez istenir. Başarısız istek saklanmaz.
const bellek = new Map();
const birKez = (anahtar, al) => {
  if (!bellek.has(anahtar)) bellek.set(anahtar, al().catch((hata) => { bellek.delete(anahtar); throw hata; }));
  return bellek.get(anahtar);
};
const branslar = (s) => birKez(`b${s}`, async () => (await (await sayfaAl(`DersProgram/SearchBransKoduByProgramSeviye?programSeviyeTipiAnahtari=${s}`)).json()).map((b) => ({ id: b.bransKoduId, kod: b.dersBransKodu })));
const donemAdi = (s) => birKez(`d${s}`, async () => (await (await sayfaAl(`DersProgram/GetAktifDonemByProgramSeviye?programSeviyeTipiAnahtari=${s}`)).json()).aktifDonem ?? "");
// Ek sınav satırları ders değildir.
const subeler = (s, id) => birKez(`p${s}${id}`, async () => programiAyikla(await belge(`DersProgram/DersProgramSearch?programSeviyeTipiAnahtari=${s}&dersBransKoduId=${id}`)).filter((x) => !/Sınav|Exam/.test(x.yontem)).map((x) => ({ ...x, seviye: s, brans: id })));
const onsartlar = (id) => birKez(`o${id}`, async () => onsartlariAyikla(await belge(`GenelTanimlamalar/OnsartAra?DersBransKoduId=${id}`)));
const programKodu = (no, ad) => birKez(`k${no}`, async () => new Map([...(await belge(`GenelTanimlamalar/ProgramKodlariList?programSeviyeTipiId=${no}`)).querySelectorAll("tr")].filter((r) => r.cells.length > 1).map((r) => [r.cells[1].textContent.replace(/\s+/g, " ").trim(), r.cells[0].textContent.trim()]))).then((m) => m.get(ad));
const denkler = (kod) => birKez(`e${kod}`, () => denkDersler(kod));

// ---- Durum ----
let kayitZamani = null, mezun = null, sonDonem = "", oneri = null, oneriNo = 0; // oneri: { yeni, dersler, gruplar, kapali, okunamadi }
let baslangic = null, bolumSozu = null, pencereCiz = null; // pencereCiz: açık "Programa ekle" penceresini tazeler
let kok, d, gecmis = null, gecmisDurum = "okunuyor", bransListesi = [], donem = "", liste = null, listeHata = "", ara = "", gunSuz = new Set(), cakisanGizle = false, bicimSuz = "", bolumKodu;
let baslatilanGecmis = null;
const acikDers = new Set(), kosullar = new Map(); // ders kodu -> önşart sonucu
const plan = () => d.planlar[d.aktif];
const kaydet = () => chrome.storage.local.set({ taslak: d });

export function taslakGorunumu() {
  if (!kok) { kok = h("div.taslak"); baslangic = baslat(); }
  return kok;
}
dilDegisince(() => { kok = null; kosullar.clear(); });
addEventListener("focus", () => { if (gecmisDurum === "kapali" && kok?.isConnected) gecmisYukle(); });

async function baslat() {
  const v = await chrome.storage.local.get(["taslak", "gecmis", "mezuniyet"]);
  mezun = v.mezuniyet?.programlar ?? null;
  d = { aktif: "A", seviye: "LS", brans: null, ...v.taslak };
  d.planlar = { A: [], B: [], C: [], ...v.taslak?.planlar };
  for (const p of PLANLAR) d.planlar[p] = renklendir(d.planlar[p]);
  if (v.gecmis) gecmisKoy(v.gecmis);
  iskeletCiz();
  const gecmisGeldi = gecmisYukle(); mezunYukle();
  seviyeYukle();
  baslatilanGecmis = gecmisGeldi;
  kayitZamaniAl().then((k) => { kayitZamani = k; if (k) ciz(); }, () => {});
}
export async function taslakYenile() {
  if (!d) return;
  bellek.clear(); kosullar.clear();
  gecmisYukle(); mezunYukle(); seviyeYukle();
}

function gecmisKoy(g) {
  gecmis = gecmisKur(g.dersler);
  sonDonem = g.sonDonem ?? "";
  gecmisDurum = "tamam";
  const no = SEVIYELER.find(([s]) => s === d.seviye)[2];
  bolumSozu = programKodu(no, g.program).then((k) => { if (k === bolumKodu) return; bolumKodu = k; ciz(); oneriHesapla(); }, () => {});
  kosullar.clear();
}
async function gecmisYukle() {
  try {
    const g = await gecmisAl();
    chrome.storage.local.set({ gecmis: g });
    gecmisKoy(g);
  } catch (hata) {
    if (!gecmis) gecmisDurum = hata instanceof OturumKapali ? "kapali" : "hata";
  }
  await kosullariHesapla();
  ciz();
  oneriHesapla();
}

// Kalan zorunlu ders: önşart durumu ("var", "suruyor", "yok"; şartsızsa boş) ve bu programdaki şubeleri.
// Bölümüne açık şube yoksa denk ya da aynı kodun başka programlara açık şubeleri ayrıca verilir.
async function dersDurumunuAl(r) {
  const sonuc = { kod: r.kodlar[0], ad: r.ad, durum: "", gereken: "", acik: [], diger: [], okunamadi: false };
  try {
    const l = await branslar(d.seviye);
    for (const kod of r.kodlar) {
      const id = l.find((b) => b.kod === kod.split(" ")[0])?.id;
      const metin = id && (await onsartlar(id)).get(kod)?.metin, agac = metin ? onsartCozumle(metin) : null;
      if (!agac) continue;
      const g = await denklerle(agac).then((x) => x.gecmisli, () => gecmis);
      sonuc.durum = degerlendir(agac, g);
      sonuc.gereken = sonuc.durum === "var" ? "" : gerekenler(agac, g, sonuc.durum === "suruyor" ? "suruyor" : "yok");
      break;
    }
  } catch { /* şart okunamadıysa yorumlanmaz */ }
  try {
    const hepsi = await kodSubeleri(butunKodlar(r), true), bana = (x) => !bolumKodu || !x.programlar.length || x.programlar.includes(bolumKodu);
    sonuc.acik = hepsi.filter(bana);
    sonuc.diger = sonuc.acik.length ? [] : hepsi.filter((x) => !bana(x));
  } catch { sonuc.okunamadi = true; }
  return sonuc;
}

// Yayındaki program bu dönemse alınan derslerle, yeni dönemse plandaki şubelerle çakışma aranır.
const cakisanDersler = (s, alinan) => alinan.filter((x) => dersKoku(x.kod) !== dersKoku(s.kod) && cakisanlar(s, x).length).map((x) => `${x.kod} (${cakisanlar(s, x).map(zaman).join(", ")})`);

// Açık ya da kapalı hâli yeniden çizimde korunur. acikDers: varsayılanın tersine çevrilenler.
function katlanir(ad, acik, baslik, ...ic) {
  const anahtar = `bolum:${ad}`;
  const e = h("details.suAn", { open: acikDers.has(anahtar) !== acik, ontoggle: () => acikDers[e.open !== acik ? "add" : "delete"](anahtar) }, h("summary", h("h2", baslik), h("span.acKapa", h("span.ac", cv("Göster")), h("span.kapa", cv("Gizle")), ikon("asagi"))), ic);
  return e;
}
// Dersi aramada kendiliğinden bulur, şubelerini açar ve oraya kaydırır; şube oradan seçilip eklenir.
async function subeleriniAc(s) {
  ara = s.kod; gunSuz = new Set(); cakisanGizle = false; bicimSuz = ""; acikDers.add(s.kod);
  const bolme = kok.querySelector(".dersSec");
  bolme.querySelector("input[type=search]").value = ara;
  bolme.querySelectorAll(".gunSuz button").forEach((b) => b.setAttribute("aria-pressed", "false"));
  bolme.querySelectorAll(".otoBicim button").forEach((b, i) => b.setAttribute("aria-pressed", String(!i)));
  bolme.querySelector(".onay input").checked = false;
  if (d.seviye !== s.seviye || d.brans !== s.brans || !liste) { d.seviye = s.seviye; d.brans = s.brans; kaydet(); await bransYukle(); } else sonucCiz();
  bolme.querySelector(":scope > h2").scrollIntoView({ behavior: "smooth", block: "start" });
}
function kalanBolumu() {
  const yeni = oneri.yeni === true, alinan = yeni ? plan() : oneri.program;
  const l = oneri.kalanlar.filter((x) => !yeni || (!x.acik.length && x.diger.length));
  if (!l.length) return false;
  const sube = (s, baska) => {
    const cakisma = cakisanDersler(s, alinan);
    const ekli = plan().some((y) => y.crn === s.crn);
    return h(ekli ? "li.ekli" : "li", ekli && h("small.ekliYazi", cv("Takviminde")), h("b", `${s.kod}, ${s.dilimler.length ? s.dilimler.map(zaman).join(", ") : cv("gün ve saat yazmıyor")}`),
      h("small", [`CRN ${s.crn}`, `kontenjan ${s.yazilan}/${s.kontenjan}`, baska && cv`yalnız ${s.programlar.join(", ")} programlarına açık, dilekçe gerekir`].filter(Boolean).join(", ")),
      cakisma.length > 0 && h("small.cakisma", cv`${cakisma.join(", ")} ile çakışıyor.`));
  };
  return katlanir("kalan", false, `${yeni ? cv("Bölümüne açılmayan zorunluların") : cv("Kalan zorunlu derslerin")} (${l.length})`, !yeni && h("p.taslakNot", cv`${donem} şubeleri gösteriliyor.`), h("ul", l.map((x) => h(`li.${x.durum}`, h("b", x.kod), h("span", x.ad,
    x.durum && h("small", x.durum === "var" ? cv("Önşartın tamam.") : x.durum === "suruyor" ? cv`Şu an aldığın derse bağlı: ${x.gereken} gerekiyor, sağlayamazsan alamazsın.` : cv`Bunu henüz seçemezsin: ${x.gereken} gerekiyor. Yine de plana ekleyebilirsin.`),
    x.okunamadi ? h("small", cv("Şubeler okunamadı.")) : x.acik.length ? h("ul.subeSatir", x.acik.slice(0, 3).map((s) => sube(s, false)), x.acik.length > 3 && h("li", h("small", cv`${x.acik.length - 3} şube daha var, aşağıdaki aramadan bakabilirsin.`)))
      : x.diger.length ? [h("small.acilmadi", cv("Bu dönem programına açılmadı. Açılan şubeler:")), h("ul.subeSatir", x.diger.slice(0, 3).map((s) => sube(s, true)))] : h("small.acilmadi", cv("Bu dönem hiç açılmamış.")),
    (x.acik.length > 0 || x.diger.length > 0) && h("button.takvimeEkle.ana", { type: "button", "aria-label": cv`${x.kod} için şubeleri göster`, onclick: () => subeleriniAc(x.acik[0] ?? x.diger[0]) }, cv("Takvime ekle")))))));
}

// ---- Öneriler: Kepler'in mezuniyet hesabında eksik olan ve bu programda açılmış dersler ----
async function mezunYukle() {
  try {
    mezun = await mezuniyetAl();
    const { mezuniyet } = await chrome.storage.local.get("mezuniyet");
    chrome.storage.local.set({ mezuniyet: { dersler: null, ...mezuniyet, programlar: mezun } });
  } catch { /* eski hâli ya da öneri yok; oturum uyarısı üstte zaten yazar */ }
  oneriHesapla();
}
// Türkçe ve İngilizce şubeler aynı derstir. Bölümün alamadığı şubeler önerilmez.
async function kodSubeleri(kodlar, tumu = false) {
  const seviye = d.seviye, istenen = new Set(kodlar.map(dersKoku)), l = await branslar(seviye);
  const idler = [...new Set(kodlar.map((k) => l.find((b) => b.kod === k.split(" ")[0])?.id).filter(Boolean))];
  const hepsi = (await Promise.all(idler.map(async (id) => (await Promise.all([subeler(seviye, id), onsartlar(id).catch(() => null)]))[0]))).flat().filter((s) => istenen.has(dersKoku(s.kod)));
  return tumu ? hepsi : hepsi.filter((s) => !bolumKodu || !s.programlar.length || s.programlar.includes(bolumKodu));
}
async function oneriHesapla() {
  const no = ++oneriNo;
  if (!mezun?.length || !gecmis || !donem || !sonDonem) { oneri = null; return oneriCiz(); }
  // Çift anadalda iki programda da eksik olan ders bir kez önerilir.
  const gorulen = new Set(), kalan = mezun.flatMap((p) => kalanlar(p.satirlar, gecmis).map((r) => ({ ...r, program: mezun.length > 1 ? p.ad : "" })))
    .filter((r) => { const k = r.secmeli ? `g${r.grup}#${r.donem}#${r.sira}` : r.kodlar.map(dersKoku).sort().join(); return k && !gorulen.has(k) && gorulen.add(k); });
  // Kalınan ama planda zorunlu olmayan dersler (çoğu seçmeli) de söylenir.
  const plandaki = new Set(mezun.flatMap((p) => p.satirlar.flatMap((r) => butunKodlar(r).map(dersKoku))));
  const kalinan = [...gecmis].filter(([k, g]) => !plandaki.has(k) && g.harf && !gectiMi(g.harf) && /^(FF|VF|BZ)$/.test(g.harf)).map(([, g]) => ({ kodlar: [g.kod], ad: "", oncelik: 0, neden: cv`${g.harf} ile kalmıştın, planında zorunlu değil` }));
  const zorunlu = [...kalan.filter((r) => !r.secmeli && !r.suruyor && r.oncelik < 3 && r.kodlar.length), ...kalinan].sort((a, b) => a.oncelik - b.oncelik);
  const yeni = programYeniMi(donem, sonDonem);
  const adlar = new Map(mezun.flatMap((p) => p.satirlar.flatMap((r) => butunKodlar(r).map((k) => [dersKoku(k), r.ad]))));
  // Plan dışındaki derslerin adı Kepler'in ders programından gelir.
  const { kepler } = await chrome.storage.local.get("kepler");
  for (const p of kepler?.program ?? []) if (!adlar.has(dersKoku(p.kod))) adlar.set(dersKoku(p.kod), p.ad);
  const suren = [...gecmis].filter(([, g]) => g.suruyor).map(([k, g]) => ({ kod: g.kod, ad: adlar.get(k) ?? "" }));
  const kalanlarBilgi = await Promise.all(kalan.filter((r) => !r.secmeli && !r.suruyor && r.kodlar.length).map(dersDurumunuAl));
  if (no !== oneriNo) return;
  const sonuc = { suren, kalanlar: kalanlarBilgi, program: kepler?.program ?? [], yeni, dersler: [], gruplar: kalan.filter((r) => r.secmeli && !r.suruyor && r.oncelik < 3), butunGruplar: kalan.filter((r) => r.secmeli && !r.suruyor), kapali: [], okunamadi: false, sayi: zorunlu.length };
  if (yeni === true) {
    const bulunan = await Promise.all(zorunlu.map(async (r) => { try { return { ...r, subeler: await kodSubeleri(butunKodlar(r)) }; } catch { sonuc.okunamadi = true; return { ...r, subeler: null }; } }));
    if (no !== oneriNo) return;
    sonuc.dersler = bulunan.filter((r) => r.subeler?.length); sonuc.kapali = bulunan.filter((r) => r.subeler && !r.subeler.length);
    await kosullariHesapla(sonuc.dersler.flatMap((r) => r.subeler));
    if (no !== oneriNo) return;
  }
  oneri = sonuc;
  oneriCiz();
}

async function seviyeYukle() {
  const s = d.seviye;
  listeHata = "";
  try {
    const [b, a] = await Promise.all([branslar(s), donemAdi(s)]);
    if (s !== d.seviye) return;
    bransListesi = b; donem = a;
    if (!b.some((x) => x.id === d.brans)) d.brans = null;
  } catch (hata) { listeHata = cv`Ders kodları okunamadı: ${hata.message}`; }
  iskeletCiz();
  oneriHesapla();
  await Promise.all([bransYukle(), planTazele()]);
}

async function bransYukle() {
  const { seviye, brans } = d;
  liste = null;
  if (!brans) return ciz();
  ciz();
  try {
    const [l] = await Promise.all([subeler(seviye, brans), onsartlar(brans)]);
    if (brans !== d.brans || seviye !== d.seviye) return;
    liste = l; listeHata = "";
  } catch (hata) { if (brans === d.brans) listeHata = cv`Dersler okunamadı: ${hata.message}`; }
  await kosullariHesapla();
  ciz();
}

// Plandaki şubelerin saati, hocası ve kontenjanı değişmiş olabilir.
async function planTazele() {
  const hepsi = PLANLAR.flatMap((p) => d.planlar[p]);
  await Promise.all([...new Map(hepsi.map((s) => [`${s.seviye}${s.brans}`, s])).values()].map(async ({ seviye, brans }) => {
    try {
      const [guncel] = await Promise.all([subeler(seviye, brans), onsartlar(brans)]);
      for (const p of PLANLAR) d.planlar[p] = d.planlar[p].map((s) => {
        if (s.seviye !== seviye || s.brans !== brans) return s;
        const yeni = guncel.find((x) => x.crn === s.crn && x.kod === s.kod);
        return yeni ? { ...yeni, ton: s.ton } : { ...s, kalkti: true };
      });
    } catch { /* eski hâliyle kalır */ }
  }));
  if (hepsi.length) kaydet();
  await kosullariHesapla();
  ciz();
}

// Ders kodu başına önşart sonucu. Şubeden şubeye değişmez.
async function kosullariHesapla(ek = []) {
  const gerekli = [...(liste ?? []), ...(d ? plan() : []), ...(oneri?.dersler ?? []).flatMap((r) => r.subeler), ...ek].filter((s) => s.onsartli || s.kredili);
  await Promise.all([...new Map(gerekli.map((s) => [s.kod, s])).values()].filter((s) => !kosullar.has(s.kod)).map(async (s) => {
    let kayit;
    try { kayit = (await onsartlar(s.brans)).get(s.kod); } catch { return; }
    const sonuc = { kredi: kayit?.kredi ?? 0, uyari: null };
    if (s.kredili && !sonuc.kredi) sonuc.krediBilinmiyor = true;
    if (s.onsartli) {
      try {
        if (!kayit?.metin) throw new Error();
        const ifade = onsartCozumle(kayit.metin);
        if (gecmis) sonuc.uyari = await onsartUyarisi(ifade);
        else sonuc.uyari = ["uyari", cv`Önşart: ${gerekenler(ifade, new Map(), "yok")}`];
      } catch { sonuc.uyari = ["uyari", cv("Önşartı var ama okunamadı, Kepler'den bak")]; }
    }
    kosullar.set(s.kod, sonuc);
  }));
}
// Ders sayfasındaki "Ders Denklikleri" resmî listedir: denk dersi geçtiysen eksik görünen ders geçilmiş sayılır.
async function denklerle(ifade) {
  const eksik = [...new Set(yapraklar(ifade).filter((y) => degerlendir(y, gecmis) === "yok").map((y) => dersKoku(y.ders)))];
  let okunamadi = false;
  const denk = (await Promise.all(eksik.map(async (k) => [k, (await denkler(k).catch(() => { okunamadi = true; return []; })).find((x) => gectiMi(gecmis.get(x)?.harf))]))).filter(([, x]) => x);
  return { eksik, okunamadi, gecmisli: new Map([...gecmis, ...denk.map(([k, x]) => [k, gecmis.get(x)])]) };
}
async function onsartUyarisi(ifade) {
  const durum = degerlendir(ifade, gecmis);
  if (durum === "var") return null;
  if (durum === "suruyor") return ["uyari", cv`${gerekenler(ifade, gecmis, "suruyor")} dersini bu dönem alıyorsun, geçersen alabilirsin`];
  if (durum === "belirsiz") return ["uyari", cv`Önşart notun yorumlanamadı: ${gerekenler(ifade, gecmis, "belirsiz")}`];
  const { eksik, gecmisli: sayilirsa, okunamadi } = await denklerle(ifade);
  const son = degerlendir(ifade, sayilirsa);
  if (son === "var") return null;
  if (son === "suruyor") return ["uyari", cv`${gerekenler(ifade, sayilirsa, "suruyor")} dersini bu dönem alıyorsun, geçersen alabilirsin`];
  if (son === "belirsiz") return ["uyari", cv`Önşart notun yorumlanamadı: ${gerekenler(ifade, sayilirsa, "belirsiz")}`];
  const notlu = eksik.map((k) => !sayilirsa.has(k) || !gecmis.get(k)?.harf ? "" : cv`${k} notun ${gecmis.get(k).harf}`).filter(Boolean);
  const neden = [gerekenler(ifade, sayilirsa, "yok"), ...(notlu.length ? [notlu.join(", ")] : [])].join(". ");
  return okunamadi ? ["uyari", cv`Önşart eksik görünüyor: ${neden}. Denk dersler okunamadı, Kepler'den bak`] : ["hata", cv`Alamazsın. Önce şunu geçmen gerekiyor: ${neden}`];
}

const zaman = (z) => `${GUN_ADI[z.gun]} ${saat(z.bas)} – ${saat(z.bit)}`;
function sorunlar(s, digerleri) {
  const l = [], k = kosullar.get(s.kod);
  if (s.kalkti) l.push(["hata", cv("Bu şube artık listede yok")]);
  if (k?.uyari) l.push(k.uyari);
  for (const o of digerleri) {
    if (o.crn === s.crn) continue;
    const c = cakisanlar(s, o);
    if (c.length) l.push(["hata", cv`${o.kod} ile çakışıyor: ${c.map(zaman).join(", ")}`, "cakisma"]);
    if (dersKoku(o.kod) === dersKoku(s.kod)) l.push(["uyari", cv`Planda bu dersin başka şubesi var (CRN ${o.crn})`]);
  }
  if (k?.kredi) l.push(["uyari", cv`En az ${k.kredi} kredi tamamlamış olman gerekiyor`]);
  else if (k?.krediBilinmiyor) l.push(["uyari", cv("Kredi ya da sınıf şartı var, Kepler'den bak")]);
  if (bolumKodu && s.programlar.length && !s.programlar.includes(bolumKodu)) l.push(["uyari", cv`Bölümün (${bolumKodu}) bu şubeyi alabilenler arasında yazmıyor`]);
  if (doluMu(s)) l.push(["uyari", cv`Kontenjan dolu, ${s.yazilan}/${s.kontenjan}`]);
  const g = gecmis?.get(dersKoku(s.kod));
  if (g?.harf && gectiMi(g.harf)) l.push(["bilgi", cv`Bu dersi ${g.harf} ile geçmişsin`]);
  else if (g?.suruyor) l.push(["bilgi", cv("Bu dersi bu dönem alıyorsun")]);
  return l;
}
const sorunListesi = (l) => l.length > 0 && h("ul.sorunlar", l.map(([tur, metin]) => h(`li.${tur}`, metin)));

// ---- Ekran ----
const oneriKutu = h("div.subeler.oneri", { "aria-live": "polite" }), planKutu = h("div"), sonucKutu = h("div.subeler", { "aria-live": "polite" }), ustNot = h("div");
function iskeletCiz() {
  const seviye = h("select", { "aria-label": cv("Eğitim düzeyi"), onchange: (e) => { d.seviye = e.target.value; d.brans = null; kaydet(); seviyeYukle(); } }, SEVIYELER.map(([id, ad]) => h("option", { value: id }, ad)));
  seviye.value = d.seviye;
  const girdi = h("input", { type: "search", placeholder: cv("Ders, hoca ya da CRN"), "aria-label": cv("Derslerde ara"), value: ara, oninput: (e) => { ara = e.target.value; sonucCiz(); } });
  const gun = (i) => h("button", { type: "button", "aria-pressed": String(gunSuz.has(i)), "aria-label": GUN_ADI[i], onclick: (e) => { gunSuz[gunSuz.has(i) ? "delete" : "add"](i); e.currentTarget.setAttribute("aria-pressed", String(gunSuz.has(i))); sonucCiz(); } }, [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum")][i]);
  const bicimler = h("div.otoBicim", { role: "group", "aria-label": cv("Online ya da yüz yüze") }, [["", cv("Fark etmez")], ["online", cv("Online")], ["yuz", cv("Yüz yüze")]].map(([id, ad]) => h("button", { type: "button", "aria-pressed": String(bicimSuz === id), onclick: (e) => { bicimSuz = id; for (const b of bicimler.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); sonucCiz(); } }, id === "online" && ikon("ekran"), ad)));
  const gizle = h("input", { type: "checkbox", checked: cakisanGizle, onchange: (e) => { cakisanGizle = e.target.checked; sonucCiz(); } });
  kok.replaceChildren(ustNot, h("div.taslakAlan", planKutu, h("section.dersSec", oneriKutu, h("h2", cv("Şubelerde ara")), h("div.secimler.formAlan", seviye), h("label.suz", ikon("ara"), girdi),
    h("div.gunSuz", { role: "group", "aria-label": cv("Yalnız seçilen günlerdeki dersler") }, [0, 1, 2, 3, 4].map(gun)), bicimler, h("label.onay", gizle, cv("Çakışanları gizle")), sonucKutu)));
  ciz();
}

function ciz() {
  if (!d || !kok.hasChildNodes()) return;
  ustNot.replaceChildren(h("p.taslakUst", donem && h("b", cvKayit(donem)), kayitZamani && (kayitZamani.bit || kayitZamani.bas) > Date.now() && h("b", kayitZamani.acik ? cv("Ders kaydın şu an açık") : cv`Ders kaydın: ${new Date(kayitZamani.bas).toLocaleString(YEREL, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`), h("span", gecmisDurum === "tamam" ? cv("Yeni dönemin dersleri Kepler'de yayınlanınca burada görünür.") :
    gecmisDurum === "kapali" ? [cv("Önşartları notlarınla karşılaştırmak için "), dis(OBS_GIRIS, KEPLER_GIRIS), "."] : gecmisDurum === "hata" ? cv("Geçmiş notların okunamadı, önşartlar yalnız yazıyla gösterilir.") : cv("Geçmiş notların okunuyor."))));
  planCiz(); oneriCiz(); sonucCiz();
  pencereCiz?.();
}

// Takvimin üstündeki satır: branş, ders, şube. Şube seçilir seçilmez programa eklenir.
let hizliKod = "";
function hizliEkle(secilen) {
  const brans = h("select", { id: "taslakBrans", "aria-label": cv("Branş"), onchange: (e) => { d.brans = Number(e.target.value) || null; hizliKod = ""; acikDers.clear(); kaydet(); bransYukle(); } }, h("option", { value: "" }, cv("Branş")), bransListesi.map((b) => h("option", { value: b.id }, b.kod)));
  brans.value = d.brans ?? "";
  const dersler = [...Map.groupBy(liste ?? [], (s) => s.kod)];
  const ders = h("select", { "aria-label": cv("Ders"), disabled: !dersler.length, onchange: (e) => { hizliKod = e.target.value; planCiz(); planKutu.querySelector(".hizliEkle select:last-child")?.focus(); } },
    h("option", { value: "" }, d.brans && !liste ? cv("Okunuyor") : cv("Ders")), dersler.map(([kod, l]) => h("option", { value: kod }, `${kod} - ${l[0].ad}`)));
  const subeListesi = dersler.find(([kod]) => kod === hizliKod)?.[1] ?? [];
  ders.value = subeListesi.length ? hizliKod : "";
  const sube = h("select", { "aria-label": cv("Şube"), disabled: !subeListesi.length, onchange: (e) => { const s = subeListesi.find((x) => x.crn === e.target.value); if (!s) return; hizliKod = ""; ekle(s); } },
    h("option", { value: "" }, cv("Şube seç")), subeListesi.map((s) => {
      const ekli = secilen.some((x) => x.crn === s.crn), cakisiyor = !ekli && secilen.some((o) => cakisanlar(s, o).length);
      return h("option", { value: s.crn, disabled: ekli }, [`${s.crn}: ${s.hoca || cv("Hoca yazmıyor")}`, s.dilimler.length ? s.dilimler.map(zaman).join(", ") : cv("saati belli değil"), onlineMi(s) && "online", ekli ? "planda" : cakisiyor ? cv("ÇAKIŞIYOR") : ""].filter(Boolean).join(" · "));
    }));
  return h("div.hizliEkle.formAlan", brans, ders, sube);
}
function planCiz() {
  const secilen = plan(), notlar = new Map(secilen.map((s) => [s.crn, sorunlar(s, secilen)]));
  const olaylar = secilen.flatMap((s) => s.dilimler.map((z) => ({ tur: "ders", sube: s, online: onlineMi(s), ders: { ton: s.ton, ad: s.kod, kod: s.hoca || s.ad }, ...z, sinif: notlar.get(s.crn).some(([t]) => t === "hata") ? ".sorunlu" : "" })));
  const gunSayisi = Math.max(5, ...olaylar.map((o) => o.gun + 1));
  const gunler = GUN_ADI.slice(0, gunSayisi).map((ad, i) => ({ ad, uyar: (o) => o.gun === i }));
  const kopyala = async () => { await navigator.clipboard.writeText(secilen.map((s) => s.crn).join(" ")); tost(cv("CRN'ler kopyalandı.")); };
  // Kutuları kayit.js doldurur; kaydı göndermek kullanıcıya kalır.
  const doldur = async () => {
    const crnler = [...new Set(secilen.map((s) => String(s.crn)).filter((c) => /^\d{5}$/.test(c)))];
    await chrome.storage.local.set({ crnIsi: { crnler, zaman: Date.now() } });
    sekmeAc(KAYIT);
  };
  planKutu.replaceChildren(
    h("div.planSec", { role: "group", "aria-label": cv("Plan") }, PLANLAR.map((p) => h("button", { type: "button", "aria-pressed": String(p === d.aktif), onclick: async () => { d.aktif = p; kaydet(); await kosullariHesapla(); ciz(); } }, cv`Plan ${p}`, d.planlar[p].length > 0 && h("small", String(d.planlar[p].length)))),
      h("button.otoDugme", { type: "button", title: cv("Seçtiğin derslerden okula en az gün gidilen programı hazırlar"), onclick: (e) => otoHazirla(e.currentTarget) }, ikon("takvim"), cv("Otomatik hazırla")),
      secilen.length > 0 && h("button.crnEtiket", { type: "button", title: cv("Kepler'in ders kayıt sayfasını açar, CRN'leri kutulara yazar. Kaydı sen gönderirsin."), onclick: doldur }, ikon("yaz"), cv("CRN'leri doldur"))),
    hizliEkle(secilen),
    izgara(gunler, olaylar, (o) => subeAc(o.sube), sinirlar(olaylar)),
    // Bitirme gibi günü ve saati olmayan dersler ızgaraya giremez; planda oldukları altında görünür.
    secilen.some((s) => !s.dilimler.length) ? h("div.saatsiz", h("h3", cv("Saati olmayanlar")), secilen.filter((s) => !s.dilimler.length).map((s) => h("button.cip", { type: "button", stil: { "--ton": s.ton }, onclick: () => subeAc(s) }, `${s.kod} ${s.ad}`))) : "",
    secilen.length ? h("div.planListe", secilen.map((s) => h("div.planDers", { stil: { "--ton": s.ton } }, h("div", h("b.kod", s.kod), h("b", s.ad), onlineMi(s) && onlineRozet(), h("small", [`CRN ${s.crn}`, s.hoca].filter(Boolean).join(", ")), sorunListesi(notlar.get(s.crn))),
      h("button.simge", { type: "button", title: cv("Çıkar"), "aria-label": cv`${s.kod} dersini çıkar`, onclick: () => cikar(s) }, ikon("kapat")))),
    h("div.dugmeler", h("button.ikincil", { type: "button", onclick: kopyala }, cv("CRN'leri kopyala")), h("a.ikincil", { href: TASLAK, target: "_blank", rel: "noreferrer" }, cv("Kepler'de taslak"), ikon("dis"))),
    h("p.taslakNot", cv("Yukarıdaki “CRN'leri doldur”, Kepler'in ders kayıt sayfasını açıp CRN'leri kutulara yazar; kaydı sen gönderirsin. Aynı tuş o sayfanın üstünde de durur. Plan yalnız sende durur. Muaf olduğun dersler önşart denetimine girmeyebilir.")))
      : h("p.bosluk", cv("Yukarıdan branş, ders ve şube seç; hemen programda görünür.")));
}

const cikar = (s) => { d.planlar[d.aktif] = plan().filter((x) => x.crn !== s.crn); kaydet(); ciz(); };
async function ekle(s) {
  const kullanilan = new Set(plan().map((x) => x.ton));
  const l = sorunlar(s, plan()), cakisan = l.find((x) => x[2] === "cakisma"), eksik = l.some((x) => x[0] === "hata" && x[2] !== "cakisma");
  plan().push({ ...s, ton: dersTonu(s.kod, kullanilan) });
  kaydet(); ciz();
  tost([cv`${s.kod} eklendi.`, cakisan && `${cakisan[1]}.`, eksik && cv("Önşartın eksik.")].filter(Boolean).join(" "));
}

function subeAc(s) {
  const kutu = document.getElementById("ayrinti");
  pencere(null, "ders", s.kod, h("p.subeAd", s.ad), h("ul.subeBilgi", h("li", `CRN ${s.crn}`), s.hoca && h("li", s.hoca), s.dilimler.map((z) => h("li", [zaman(z), z.yer].filter(Boolean).join(", "))), h("li", onlineMi(s) ? onlineRozet() : s.yontem), h("li", cv`Kontenjan ${s.yazilan}/${s.kontenjan}`)),
    sorunListesi(sorunlar(s, plan())), dagilimKutusu(s.kod), h("div.dugmeler", h("button.ikincil", { type: "button", onclick: () => { cikar(s); kutu.close(); } }, cv("Plandan çıkar")), dis(`${ACIK}/DersBilgi?bransKodu=${s.kod.split(" ")[0]}&dersNo=${s.kod.split(" ")[1]}`, cv("Ders bilgisi"), ikon("dis"))));
}

function sonucCiz() {
  if (listeHata) return sonucKutu.replaceChildren(h("p.bosluk", listeHata), h("button.ikincil", { type: "button", onclick: seviyeYukle }, ikon("yenile"), cv("Yeniden dene")));
  if (!d.brans) return sonucKutu.replaceChildren(h("p.bosluk", cv("END, MAT, ING gibi bir ders kodu seç.")));
  if (!liste) return sonucKutu.replaceChildren(h("div.iskelet", h("i"), h("i"), h("i"), h("i")));
  const secilen = plan(), kelimeler = kucuk(ara).split(/\s+/).filter(Boolean);
  const uygun = liste.filter((s) => { const m = kucuk(`${s.kod} ${s.ad} ${s.hoca} ${s.crn}`); return kelimeler.every((k) => m.includes(k)); })
    .filter((s) => !gunSuz.size || (s.dilimler.length > 0 && s.dilimler.every((z) => gunSuz.has(z.gun))))
    .filter((s) => !bicimSuz || onlineMi(s) === (bicimSuz === "online"))
    .filter((s) => !cakisanGizle || !secilen.some((o) => o.crn !== s.crn && cakisanlar(s, o).length));
  const gruplar = Map.groupBy(uygun, (s) => s.kod);
  sonucKutu.replaceChildren(...(gruplar.size ? [...gruplar].map(([kod, l]) => dersKutusu(kod, l, kelimeler.length > 0 && gruplar.size <= 3)) : [h("p.bosluk", liste.length ? cv("Bu süzgece uyan ders yok.") : cv("Bu kodda açılmış ders yok."))]));
}

// Bir dersin şubeleri. neden: öneriyse niye önerildiği.
function dersKutusu(kod, l, acikGelsin, neden = "") {
  const secilen = plan(), anahtar = neden ? `o:${kod}` : kod, k = kosullar.get(kod), alinamaz = k?.uyari?.[0] === "hata", g = gecmis?.get(dersKoku(kod));
  const e = h("details", { open: acikDers.has(anahtar) || acikGelsin, ontoggle: () => acikDers[e.open ? "add" : "delete"](anahtar) },
    h("summary", h("b", kod), h("span", l[0].ad, neden && h(`small.neden${/kal(dın|mıştın)/.test(neden) ? ".kaldi" : ""}`, neden)), alinamaz ? h("small.hata", cv("Önşart eksik")) : g?.suruyor ? h("small", cv("Şu an alıyorsun")) : g?.harf && gectiMi(g.harf) ? h("small", cv`Geçtin, ${g.harf}`) : l.some((s) => secilen.some((x) => x.crn === s.crn)) ? h("small.ekliYazi", cv("Takviminde")) : h("small", cv`${l.length} şube`), ikon("asagi")),
    k?.uyari && sorunListesi([k.uyari]),
    dagilimKutusu(kod), subeUl(l, k));
  return e;
}
// Ekle ve Çıkar tuşlu şube listesi; taslakta ve Mezuniyet'ten açılan pencerede aynıdır.
function subeUl(l, k) {
  const secilen = plan();
  return h("ul", l.map((s) => {
      const var_ = secilen.some((x) => x.crn === s.crn), notlar = sorunlar(s, secilen).filter((x) => x !== k?.uyari);
      return h(var_ ? "li.sube.ekli" : "li.sube", h("div", var_ && h("small.ekliYazi", cv("Takviminde")), h("b", s.dilimler.length ? s.dilimler.map(zaman).join(", ") : bitirmeMi(s) ? cv("Haftalık saati yok") : cv("Saati belli değil"), onlineMi(s) && onlineRozet()), h("span", s.hoca || cv("Hoca yazmıyor")), h("small", [`CRN ${s.crn}`, ...new Set(s.dilimler.map((z) => z.yer).filter(Boolean)), cv`${s.yazilan}/${s.kontenjan} kişi`].filter(Boolean).join(", ")), sorunListesi(notlar)),
        h(`button.${var_ ? "ikincil" : "ana"}`, { type: "button", "aria-label": cv`${s.kod} CRN ${s.crn} ${var_ ? cv("çıkar") : cv("ekle")}`, onclick: () => (var_ ? cikar(s) : ekle(s)) }, var_ ? cv("Çıkar") : cv("Ekle")));
    }));
}

// ---- Mezuniyet'ten ekleme ----
// r: kalan zorunlu ders ({ kodlar, denk, ad }) ya da seçmeli gruptaki tek ders. Şubeler taslaktaki plana eklenir.
export async function programaEkleAc(kaynak, r, degisti) {
  const ic = h("div.programaEkle.subeler", { "aria-live": "polite" }, h("div.iskelet", h("i"), h("i"), h("i"))), kutu = document.getElementById("ayrinti");
  pencere(kaynak, "takvim", r.kodlar.join(" / "), h("p.subeAd", r.ad), ic);
  const acikMi = () => ic.isConnected && kutu.open;
  const kapaninca = () => { kutu.removeEventListener("close", kapaninca); if (pencereCiz === yaz) pencereCiz = null; degisti?.(); };
  let bulunan = null, donemYeni = null, program = "";
  function yaz() {
    if (!acikMi() || !bulunan) return;
    const odak = ic.contains(document.activeElement) && document.activeElement.getAttribute("aria-label");
    const uygun = bulunan.filter(bolumeAcik), l = uygun.length ? uygun : bulunan;
    ic.replaceChildren(
      donemYeni === false ? h("p.taslakNot", cv`Kepler hâlâ ${program} programını gösteriyor. Yeni dönemin şubeleri yayınlanınca burada onlar çıkar.`) : program ? h("p.taslakNot", program) : "",
      ...(l.length ? [
        h("div.planSec", { role: "group", "aria-label": cv("Hangi plana eklensin") }, PLANLAR.map((p) => h("button", { type: "button", "aria-pressed": String(p === d.aktif), "aria-label": cv`Plan ${p}`, onclick: async () => { d.aktif = p; kaydet(); await kosullariHesapla(l); ciz(); } }, cv`Plan ${p}`, d.planlar[p].length > 0 && h("small", String(d.planlar[p].length))))),
        uygun.length ? "" : h("p.sorunlar", h("span.hata", cv("Bölümüne açık şube yok. Aşağıdakiler başka programlara açık, almak için dilekçe gerekir."))),
        ...[...Map.groupBy(l, (s) => s.kod)].flatMap(([kod, s]) => { const k = kosullar.get(kod); return [kod === r.kodlar.join() ? "" : h("h3", kod, " ", h("small", s[0].ad)), (k?.uyari && sorunListesi([k.uyari])) || "", dagilimKutusu(kod), subeUl(s, k)]; }),
      ] : [h("p.bosluk", donemYeni === false ? cv("Bu dönem bu dersin şubesi yok.") : cv("Bu ders açılmamış.")), dagilimKutusu(r.kodlar[0])]),
      h("div.dugmeler", h("a.ikincil", { href: "#takvim/taslak", onclick: () => kutu.close() }, ikon("takvim"), cv("Taslağı aç"))));
    if (odak) (ic.querySelector(`[aria-label="${CSS.escape(odak)}"]`) ?? ic.querySelector("[aria-pressed=true]"))?.focus();
  }
  const yukle = async () => {
    try {
      taslakGorunumu(); await baslangic;
      if (!gecmis) await baslatilanGecmis;
      await bolumSozu;
      const [hepsi, ad] = await Promise.all([kodSubeleri(butunKodlar(r), true), donemAdi(d.seviye)]);
      await kosullariHesapla(hepsi);
      bulunan = hepsi; program = ad; donemYeni = programYeniMi(ad, sonDonem);
      yaz();
    } catch (hata) {
      ic.replaceChildren(keplerUyarisi(cv`Şubeler şu an okunamadı (${hata.message}).`, () => { ic.replaceChildren(h("div.iskelet", h("i"), h("i"))); yukle(); }));
    }
  };
  pencereCiz = yaz;
  kutu.addEventListener("close", kapaninca);
  yukle();
}
// Dersin durduğu planlar: ["A", "C"]. Denk koduyla eklenen de sayılır.
export async function planlari() {
  const { taslak } = await chrome.storage.local.get("taslak"), planlar = d?.planlar ?? taslak?.planlar ?? {};
  return (kodlar) => { const k = new Set(kodlar.map(dersKoku)); return PLANLAR.filter((p) => planlar[p]?.some((s) => k.has(dersKoku(s.kod)))); };
}

function oneriCiz() {
  if (!d || !kok?.hasChildNodes()) return;
  if (!oneri || (!oneri.sayi && !oneri.gruplar.length && !oneri.suren.length && !oneri.kalanlar.length)) return oneriKutu.replaceChildren();
  const ustBolum = [
    kalanBolumu(),
    oneri.suren.length > 0 && katlanir("suan", false, cv`Şu an bu dersleri alıyorsun (${oneri.suren.length})`, h("ul", oneri.suren.map((x) => h("li", h("b", x.kod), h("span", x.ad))))),
  ].filter(Boolean);
  const baslik = h("h2", cv("Sana önerilenler")), mezunBag = h("a", { href: "#mezuniyet" }, cv("Mezuniyet"));
  if (oneri.yeni !== true) return oneriKutu.replaceChildren(...ustBolum, baslik, h("p.taslakNot", oneri.yeni === false ? cv`Kepler hâlâ ${donem} programını gösteriyor. Yeni dönem yayınlanınca eksik derslerinden açılanlar burada çıkar. Kalan derslerin: ` : cv("Programın hangi döneme ait olduğu anlaşılamadı, bu yüzden ders önerilmiyor. Kalan derslerin: "), mezunBag, "."));
  const planda = new Set(plan().map((s) => dersKoku(s.kod))), alinamaz = (l) => l.every((s) => kosullar.get(s.kod)?.uyari?.[0] === "hata");
  const kutular = (r) => [...Map.groupBy(r.subeler, (s) => s.kod)].map(([kod, l]) => dersKutusu(kod, l, false, [r.neden, !r.kodlar.some((k) => dersKoku(k) === dersKoku(kod)) && cv`${r.kodlar[0]} yerine`, r.program].filter(Boolean).join(", ")));
  const bekleyen = oneri.dersler.filter((r) => !butunKodlar(r).some((k) => planda.has(dersKoku(k)))), uygun = bekleyen.filter((r) => !alinamaz(r.subeler)), onsartsiz = bekleyen.filter((r) => alinamaz(r.subeler));
  oneriKutu.replaceChildren(...ustBolum, baslik,
    ...uygun.flatMap(kutular),
    ...oneri.gruplar.map(grupKutusu),
    ...(uygun.length || oneri.gruplar.length ? [] : [h("p.taslakNot", bekleyen.length ? cv("Eksik derslerinin önşartı henüz tamam değil.") : oneri.dersler.length ? cv("Önerilen derslerin hepsi planında.") : cv("Eksik zorunlu derslerinden bu dönem açılan yok."))]),
    h("p.taslakNot", [onsartsiz.length && cv`Önşartın eksik olduğu için önerilmeyenler: ${onsartsiz.map((r) => r.kodlar[0]).join(", ")}.`, oneri.kapali.length && cv`Bu dönem bölümüne açılmayanlar: ${oneri.kapali.map((r) => r.kodlar[0]).join(", ")}.`, oneri.okunamadi && cv("Bazı dersler okunamadı, Yenile ile yeniden dene.")].filter(Boolean).join(" "), cv(" Bütün listeyi "), mezunBag, cv(" ekranında görürsün. Kesin seçim için danışmanına danış.")));
}

// Gruptan bu programda açılmış, önşartı tutan ve daha önce alınmamış dersler: [kod, şubeler]
async function grupAcilan(r) {
  const dersler = (await birKez(`g${r.grup}`, () => grupDersleriAl(r.grup))).filter((x) => { const g = gecmis?.get(dersKoku(x.kod)); return !g?.suruyor && !gectiMi(g?.harf); });
  const l = dersler.length ? await kodSubeleri(dersler.map((x) => x.kod)) : [];
  await kosullariHesapla(l);
  // Denk koduyla geçtiğin ya da aldığın ders yeniden önerilmez.
  const suren = new Set([...(gecmis ?? [])].filter(([, g]) => g.suruyor).flatMap(([k, g]) => [k, ...(g.denk ?? [])]));
  const aldin = async (kod) => suren.has(dersKoku(kod)) || (await denkler(dersKoku(kod)).catch(() => [])).some((k) => gectiMi(gecmis?.get(k)?.harf));
  return (await Promise.all([...Map.groupBy(l, (s) => s.kod)].filter(([kod]) => kosullar.get(kod)?.uyari?.[0] !== "hata").map(async (x) => ((await aldin(x[0])) ? null : x)))).filter(Boolean);
}

// ---- Otomatik program ----
const bolumeAcik = (s) => !bolumKodu || !s.programlar.length || s.programlar.includes(bolumKodu);
async function otoHazirla(kaynak) {
  const DURUM = { var: "", suruyor: cv("Önşartı şu an aldığın derse bağlı"), yok: cv("Önşartın eksik, kayıtta takılırsın") }, gorulen = new Set();
  const dersler = (oneri?.kalanlar ?? []).filter((x) => x.acik.length).map((x) => ({ kod: x.kod, ad: x.ad, alt: cv("kalan zorunlu"), subeler: x.acik, uyari: DURUM[x.durum] && `${DURUM[x.durum]}: ${x.gereken}.`, hazir: x.durum !== "yok" }));
  for (const x of dersler) gorulen.add(dersKoku(x.kod));
  for (const r of oneri?.dersler ?? []) if (!r.kodlar.some((k) => gorulen.has(dersKoku(k)))) dersler.push({ kod: r.kodlar[0], ad: r.ad || r.subeler[0].ad, alt: r.neden, subeler: r.subeler, hazir: false });
  await kosullariHesapla(dersler.flatMap((x) => x.subeler));
  otoAc(kaynak, {
    donem, yeni: oneri?.yeni, bolum: (bolumKodu ?? "").replace(/_.*/, ""), dersler, branslar: bransListesi, aktif: d.aktif, planlar: PLANLAR.map((ad) => ({ ad, sayi: d.planlar[ad].length })),
    // İleriki yarıyılların seçmelileri de erkenden alınabilir.
    gruplar: (oneri?.butunGruplar ?? []).map((r) => ({ anahtar: `${r.grup}#${r.donem}#${r.sira}`, ...secmeliAdi(r.ad, r.donem), program: r.program, al: async () => (await grupAcilan(r)).map(([kod, l]) => ({ kod, ad: l[0].ad, subeler: l })).sort((a, b) => a.kod.localeCompare(b.kod, "tr")) })),
    bransDersleri: async (id) => {
      const [l] = await Promise.all([subeler(d.seviye, id), onsartlar(id).catch(() => null)]), acik = l.filter(bolumeAcik);
      await kosullariHesapla(acik);
      return [...Map.groupBy(acik, (s) => s.kod)].map(([kod, s]) => ({ kod, ad: s[0].ad, subeler: s, uyari: kosullar.get(kod)?.uyari?.[0] === "hata" ? cv("Önşartın eksik, kayıtta takılırsın.") : "" }));
    },
    ceza: (s) => (kosullar.get(s.kod)?.uyari?.[0] === "hata" ? 2 : 0),
    uyarilar: (s) => sorunlar(s, []).filter(([tur]) => tur !== "bilgi").map(([, metin]) => metin),
    koy: (ad, l) => { d.planlar[ad] = renklendir(l); d.aktif = ad; kaydet(); kosullariHesapla().then(ciz); },
  });
}

// Seçmeli grubun açılan dersleri ancak açılınca okunur: grup onlarca koda yayılabilir.
function grupKutusu(r) {
  const anahtar = `g:${r.grup}#${r.donem}#${r.sira}`, ic = h("div", h("div.iskelet", h("i"), h("i")));
  const yukle = async () => {
    try {
      const acilan = await grupAcilan(r);
      const kaldi = (kod) => { const g = gecmis?.get(dersKoku(kod)); return g?.harf ? cv`${g.harf} ile kalmıştın` : cv("Seçmeli"); };
      acilan.sort(([a], [b]) => (kaldi(b) !== cv("Seçmeli")) - (kaldi(a) !== cv("Seçmeli")) || a.localeCompare(b, "tr"));
      ic.replaceChildren(...(acilan.length ? acilan.map(([kod, s]) => dersKutusu(kod, s, false, kaldi(kod))) : [h("p.bosluk", cv("Bu gruptan açılan ve alabileceğin ders yok."))]));
    } catch (hata) { ic.replaceChildren(keplerUyarisi(hata instanceof OturumKapali ? cv("Kepler oturumun kapalı.") : cv`Dersler şu an okunamadı (${hata.message}).`, () => { ic.replaceChildren(h("div.iskelet", h("i"), h("i"))); yukle(); })); }
  };
  const e = h("details.grup", { open: acikDers.has(anahtar), ontoggle: () => { acikDers[e.open ? "add" : "delete"](anahtar); if (e.open) yukle(); } },
    h("summary", h("b", cv("Seçmeli")), h("span", { title: r.ad }, secmeliAdi(r.ad, 0).tur, h("small.neden", [r.neden, r.program].filter(Boolean).join(", "))), h("small", cv("Dersleri gör")), ikon("asagi")), ic);
  return e;
}
