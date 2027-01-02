// İTÜ'nün herkese açık akademik takvimi: tablo sayfası okunur, Takvim'de aylık görünümde gösterilir.
import { cv, dilde, dilDegisince } from "./dil.js";
import { h, ikon, dis, bicim, gunBasi, gunFarki } from "./arac.js";

export const ITU_TAKVIM = "https://www.takvim.sis.itu.edu.tr/AkademikTakvim/TR/akademik-takvim";
let TURLER;
dilde(() => { TURLER = [[15, cv("Lisans")], [19, cv("Lisansüstü")], [18, cv("İngilizce hazırlık")]]; });
const AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];

// "09 Temmuz 2026", "24 - 26 Ağustos 2026", "28 Eylül 10:00 - 02 Ekim 2026 17:00": eksik ay ve yıl sondakinden alınır.
export function tarihAraligi(metin) {
  const parcalar = String(metin ?? "").split(/\s+[-–]\s+/).map((p) => {
    const m = /^\s*(\d{1,2})(?:\s+([a-zçğıöşü]+))?(?:\s+(\d{4}))?/i.exec(p.replace(/İ/g, "i"));
    if (!m) return null;
    const ay = m[2] ? AYLAR.indexOf(m[2].toLocaleLowerCase("tr")) : null;
    return { gun: Number(m[1]), ay: ay === -1 ? null : ay, yil: m[3] ? Number(m[3]) : null, saat: /(\d{1,2}):(\d{2})/.exec(p)?.[0] ?? "" };
  });
  if (!parcalar.length || parcalar.some((p) => !p)) return null;
  const son = parcalar.at(-1), ilk = parcalar[0];
  if (son.ay == null || son.yil == null) return null;
  const bitis = new Date(son.yil, son.ay, son.gun);
  const ay = ilk.ay ?? son.ay, yil = ilk.yil ?? (ay > son.ay ? son.yil - 1 : son.yil);
  return { bas: +new Date(yil, ay, ilk.gun), bit: +bitis, saat: parcalar.length > 1 ? "" : son.saat };
}

export function takvimiAyikla(doc) {
  return [...doc.querySelectorAll("tr")].flatMap((r) => {
    const [ad, tarih] = [...r.cells].map((c) => c.textContent.replace(/\s+/g, " ").trim());
    const a = tarihAraligi(tarih);
    return ad && a ? [{ ad, metin: tarih, ...a }] : [];
  }).sort((a, b) => a.bas - b.bas || a.bit - b.bit);
}

async function takvimAl(tur) {
  const yanit = await fetch(`${ITU_TAKVIM}/AkademikTakvimTablo.php?takvimadi=${tur}`, { credentials: "omit" });
  if (!yanit.ok) throw new Error(cv`İTÜ takvim sayfası ${yanit.status}`);
  const liste = takvimiAyikla(new DOMParser().parseFromString(await yanit.text(), "text/html"));
  if (!liste.length) throw new Error(cv("Takvim sayfasında tarih bulunamadı."));
  return liste;
}

let kok = null, tur = 15, liste = null, hata = null, ay = null, secili = null, istek = 0;
dilDegisince(() => (kok = null));
export const akademikGorunumu = () => { if (!kok) { kok = h("div.akademikAy"); const s = gunBasi(new Date()); secili = +s; ay = new Date(s.getFullYear(), s.getMonth(), 1); yukle(); } return kok; };
const GUNLUK = 864e5;
// Ana sayfa için: önce saklanan liste, bir günden eskiyse siteden tazelenmişi verilir. Okunamazsa sessiz kalır.
export async function akademikOku(ver) {
  const { akademikTur: t = 15, akademikZaman = 0 } = await chrome.storage.local.get(["akademikTur", "akademikZaman"]), anahtar = `akademik${t}`;
  const eski = (await chrome.storage.local.get(anahtar))[anahtar];
  if (eski) ver(eski);
  if (eski && Date.now() - akademikZaman < GUNLUK) return;
  try { const yeni = await takvimAl(t); chrome.storage.local.set({ [anahtar]: yeni, akademikZaman: Date.now() }); ver(yeni); } catch { /* sonraki açılışta yeniden denenir */ }
}
export const akademikYenile = () => { if (kok) yukle(); };

// Önce saklanan liste gösterilir, sonra siteden tazelenir.
async function yukle() {
  const no = ++istek;
  if (no === 1) tur = (await chrome.storage.local.get("akademikTur")).akademikTur ?? 15;
  const anahtar = `akademik${tur}`;
  hata = null; liste = (await chrome.storage.local.get(anahtar))[anahtar] ?? null; ciz();
  try {
    const yeni = await takvimAl(tur);
    if (no !== istek) return;
    liste = yeni;
    chrome.storage.local.set({ [anahtar]: yeni, akademikZaman: Date.now() });
  } catch (h_) { if (no !== istek) return; hata = h_; }
  ciz();
}

const kalanYazi = (o, bugun) => (o.bit < bugun ? cv("Geçti") : o.bas > bugun ? cv`${gunFarki(new Date(bugun), new Date(o.bas))} gün kaldı` : o.bit > bugun ? cv`Sürüyor, ${gunFarki(new Date(bugun), new Date(o.bit))} gün sonra bitiyor` : cv("Bugün"));

function ciz() {
  const bugun = +gunBasi(new Date()), yil = ay.getFullYear(), no = ay.getMonth();
  const gunSayisi = new Date(yil, no + 1, 0).getDate(), bosluk = (ay.getDay() + 6) % 7;
  const git = (n) => () => { ay = new Date(yil, no + n, 1); secili = +(n === 0 ? gunBasi(new Date()) : ay); if (n === 0) ay = new Date(new Date().getFullYear(), new Date().getMonth(), 1); ciz(); };
  const turSec = h("select", { "aria-label": cv("Takvim türü"), onchange: (e) => { tur = Number(e.target.value); chrome.storage.local.set({ akademikTur: tur, akademikZaman: 0 }); yukle(); } }, TURLER.map(([id, ad]) => h("option", { value: id, selected: id === tur }, ad)));
  const gunler = Array.from({ length: gunSayisi }, (_, i) => {
    const g = +new Date(yil, no, i + 1), o = (liste ?? []).filter((x) => x.bas <= g && x.bit >= g), uclar = o.filter((x) => x.bas === g || x.bit === g);
    return h(`button.ayGun${g === bugun ? ".bugun" : ""}${o.length > uclar.length ? ".surenVar" : ""}`, { type: "button", "aria-pressed": String(g === secili), "aria-label": cv`${bicim(new Date(g), { day: "numeric", month: "long" })}, ${o.length} iş`, onclick: () => { secili = g; ciz(); } },
      h("b", String(i + 1)), uclar.slice(0, 2).map((x) => h(`small${x.bas === g ? "" : ".bitis"}`, x.bas !== x.bit && x.bit === g ? cv`Son gün: ${x.ad}` : x.ad)), uclar.length > 2 && h("small.fazla", `+${uclar.length - 2}`), uclar.length > 0 && h("i", { "aria-hidden": "true" }));
  });
  const o = (liste ?? []).filter((x) => x.bas <= secili && x.bit >= secili).sort((a, b) => (a.bit - a.bas) - (b.bit - b.bas));
  const siradaki = o.length ? [] : (liste ?? []).filter((x) => x.bas > secili).slice(0, 3);
  const satir = (x) => h(x.bit === secili && x.bas !== x.bit ? "li.sonGun" : "li", h("b", x.ad), h("p", h("span", x.metin), h("strong", kalanYazi(x, bugun))));
  kok.replaceChildren(
    h("div.ayUst", h("h2", bicim(ay, { month: "long", year: "numeric" })),
      h("button.ikincil", { type: "button", "aria-label": cv("Önceki ay"), onclick: git(-1) }, "‹"), h("button.ikincil", { type: "button", onclick: git(0) }, cv("Bugün")), h("button.ikincil", { type: "button", "aria-label": cv("Sonraki ay"), onclick: git(1) }, "›"), turSec),
    ...(hata ? [h("p.taslakNot", liste ? cv("Takvim tazelenemedi, son okunan hâli gösteriliyor.") : cv`Takvim okunamadı: ${hata.message}`)] : []),
    h("div.ayIzgara", [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")].map((x) => h("span.ayBaslik", x)), Array.from({ length: bosluk }, () => h("span")), gunler),
    h("section.ayListe", h("h3", bicim(new Date(secili), { day: "numeric", month: "long", weekday: "long" })),
      o.length ? h("ul.portalListe.akademik", o.map(satir)) : h("p.bosluk", liste ? cv("Bu gün için takvimde iş yok.") : cv("Takvim okunuyor…")),
      siradaki.length > 0 && h("div", h("h3", cv("Sıradakiler")), h("ul.portalListe.akademik", siradaki.map(satir)))),
    h("div.dugmeler", dis(`${ITU_TAKVIM}/AkademikTakvimTablo.php?takvimadi=${tur}`, cv("İTÜ'nün sayfasında aç "), ikon("dis"))));
}
