// Kepler'den okunan öğrenci ekranları: mezuniyet, staj, akademik takvim ve danışman.
import { SAFARI, KEPLER_GIRIS } from "./ortam.js";
import { h, ikon, dis, bicim, gunBasi, gunFarki, yazSayi } from "./arac.js";
import { OBS, OBS_NOTLAR, gecmisAl, mezuniyetAl, grupDersleriAl, stajAl, danismanAl, akademikTakvimTurleri, akademikTakvimDonemleri, akademikTakvimAl } from "./obs.js";
import { OturumKapali } from "./mail.js";
import { portalStajAl, PORTAL_STAJ, PORTAL_ANA } from "./portal.js";
import { kalanlar } from "./mezuniyet.js";
import { gecmisKur, kok as dersKoku, gectiMi } from "./onsart.js";
import { pencere } from "./kampus.js";

const iskelet = () => h("div.iskelet", h("i"), h("i"), h("i"), h("i"));

function uyari(hata, tekrar) {
  const kapali = hata instanceof OturumKapali;
  return h("div.bosDurum", h("h3", kapali ? (SAFARI ? "Açık bir Kepler sekmesi gerekiyor" : "Kepler'e giriş yapman gerekiyor") : "Kepler'den okunamadı"),
    h("p", kapali ? "Kepler yeni sekmede açılır. Giriş yapıp dönünce burası dolar." : hata.message),
    h("div.dugmeler", kapali && h("a.ana", { href: OBS_NOTLAR, target: "_blank", rel: "noreferrer" }, KEPLER_GIRIS), h("button.ikincil", { type: "button", onclick: tekrar }, "Tekrar dene")));
}

// Önce depodaki son hâl gösterilir, sonra Kepler'den tazelenir. Giriş yapılıp dönülünce kendiliğinden yeniden dener.
function ekran(anahtar, al, ciz) {
  let kok, veri, hata = null, istek = 0;
  const yaz = () => kok.replaceChildren(...(veri ? [ciz(veri, yaz)] : hata ? [] : [iskelet()]), ...(hata ? [uyari(hata, yukle)] : []));
  async function yukle() {
    const no = ++istek;
    hata = null;
    if (!veri) { yaz(); veri = (await chrome.storage.local.get(anahtar))[anahtar]; if (veri) yaz(); }
    try {
      const yeni = await al();
      if (no !== istek) return;
      veri = yeni;
      chrome.storage.local.set({ [anahtar]: yeni });
    } catch (h_) { if (no !== istek) return; hata = h_; }
    yaz();
  }
  addEventListener("focus", () => { if (hata instanceof OturumKapali && kok?.isConnected) yukle(); });
  return { goster() { if (!kok) { kok = h("div.ogrenci"); yukle(); } return kok; }, yenile() { if (kok) yukle(); } };
}

// ---- Mezuniyet ----
let secili = 0;
const gruplar = new Map(), acik = new Set();
const kodYaz = (r) => (r.kodlar.length ? r.kodlar.join(" / ") : "Seçmeli");

function grupIci(kutu, r, gecmis) {
  if (!gruplar.has(r.grup)) gruplar.set(r.grup, grupDersleriAl(r.grup).catch((hata) => { gruplar.delete(r.grup); throw hata; }));
  gruplar.get(r.grup).then((l) => kutu.replaceChildren(...(l.length ? [h("ul.grupDers", l.map((d) => {
    const g = gecmis?.get(dersKoku(d.kod));
    return h("li", h("b", d.kod), h("span", d.ad), g?.suruyor ? h("small", "Bu dönem alıyorsun") : g?.harf && h(`small${gectiMi(g.harf) ? "" : ".hata"}`, g.harf));
  }))] : [h("p.bosluk", "Bu grupta ders görünmüyor.")])), (hata) => kutu.replaceChildren(h("p.bosluk", hata instanceof OturumKapali ? "Kepler oturumun kapalı." : `Dersler okunamadı: ${hata.message}`)));
}
function kalanSatir(r, gecmis) {
  const ozet = [h("b.dersKod", kodYaz(r)), h("span", h("b", r.ad), h("small", r.suruyor ? (r.surenKod ? `Yerine denk sayılan ${r.surenKod} dersini alıyorsun` : "Bu dönem alıyorsun") : r.kaldi ? r.neden : r.secmeli ? "Bu gruptan bir ders seçeceksin" : null)), h("small.kredi", r.kredi != null && `${yazSayi(r.kredi, 1)} kredi`)];
  if (!r.secmeli) return h(`div.kalanDers${r.kaldi ? ".kaldi" : r.suruyor ? ".suruyor" : ""}`, ozet);
  const ic = h("div", iskelet()), anahtar = `${r.grup}#${r.donem}#${r.sira}`;
  const e = h("details.kalanGrup", { open: acik.has(anahtar), ontoggle: () => { acik[e.open ? "add" : "delete"](anahtar); if (e.open) grupIci(ic, r, gecmis); } }, h("summary.kalanDers", ozet, ikon("asagi")), ic);
  return e;
}
function mezuniyetCiz({ programlar, dersler }, yaz) {
  const p = programlar[secili] ?? programlar[0], gecmis = dersler && gecmisKur(dersler);
  const kalan = kalanlar(p.satirlar, gecmis), tamam = p.satirlar.filter((r) => r.tamam), suren = kalan.filter((r) => r.suruyor).length;
  const donemler = [...Map.groupBy([...kalan].sort((a, b) => a.donem - b.donem || a.sira - b.sira), (r) => r.donem)];
  return h("div",
    programlar.length > 1 && h("div.planSec", { role: "group", "aria-label": "Program" }, programlar.map((x, i) => h("button", { type: "button", "aria-pressed": String(x === p), onclick: () => { secili = i; yaz(); } }, x.ad || `Program ${i + 1}`))),
    h("p.mezunOzet", h("strong", kalan.length ? `${kalan.length} ders kaldı` : "Bütün derslerin tamam"), suren > 0 && h("span", `${suren} tanesini bu dönem alıyorsun`)),
    h("div.olcutler", p.olcut.map((o) => h(`div.olcut${o.var >= o.gerek ? ".tamam" : ""}`, h("small", o.ad), h("b", `${yazSayi(o.var)} / ${yazSayi(o.gerek)}`), h("i", { role: "presentation", stil: { "--d": Math.max(0, Math.min(1, o.var / o.gerek)) } })))),
    h("div.dugmeler", h("a.ana", { href: "#takvim/taslak" }, ikon("takvim"), "Önümüzdeki dönemi planla"), h("a.ikincil", { href: `${OBS}/ogrenci/MezuniyetIslemleri/MezuniyetimeNeKaldi`, target: "_blank", rel: "noreferrer" }, "Kepler'de aç", ikon("dis"))),
    donemler.map(([d, l]) => h("section.kalanDonem", h("h2.araBaslik", d ? `${d}. yarıyıl` : "Diğer"), l.map((r) => kalanSatir(r, gecmis)))),
    tamam.length > 0 && h("details.tamamlar", { open: acik.has("tamam"), ontoggle: (e) => acik[e.target.open ? "add" : "delete"]("tamam") }, h("summary", h("b", `Tamamladıkların (${tamam.length})`), ikon("asagi")),
      h("ul.grupDers", tamam.map((r) => h("li", h("b", kodYaz(r)), h("span", r.ad), h("small", r.harf || "Sayıldı"))))),
    h("p.taslakNot", [p.plan && `Ders planın: ${p.plan}.`, "Hesap Kepler'indir. Muafiyet, denk ders ve çift anadal gibi durumlarda son sözü danışmanın ve Öğrenci İşleri söyler."].filter(Boolean).join(" ")));
}
const mezuniyet = ekran("mezuniyet", async () => {
  const [programlar, g] = await Promise.all([mezuniyetAl(), gecmisAl().catch(() => null)]);
  if (g) chrome.storage.local.set({ gecmis: g });
  return { programlar, dersler: g?.dersler ?? (await chrome.storage.local.get("gecmis")).gecmis?.dersler ?? null };
}, mezuniyetCiz);

// ---- Staj ----
const tarih = (t) => (t > 0 ? bicim(new Date(t), { day: "numeric", month: "long", year: "numeric" }) : "");
// Kepler sayılan günleri, Portal başvurunun durumunu ve belgelerini verir.
function stajKarti(s) {
  const eksik = s.belgeler.filter((b) => !b.tamam && !b.istege), g = s.gecerli.toLocaleLowerCase("tr"), gecersiz = /değil|geçersiz|red|iptal/.test(g), onayli = !gecersiz && g.startsWith("geçerli") && s.gun > 0, anahtar = `staj:${s.firma}#${s.tarih}`;
  return h("section.stajKart", h("header", h("div", h("h3", s.firma || "Staj"), h("small", [s.tur && `${s.tur} stajı`, s.kapsam, s.tarih].filter(Boolean).join(", "))),
    h(`small.rozet${onayli ? ".iyi" : gecersiz ? ".kotu" : ""}`, onayli ? `${s.gun} gün sayıldı` : gecersiz ? s.gecerli : "Henüz onaylanmadı")),
    h("dl", [["Durum", s.durum], ["Geçerlilik", s.gecerli], ["Açıklama", s.aciklama]].filter(([, v]) => v && v !== "-").map(([ad, v]) => h("div", h("dt", ad), h("dd", v)))),
    s.belgeler.length > 0 && h("details", { open: acik.has(anahtar), ontoggle: (e) => acik[e.target.open ? "add" : "delete"](anahtar) }, h("summary", h("b", gecersiz ? "Belgeler" : eksik.length ? `${eksik.length} belge yüklenmemiş` : "Belgeler tamam"), ikon("asagi")),
      h("ul.belgeler", s.belgeler.map((b) => h(`li${b.tamam ? ".tamam" : b.istege ? ".istege" : ""}`, h("i"), h("span", b.ad), h("small", b.tamam ? b.tarih || "Yüklendi" : b.istege ? "İstenirse" : "Yüklenmemiş"))))));
}
function stajCiz({ kepler, portal, portalHata }) {
  const gunler = [...Map.groupBy(kepler ?? [], (s) => s.tur || "Staj")].map(([tur, l]) => ({ tur, gun: l.reduce((t, s) => t + (Number(s.gun) || 0), 0), gerek: Math.max(0, ...l.map((s) => Number(s.gerek) || 0)) })).filter((x) => x.gerek > 0);
  const kayitli = (kepler ?? []).map((s) => h("div.kalanDers.staj", h("span", h("b", s.yer || "Yeri yazmıyor"), h("small", [tarih(s.bas), tarih(s.bit)].filter(Boolean).join(" – "))), h(`small.rozet${Number(s.gun) > 0 ? ".iyi" : ""}`, Number(s.gun) > 0 ? `${s.gun} gün sayıldı` : "Henüz sayılmadı")));
  return h("div",
    gunler.length > 0 && h("div.olcutler", gunler.map((x) => h(`div.olcut${x.gun >= x.gerek ? ".tamam" : ""}`, h("small", x.tur), h("b", `${x.gun} / ${x.gerek} gün`), h("i", { role: "presentation", stil: { "--d": Math.min(1, x.gun / x.gerek) } })))),
    portal?.length ? portal.map(stajKarti) : kayitli.length ? kayitli : !portalHata && h("div.bosDurum", ikon("canta"), h("h3", "Staj kaydın yok"), h("p", "Portal'dan başvurunca durumu ve belgeleri burada görünür.")),
    portalHata && h("p.taslakNot", portalHata === "kapali" ? ["Başvuru durumu ve belgeler için ", dis(PORTAL_ANA, "Portal'a giriş yap"), ", sonra Yenile'ye bas."] : `Portal'daki staj bilgisi okunamadı: ${portalHata}`),
    kepler == null && h("p.taslakNot", "Kepler'e giriş yapmadığın için sayılan ve gereken günler gösterilemiyor."),
    h("p.taslakNot", "Belge yüklemek ve yeni staj başlatmak için Portal'ı kullan."), h("div.dugmeler", h("a.ikincil", { href: PORTAL_STAJ, target: "_blank", rel: "noreferrer" }, "Portal'da staj işlemleri", ikon("dis"))));
}
async function stajTopla() {
  const [k, p] = await Promise.allSettled([stajAl(), portalStajAl()]);
  if (k.status === "rejected" && p.status === "rejected") throw k.reason;
  return { kepler: k.value ?? null, portal: p.value ?? null, portalHata: p.status === "rejected" ? (p.reason instanceof OturumKapali ? "kapali" : p.reason.message) : "" };
}
const staj = ekran("stajlar", stajTopla, stajCiz);

export const mezuniyetGorunumu = () => mezuniyet.goster();
export const stajGorunumu = () => staj.goster();
export const ogrenciYenile = (sekme) => (sekme === "staj" ? staj : mezuniyet).yenile();

// ---- Pencereler ----
async function doldur(kutu, is) {
  kutu.replaceChildren(iskelet());
  try { kutu.replaceChildren(...await is()); } catch (hata) { kutu.replaceChildren(uyari(hata, () => doldur(kutu, is))); }
}
export function danismanAc(kaynak) {
  const ic = h("div");
  pencere(kaynak, "kisi", "Danışman", ic);
  doldur(ic, async () => { const l = await danismanAl(); return l.length ? [h("ul.portalListe", l.map((d) => h("li", h("b", d.ad), h("p", [d.tur, d.birim].filter(Boolean).join(", ")))))] : [h("p.bosluk", "Kepler'de danışman bilgin yok.")]; });
}

export function akademikTakvimAc(kaynak) {
  const liste = h("div", { "aria-live": "polite" });
  const tur = h("select", { "aria-label": "Takvim türü" }), donem = h("select", { "aria-label": "Dönem" }), secim = h("div.secimler.formAlan", { hidden: true }, tur, donem);
  const secenek = (s, l) => s.replaceChildren(...l.map((x) => h("option", { value: x.id }, x.ad)));
  let no = 0;
  const olaylar = () => { const benim = ++no; doldur(liste, async () => {
    const l = await akademikTakvimAl(donem.value);
    if (benim !== no) return [...liste.childNodes];
    const bugun = gunBasi(new Date()), sirada = l.findIndex((o) => o.bit >= +bugun);
    queueMicrotask(() => liste.querySelector(".sirada")?.scrollIntoView({ block: "center" }));
    return l.length ? [h("ul.portalListe.akademik", l.map((o, i) => {
      const kala = gunFarki(bugun, new Date(o.bas)), ayni = gunFarki(new Date(o.bas), new Date(o.bit)) === 0;
      return h(`li${o.bit < +bugun ? ".gecti" : i === sirada ? ".sirada" : ""}`, h("b", o.ad), h("p", ayni ? tarih(o.bas) : `${tarih(o.bas)} – ${tarih(o.bit)}`, o.bit >= +bugun && h("strong", kala > 0 ? `${kala} gün kaldı` : "Şu an")));
    }))] : [h("p.bosluk", "Bu dönemin takvimi yayınlanmamış.")];
  }); };
  const donemler = async () => { secenek(donem, await akademikTakvimDonemleri(tur.value)); secim.hidden = false; olaylar(); };
  tur.addEventListener("change", () => doldur(liste, async () => { await donemler(); return [...liste.childNodes]; }));
  donem.addEventListener("change", olaylar);
  pencere(kaynak, "takvim", "Akademik takvim", secim, liste);
  const basla = async () => {
    liste.replaceChildren(iskelet());
    try { const t = await akademikTakvimTurleri(); secenek(tur, t); const ls = t.find((x) => /^lisans(?!üstü)/i.test(x.ad)); if (ls) tur.value = ls.id; await donemler(); }
    catch (hata) { liste.replaceChildren(uyari(hata, basla)); }
  };
  basla();
}
