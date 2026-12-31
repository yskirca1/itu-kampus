// Ders programı taslağı: şubeleri okur, planlara ekletir, çakışma ve önşartları söyler.
import { KEPLER_GIRIS } from "./ortam.js";
import { h, ikon, dis, saat, tost } from "./arac.js";
import { OBS, OBS_NOTLAR, gecmisAl, mezuniyetAl, grupDersleriAl, denkDersler, kayitZamaniAl, ACIK_ISTEK } from "./obs.js";
import { kalanlar, programYeniMi, butunKodlar } from "./mezuniyet.js";
import { OturumKapali } from "./mail.js";
import { izgara, sinirlar } from "./takvim.js";
import { pencere } from "./kampus.js";
import { programiAyikla, onsartlariAyikla, onsartCozumle, gecmisKur, degerlendir, gerekenler, yapraklar, cakisanlar, gectiMi, kok as dersKoku, GUN_ADI } from "./onsart.js";

const ACIK = `${OBS}/public`, SAYFA = `${ACIK}/DersProgram`, TASLAK = `${OBS}/ogrenci/DersKayitIslemleri/DersKayitTaslak`;
const SEVIYELER = [["LS", "Lisans", 2], ["OL", "Önlisans", 1], ["LU", "Lisansüstü", 3], ["LUI", "Lisansüstü 2. öğretim", 5]];
const TONLAR = [255, 30, 155, 310, 75, 200, 350, 115, 280, 50, 175, 330];
const PLANLAR = ["A", "B", "C"];
const kucuk = (s) => s.toLocaleLowerCase("tr");
const sayfaAl = async (yol) => {
  const yanit = await fetch(`${ACIK}/${yol}`, ACIK_ISTEK);
  if (!yanit.ok) throw new Error(`Kepler ${yanit.status}`);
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
let kok, d, gecmis = null, gecmisDurum = "okunuyor", bransListesi = [], donem = "", liste = null, listeHata = "", ara = "", gunSuz = new Set(), cakisanGizle = false, bolumKodu;
const acikDers = new Set(), kosullar = new Map(); // ders kodu -> önşart sonucu
const plan = () => d.planlar[d.aktif];
const kaydet = () => chrome.storage.local.set({ taslak: d });

export function taslakGorunumu() {
  if (!kok) { kok = h("div.taslak"); baslat(); }
  return kok;
}
addEventListener("focus", () => { if (gecmisDurum === "kapali" && kok?.isConnected) gecmisYukle(); });

async function baslat() {
  const v = await chrome.storage.local.get(["taslak", "gecmis", "mezuniyet"]);
  mezun = v.mezuniyet?.programlar ?? null;
  d = { aktif: "A", seviye: "LS", brans: null, ...v.taslak };
  d.planlar = { A: [], B: [], C: [], ...v.taslak?.planlar };
  if (v.gecmis) gecmisKoy(v.gecmis);
  iskeletCiz();
  gecmisYukle(); mezunYukle();
  seviyeYukle();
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
  programKodu(no, g.program).then((k) => { if (k === bolumKodu) return; bolumKodu = k; ciz(); oneriHesapla(); }, () => {});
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

// Eksik zorunlu dersin önşartı: "var" tamam, "suruyor" bu dönemki dersine bağlı, "yok" henüz alınamaz. Şartı olmayan ders listelenmez.
async function onsartDurumu(r) {
  try {
    const l = await branslar(d.seviye);
    for (const kod of r.kodlar) {
      const id = l.find((b) => b.kod === kod.split(" ")[0])?.id;
      const metin = id && (await onsartlar(id)).get(kod)?.metin, agac = metin ? onsartCozumle(metin) : null;
      if (!agac) continue;
      const durum = degerlendir(agac, gecmis);
      return { kod, ad: r.ad, durum, gereken: durum === "var" ? "" : gerekenler(agac, gecmis, durum === "suruyor" ? "suruyor" : "yok") };
    }
  } catch { /* şart okunamadıysa ders yorumlanmaz */ }
  return null;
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
async function kodSubeleri(kodlar) {
  const seviye = d.seviye, istenen = new Set(kodlar.map(dersKoku)), l = await branslar(seviye);
  const idler = [...new Set(kodlar.map((k) => l.find((b) => b.kod === k.split(" ")[0])?.id).filter(Boolean))];
  const hepsi = (await Promise.all(idler.map(async (id) => (await Promise.all([subeler(seviye, id), onsartlar(id).catch(() => null)]))[0]))).flat().filter((s) => istenen.has(dersKoku(s.kod)));
  return hepsi.filter((s) => !bolumKodu || !s.programlar.length || s.programlar.includes(bolumKodu));
}
async function oneriHesapla() {
  const no = ++oneriNo;
  if (!mezun?.length || !gecmis || !donem || !sonDonem) { oneri = null; return oneriCiz(); }
  // Çift anadalda iki programda da eksik olan ders bir kez önerilir.
  const gorulen = new Set(), kalan = mezun.flatMap((p) => kalanlar(p.satirlar, gecmis).map((r) => ({ ...r, program: mezun.length > 1 ? p.ad : "" })))
    .filter((r) => { const k = r.secmeli ? `g${r.grup}#${r.donem}#${r.sira}` : r.kodlar.map(dersKoku).sort().join(); return k && !gorulen.has(k) && gorulen.add(k); });
  // Kalınan ama planda zorunlu olmayan dersler (çoğu seçmeli) de söylenir.
  const plandaki = new Set(mezun.flatMap((p) => p.satirlar.flatMap((r) => butunKodlar(r).map(dersKoku))));
  const kalinan = [...gecmis].filter(([k, g]) => !plandaki.has(k) && g.harf && !gectiMi(g.harf) && /^(FF|VF|BZ)$/.test(g.harf)).map(([, g]) => ({ kodlar: [g.kod], ad: "", oncelik: 0, neden: `${g.harf} ile kalmıştın, planında zorunlu değil` }));
  const zorunlu = [...kalan.filter((r) => !r.secmeli && !r.suruyor && r.oncelik < 3 && r.kodlar.length), ...kalinan].sort((a, b) => a.oncelik - b.oncelik);
  const yeni = programYeniMi(donem, sonDonem);
  const adlar = new Map(mezun.flatMap((p) => p.satirlar.flatMap((r) => butunKodlar(r).map((k) => [dersKoku(k), r.ad]))));
  // Plan dışındaki derslerin adı Kepler'in ders programından gelir.
  const { kepler } = await chrome.storage.local.get("kepler");
  for (const p of kepler?.program ?? []) if (!adlar.has(dersKoku(p.kod))) adlar.set(dersKoku(p.kod), p.ad);
  const suren = [...gecmis].filter(([, g]) => g.suruyor).map(([k, g]) => ({ kod: g.kod, ad: adlar.get(k) ?? "" }));
  const bagli = (await Promise.all(kalan.filter((r) => !r.secmeli && !r.suruyor && r.kodlar.length).map(onsartDurumu))).filter(Boolean);
  if (no !== oneriNo) return;
  const sonuc = { suren, bagli, yeni, dersler: [], gruplar: kalan.filter((r) => r.secmeli && !r.suruyor && r.oncelik < 3), kapali: [], okunamadi: false, sayi: zorunlu.length };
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
  } catch (hata) { listeHata = `Ders kodları okunamadı: ${hata.message}`; }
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
  } catch (hata) { if (brans === d.brans) listeHata = `Dersler okunamadı: ${hata.message}`; }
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
        else sonuc.uyari = ["uyari", `Önşart: ${gerekenler(ifade, new Map(), "yok")}`];
      } catch { sonuc.uyari = ["uyari", "Önşartı var ama okunamadı, Kepler'den bak"]; }
    }
    kosullar.set(s.kod, sonuc);
  }));
}
async function onsartUyarisi(ifade) {
  const durum = degerlendir(ifade, gecmis);
  if (durum === "var") return null;
  if (durum === "suruyor") return ["uyari", `${gerekenler(ifade, gecmis, "suruyor")} dersini bu dönem alıyorsun, geçersen alabilirsin`];
  if (durum === "belirsiz") return ["uyari", `Önşart notun yorumlanamadı: ${gerekenler(ifade, gecmis, "belirsiz")}`];
  const eksik = [...new Set(yapraklar(ifade).filter((y) => degerlendir(y, gecmis) === "yok").map((y) => dersKoku(y.ders)))];
  // Denk sayılan bir ders geçilmişse kesin konuşulmaz; kalan eksikler yine söylenir.
  let okunamadi = false;
  const denk = (await Promise.all(eksik.map(async (k) => [k, (await denkler(k).catch(() => { okunamadi = true; return []; })).find((x) => gectiMi(gecmis.get(x)?.harf))]))).filter(([, x]) => x);
  const sayilirsa = new Map([...gecmis, ...denk.map(([k, x]) => [k, gecmis.get(x)])]);
  const denkNotu = denk.length ? `${denk.map(([k, x]) => `${k} yerine ${x}`).join(", ")} geçmişsin, denk sayılıp sayılmadığını danışmanına sor` : "";
  if (denk.length && degerlendir(ifade, sayilirsa) !== "yok") return ["uyari", denkNotu];
  const notlu = eksik.map((k) => !sayilirsa.has(k) || !gecmis.get(k)?.harf ? "" : `${k} notun ${gecmis.get(k).harf}`).filter(Boolean);
  const neden = [gerekenler(ifade, sayilirsa, "yok"), ...(notlu.length ? [notlu.join(", ")] : []), ...(denkNotu ? [denkNotu] : [])].join(". ");
  return okunamadi ? ["uyari", `Önşart eksik görünüyor: ${neden}. Denk dersler okunamadı, Kepler'den bak`] : ["hata", `Alamazsın. Önce şunu geçmen gerekiyor: ${neden}`];
}

const zaman = (z) => `${GUN_ADI[z.gun]} ${saat(z.bas)} – ${saat(z.bit)}`;
function sorunlar(s, digerleri) {
  const l = [], k = kosullar.get(s.kod);
  if (s.kalkti) l.push(["hata", "Bu şube artık listede yok"]);
  if (k?.uyari) l.push(k.uyari);
  for (const o of digerleri) {
    if (o.crn === s.crn) continue;
    const c = cakisanlar(s, o);
    if (c.length) l.push(["hata", `${o.kod} ile çakışıyor: ${c.map(zaman).join(", ")}`, "cakisma"]);
    if (dersKoku(o.kod) === dersKoku(s.kod)) l.push(["uyari", `Planda bu dersin başka şubesi var (CRN ${o.crn})`]);
  }
  if (k?.kredi) l.push(["uyari", `En az ${k.kredi} kredi tamamlamış olman gerekiyor`]);
  else if (k?.krediBilinmiyor) l.push(["uyari", "Kredi ya da sınıf şartı var, Kepler'den bak"]);
  if (bolumKodu && s.programlar.length && !s.programlar.includes(bolumKodu)) l.push(["uyari", `Bölümün (${bolumKodu}) bu şubeyi alabilenler arasında yazmıyor`]);
  if (s.kontenjan > 0 && s.yazilan >= s.kontenjan) l.push(["uyari", `Kontenjan dolu, ${s.yazilan}/${s.kontenjan}`]);
  const g = gecmis?.get(dersKoku(s.kod));
  if (g?.harf && gectiMi(g.harf)) l.push(["bilgi", `Bu dersi ${g.harf} ile geçmişsin`]);
  else if (g?.suruyor) l.push(["bilgi", "Bu dersi bu dönem alıyorsun"]);
  return l;
}
const sorunListesi = (l) => l.length > 0 && h("ul.sorunlar", l.map(([tur, metin]) => h(`li.${tur}`, metin)));

// ---- Ekran ----
const oneriKutu = h("div.subeler.oneri", { "aria-live": "polite" }), planKutu = h("div"), sonucKutu = h("div.subeler", { "aria-live": "polite" }), ustNot = h("div");
function iskeletCiz() {
  const seviye = h("select", { "aria-label": "Eğitim düzeyi", onchange: (e) => { d.seviye = e.target.value; d.brans = null; kaydet(); seviyeYukle(); } }, SEVIYELER.map(([id, ad]) => h("option", { value: id }, ad)));
  seviye.value = d.seviye;
  const brans = h("select", { id: "taslakBrans", "aria-label": "Ders kodu", onchange: (e) => { d.brans = Number(e.target.value) || null; acikDers.clear(); kaydet(); bransYukle(); } }, h("option", { value: "" }, "Ders kodu seç"), bransListesi.map((b) => h("option", { value: b.id }, b.kod)));
  brans.value = d.brans ?? "";
  const girdi = h("input", { type: "search", placeholder: "Ders, hoca ya da CRN", "aria-label": "Derslerde ara", value: ara, oninput: (e) => { ara = e.target.value; sonucCiz(); } });
  const gun = (i) => h("button", { type: "button", "aria-pressed": String(gunSuz.has(i)), "aria-label": GUN_ADI[i], onclick: (e) => { gunSuz[gunSuz.has(i) ? "delete" : "add"](i); e.currentTarget.setAttribute("aria-pressed", String(gunSuz.has(i))); sonucCiz(); } }, GUN_ADI[i].slice(0, 3));
  const gizle = h("input", { type: "checkbox", checked: cakisanGizle, onchange: (e) => { cakisanGizle = e.target.checked; sonucCiz(); } });
  kok.replaceChildren(ustNot, h("div.taslakAlan", planKutu, h("section.dersSec", oneriKutu, h("h2", "Ders ekle"), h("div.secimler.formAlan", seviye, brans), h("label.suz", ikon("ara"), girdi),
    h("div.gunSuz", { role: "group", "aria-label": "Yalnız seçilen günlerdeki dersler" }, [0, 1, 2, 3, 4].map(gun)), h("label.onay", gizle, "Çakışanları gizle"), sonucKutu)));
  ciz();
}

function ciz() {
  if (!d || !kok.hasChildNodes()) return;
  ustNot.replaceChildren(h("p.taslakUst", donem && h("b", donem), kayitZamani && (kayitZamani.bit || kayitZamani.bas) > Date.now() && h("b", kayitZamani.acik ? "Ders kaydın şu an açık" : `Ders kaydın: ${new Date(kayitZamani.bas).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`), h("span", gecmisDurum === "tamam" ? "Yeni dönemin dersleri Kepler'de yayınlanınca burada görünür." :
    gecmisDurum === "kapali" ? ["Önşartları notlarınla karşılaştırmak için ", dis(OBS_NOTLAR, KEPLER_GIRIS), "."] : gecmisDurum === "hata" ? "Geçmiş notların okunamadı, önşartlar yalnız yazıyla gösterilir." : "Geçmiş notların okunuyor.")));
  planCiz(); oneriCiz(); sonucCiz();
}

function planCiz() {
  const secilen = plan(), notlar = new Map(secilen.map((s) => [s.crn, sorunlar(s, secilen)]));
  const olaylar = secilen.flatMap((s) => s.dilimler.map((z) => ({ tur: "ders", sube: s, ders: { ton: s.ton, ad: s.kod, kod: s.hoca || s.ad }, ...z, sinif: notlar.get(s.crn).some(([t]) => t === "hata") ? ".sorunlu" : "" })));
  const gunSayisi = Math.max(5, ...olaylar.map((o) => o.gun + 1));
  const gunler = GUN_ADI.slice(0, gunSayisi).map((ad, i) => ({ ad, uyar: (o) => o.gun === i }));
  const kopyala = async () => { await navigator.clipboard.writeText(secilen.map((s) => s.crn).join(" ")); tost("CRN'ler kopyalandı."); };
  planKutu.replaceChildren(
    h("div.planSec", { role: "group", "aria-label": "Plan" }, PLANLAR.map((p) => h("button", { type: "button", "aria-pressed": String(p === d.aktif), onclick: async () => { d.aktif = p; kaydet(); await kosullariHesapla(); ciz(); } }, `Plan ${p}`, d.planlar[p].length > 0 && h("small", String(d.planlar[p].length))))),
    izgara(gunler, olaylar, (o) => subeAc(o.sube), sinirlar(olaylar)),
    secilen.length ? h("div.planListe", secilen.map((s) => h("div.planDers", { stil: { "--ton": s.ton } }, h("div", h("b.kod", s.kod), h("b", s.ad), h("small", [`CRN ${s.crn}`, s.hoca].filter(Boolean).join(", ")), sorunListesi(notlar.get(s.crn))),
      h("button.simge", { type: "button", title: "Çıkar", "aria-label": `${s.kod} dersini çıkar`, onclick: () => cikar(s) }, ikon("kapat")))),
    h("div.dugmeler", h("button.ana", { type: "button", onclick: kopyala }, "CRN'leri kopyala"), h("a.ikincil", { href: TASLAK, target: "_blank", rel: "noreferrer" }, "Kepler'de taslak", ikon("dis"))),
    h("p.taslakNot", "Bu plan yalnız sende durur, Kepler'e kayıt yapmaz. Muaf olduğun dersler önşart denetimine girmeyebilir."))
      : h("p.bosluk", "Ders kodunu seç, istediğin şubeleri ekle."));
}

const cikar = (s) => { d.planlar[d.aktif] = plan().filter((x) => x.crn !== s.crn); kaydet(); ciz(); };
async function ekle(s) {
  const kullanilan = new Set(plan().map((x) => x.ton));
  const l = sorunlar(s, plan()), cakisan = l.find((x) => x[2] === "cakisma"), eksik = l.some((x) => x[0] === "hata" && x[2] !== "cakisma");
  plan().push({ ...s, ton: TONLAR.find((t) => !kullanilan.has(t)) ?? TONLAR[plan().length % TONLAR.length] });
  kaydet(); ciz();
  tost([`${s.kod} eklendi.`, cakisan && `${cakisan[1]}.`, eksik && "Önşartın eksik."].filter(Boolean).join(" "));
}

function subeAc(s) {
  const kutu = document.getElementById("ayrinti");
  pencere(null, "ders", s.kod, h("p.subeAd", s.ad), h("ul.subeBilgi", h("li", `CRN ${s.crn}`), s.hoca && h("li", s.hoca), s.dilimler.map((z) => h("li", [zaman(z), z.yer].filter(Boolean).join(", "))), h("li", s.yontem), h("li", `Kontenjan ${s.yazilan}/${s.kontenjan}`)),
    sorunListesi(sorunlar(s, plan())), h("div.dugmeler", h("button.ikincil", { type: "button", onclick: () => { cikar(s); kutu.close(); } }, "Plandan çıkar"), dis(`${ACIK}/DersBilgi?bransKodu=${s.kod.split(" ")[0]}&dersNo=${s.kod.split(" ")[1]}`, "Ders bilgisi", ikon("dis"))));
}

function sonucCiz() {
  if (listeHata) return sonucKutu.replaceChildren(h("p.bosluk", listeHata), h("button.ikincil", { type: "button", onclick: seviyeYukle }, ikon("yenile"), "Yeniden dene"));
  if (!d.brans) return sonucKutu.replaceChildren(h("p.bosluk", "END, MAT, ING gibi bir ders kodu seç."));
  if (!liste) return sonucKutu.replaceChildren(h("div.iskelet", h("i"), h("i"), h("i"), h("i")));
  const secilen = plan(), kelimeler = kucuk(ara).split(/\s+/).filter(Boolean);
  const uygun = liste.filter((s) => { const m = kucuk(`${s.kod} ${s.ad} ${s.hoca} ${s.crn}`); return kelimeler.every((k) => m.includes(k)); })
    .filter((s) => !gunSuz.size || (s.dilimler.length > 0 && s.dilimler.every((z) => gunSuz.has(z.gun))))
    .filter((s) => !cakisanGizle || !secilen.some((o) => o.crn !== s.crn && cakisanlar(s, o).length));
  const gruplar = Map.groupBy(uygun, (s) => s.kod);
  sonucKutu.replaceChildren(...(gruplar.size ? [...gruplar].map(([kod, l]) => dersKutusu(kod, l, kelimeler.length > 0 && gruplar.size <= 3)) : [h("p.bosluk", liste.length ? "Bu süzgece uyan ders yok." : "Bu kodda açılmış ders yok.")]));
}

// Bir dersin şubeleri. neden: öneriyse niye önerildiği.
function dersKutusu(kod, l, acikGelsin, neden = "") {
  const secilen = plan(), anahtar = neden ? `o:${kod}` : kod, k = kosullar.get(kod), alinamaz = k?.uyari?.[0] === "hata", g = gecmis?.get(dersKoku(kod));
  const e = h("details", { open: acikDers.has(anahtar) || acikGelsin, ontoggle: () => acikDers[e.open ? "add" : "delete"](anahtar) },
    h("summary", h("b", kod), h("span", l[0].ad, neden && h("small.neden", neden)), alinamaz ? h("small.hata", "Önşart eksik") : g?.suruyor ? h("small", "Şu an alıyorsun") : g?.harf && gectiMi(g.harf) ? h("small", `Geçtin, ${g.harf}`) : h("small", `${l.length} şube`), ikon("asagi")),
    k?.uyari && sorunListesi([k.uyari]),
    h("ul", l.map((s) => {
      const var_ = secilen.some((x) => x.crn === s.crn), notlar = sorunlar(s, secilen).filter((x) => x !== k?.uyari);
      return h("li.sube", h("div", h("b", s.dilimler.length ? s.dilimler.map(zaman).join(", ") : "Saati belli değil"), h("span", s.hoca || "Hoca yazmıyor"), h("small", [`CRN ${s.crn}`, ...new Set(s.dilimler.map((z) => z.yer).filter(Boolean)), /Sanal|Online/.test(s.yontem) && "Çevrimiçi", `${s.yazilan}/${s.kontenjan} kişi`].filter(Boolean).join(", ")), sorunListesi(notlar)),
        h(`button.${var_ ? "ikincil" : "ana"}`, { type: "button", "aria-label": `${s.kod} CRN ${s.crn} ${var_ ? "çıkar" : "ekle"}`, onclick: () => (var_ ? cikar(s) : ekle(s)) }, var_ ? "Çıkar" : "Ekle"));
    })));
  return e;
}

function oneriCiz() {
  if (!d || !kok?.hasChildNodes()) return;
  if (!oneri || (!oneri.sayi && !oneri.gruplar.length && !oneri.suren.length)) return oneriKutu.replaceChildren();
  const ustBolum = [
    oneri.suren.length > 0 && h("div.suAn", h("h2", "Şu an bu dersleri alıyorsun"), h("ul", oneri.suren.map((x) => h("li", h("b", x.kod), h("span", x.ad))))),
    oneri.bagli.length > 0 && h("div.suAn", h("h2", "Bağlantılı dersler"), h("ul", oneri.bagli.map((x) => h(`li.${x.durum}`, h("b", x.kod), h("span", x.ad, h("small", x.durum === "var" ? "Önşartın tamam." : x.durum === "suruyor" ? `Şu an aldığın derse bağlı: ${x.gereken} gerekiyor, sağlayamazsan alamazsın.` : `Bunu henüz seçemezsin: ${x.gereken} gerekiyor. Yine de plana ekleyebilirsin.`)))))),
  ].filter(Boolean);
  const baslik = h("h2", "Sana önerilenler"), mezunBag = h("a", { href: "#mezuniyet" }, "Mezuniyet");
  if (oneri.yeni !== true) return oneriKutu.replaceChildren(...ustBolum, baslik, h("p.taslakNot", oneri.yeni === false ? `Kepler hâlâ ${donem} programını gösteriyor. Yeni dönem yayınlanınca eksik derslerinden açılanlar burada çıkar. Kalan derslerin: ` : "Programın hangi döneme ait olduğu anlaşılamadı, bu yüzden ders önerilmiyor. Kalan derslerin: ", mezunBag, "."));
  const planda = new Set(plan().map((s) => dersKoku(s.kod))), alinamaz = (l) => l.every((s) => kosullar.get(s.kod)?.uyari?.[0] === "hata");
  const kutular = (r) => [...Map.groupBy(r.subeler, (s) => s.kod)].map(([kod, l]) => dersKutusu(kod, l, false, [r.neden, !r.kodlar.some((k) => dersKoku(k) === dersKoku(kod)) && `${r.kodlar[0]} yerine`, r.program].filter(Boolean).join(", ")));
  const bekleyen = oneri.dersler.filter((r) => !butunKodlar(r).some((k) => planda.has(dersKoku(k)))), uygun = bekleyen.filter((r) => !alinamaz(r.subeler)), onsartsiz = bekleyen.filter((r) => alinamaz(r.subeler));
  oneriKutu.replaceChildren(...ustBolum, baslik,
    ...uygun.flatMap(kutular),
    ...oneri.gruplar.map(grupKutusu),
    ...(uygun.length || oneri.gruplar.length ? [] : [h("p.taslakNot", bekleyen.length ? "Eksik derslerinin önşartı henüz tamam değil." : oneri.dersler.length ? "Önerilen derslerin hepsi planında." : "Eksik zorunlu derslerinden bu dönem açılan yok.")]),
    h("p.taslakNot", [onsartsiz.length && `Önşartın eksik olduğu için önerilmeyenler: ${onsartsiz.map((r) => r.kodlar[0]).join(", ")}.`, oneri.kapali.length && `Bu dönem bölümüne açılmayanlar: ${oneri.kapali.map((r) => r.kodlar[0]).join(", ")}.`, oneri.okunamadi && "Bazı dersler okunamadı, Yenile ile yeniden dene."].filter(Boolean).join(" "), " Bütün listeyi ", mezunBag, " ekranında görürsün. Kesin seçim için danışmanına danış."));
}

// Seçmeli grubun açılan dersleri ancak açılınca okunur: grup onlarca koda yayılabilir.
function grupKutusu(r) {
  const anahtar = `g:${r.grup}#${r.donem}#${r.sira}`, ic = h("div", h("div.iskelet", h("i"), h("i")));
  const yukle = async () => {
    try {
      const dersler = (await birKez(`g${r.grup}`, () => grupDersleriAl(r.grup))).filter((x) => { const g = gecmis?.get(dersKoku(x.kod)); return !g?.suruyor && !gectiMi(g?.harf); });
      const l = dersler.length ? await kodSubeleri(dersler.map((x) => x.kod)) : [];
      await kosullariHesapla(l);
      // Denk koduyla geçtiğin ya da aldığın ders yeniden önerilmez.
      const suren = new Set([...(gecmis ?? [])].filter(([, g]) => g.suruyor).flatMap(([k, g]) => [k, ...(g.denk ?? [])]));
      const aldin = async (kod) => suren.has(dersKoku(kod)) || (await denkler(dersKoku(kod)).catch(() => [])).some((k) => gectiMi(gecmis?.get(k)?.harf));
      const acilan = (await Promise.all([...Map.groupBy(l, (s) => s.kod)].filter(([kod]) => kosullar.get(kod)?.uyari?.[0] !== "hata").map(async (x) => ((await aldin(x[0])) ? null : x)))).filter(Boolean);
      const kaldi = (kod) => { const g = gecmis?.get(dersKoku(kod)); return g?.harf ? `${g.harf} ile kalmıştın` : "Seçmeli"; };
      acilan.sort(([a], [b]) => (kaldi(b) !== "Seçmeli") - (kaldi(a) !== "Seçmeli") || a.localeCompare(b, "tr"));
      ic.replaceChildren(...(acilan.length ? acilan.map(([kod, s]) => dersKutusu(kod, s, false, kaldi(kod))) : [h("p.bosluk", "Bu gruptan açılan ve alabileceğin ders yok.")]));
    } catch (hata) { ic.replaceChildren(h("p.bosluk", `Grup okunamadı: ${hata.message}`)); }
  };
  const e = h("details.grup", { open: acikDers.has(anahtar), ontoggle: () => { acikDers[e.open ? "add" : "delete"](anahtar); if (e.open) yukle(); } },
    h("summary", h("b", "Seçmeli"), h("span", r.ad, h("small.neden", [r.neden, r.program].filter(Boolean).join(", "))), h("small", "Dersleri gör"), ikon("asagi")), ic);
  return e;
}
