// Kepler'den okunan öğrenci ekranları: mezuniyet, staj, akademik takvim ve danışman.
import { SAFARI, KEPLER_GIRIS } from "./ortam.js";
import { h, ikon, dis, bicim, gunBasi, gunFarki, yazSayi } from "./arac.js";
import { OBS, OBS_NOTLAR, gecmisAl, mezuniyetAl, grupDersleriAl, stajAl, danismanAl, akademikDurumAl, borcAl, belgeAl, kayitGecmisiAl, akademikTakvimTurleri, akademikTakvimDonemleri, akademikTakvimAl } from "./obs.js";
import { OturumKapali } from "./mail.js";
import { portalStajAl, portalTablolariAl, PORTAL_STAJ, PORTAL_ANA, PORTAL_BURS, PORTAL_OTOPARK } from "./portal.js";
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
  const ozet = [h("b.dersKod", kodYaz(r)), h("span", h("b", r.ad), h("small", r.suruyor ? (r.secmeli ? `Bu dönem ${r.surenKod} dersini alıyorsun` : r.surenKod ? `Yerine denk sayılan ${r.surenKod} dersini alıyorsun` : "Bu dönem alıyorsun") : r.kaldi ? r.neden : r.secmeli ? "Bu gruptan bir ders seçeceksin" : null)), h("small.kredi", r.kredi != null && `${yazSayi(r.kredi, 1)} kredi`)];
  if (!r.secmeli) return h(`div.kalanDers${r.kaldi ? ".kaldi" : r.suruyor ? ".suruyor" : ""}`, ozet);
  const ic = h("div", iskelet()), anahtar = `${r.grup}#${r.donem}#${r.sira}`;
  const e = h("details.kalanGrup", { open: acik.has(anahtar), ontoggle: () => { acik[e.open ? "add" : "delete"](anahtar); if (e.open) grupIci(ic, r, gecmis); } }, h(`summary.kalanDers${r.suruyor ? ".suruyor" : ""}`, ozet, ikon("asagi")), ic);
  return e;
}
function mezuniyetCiz({ programlar, dersler }, yaz) {
  const p = programlar[secili] ?? programlar[0], gecmis = dersler && gecmisKur(dersler);
  const kalan = kalanlar(p.satirlar, gecmis), tamam = p.satirlar.filter((r) => r.tamam), suren = kalan.filter((r) => r.suruyor).length;
  const donemler = [...Map.groupBy([...kalan].sort((a, b) => a.donem - b.donem || a.sira - b.sira), (r) => r.donem)];
  return h("div",
    programlar.length > 1 && h("div.planSec", { role: "group", "aria-label": "Program" }, programlar.map((x, i) => h("button", { type: "button", "aria-pressed": String(x === p), onclick: () => { secili = i; yaz(); } }, x.ad || `Program ${i + 1}`))),
    h("p.mezunOzet", h("strong", kalan.length > suren ? `${kalan.length - suren} ders kaldı` : suren ? "Son derslerini alıyorsun" : "Bütün derslerin tamam"), suren > 0 && h("span", `Bu dönem aldığın ${suren} ders hariç`)),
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

// ---- Akademik durum ----
const not2 = (n) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Notları girilmemiş dönemde Kepler kredi ve ortalamayı 0 verir; bu bir not değildir.
const bosDonem = (d) => !d.kredi && !d.ort;
function durumCiz(programlar) {
  return h("div", programlar.map((p) => {
    const dolu = p.donemler.filter((d) => !bosDonem(d)), son = dolu[0], once = dolu[1], fark = son?.genel != null && once?.genel != null ? son.genel - once.genel : null, enIyi = dolu.filter((d) => d.ort != null).sort((a, b) => b.ort - a.ort)[0], sinif = p.donemler.find((d) => d.sinif)?.sinif, kayitGoster = new Set(p.donemler.map((d) => d.kayit).filter(Boolean)).size > 1;
    return h("section.durumProgram",
      h("p.mezunOzet", h("strong", p.durum || "Akademik durum"), h("span", [p.ad, p.birim].filter(Boolean).join(", "))),
      h("div.olcutler", [["Genel ortalama", son?.genel != null && not2(son.genel), fark != null && Math.abs(fark) >= 0.005 && `Son dönemde ${not2(Math.abs(fark))} ${fark > 0 ? "yükseldi" : "düştü"}`], ["Son dönem ortalaması", son?.ort != null && not2(son.ort), son?.ad], ["En iyi dönemin", enIyi && not2(enIyi.ort), enIyi?.ad], ["Sınıf", sinif]]
        .filter(([, v]) => v).map(([ad, v, alt]) => h("div.olcut", h("small", ad), h("b", v), alt && h("small", alt)))),
      h("div.durumTablo", h("table", h("thead", h("tr", ["Dönem", "Sınıf", "Kredi", "Dönem ort.", "Genel ort.", ...(kayitGoster ? ["Ders kaydı"] : [])].map((x) => h("th", { scope: "col" }, x)))),
        h("tbody", p.donemler.map((d) => h("tr", h("th", { scope: "row" }, d.ad), h("td", d.sinif || "–"), ...(bosDonem(d) ? ["–", "–", "–"].map((x) => h("td", x)) : [h("td", d.kredi == null ? "–" : yazSayi(d.kredi, 1)), h("td", d.ort == null ? "–" : not2(d.ort), d.ort != null && h("i", { role: "presentation", stil: { "--d": Math.min(1, d.ort / 4) } })), h("td", h("b", d.genel == null ? "–" : not2(d.genel)))]), kayitGoster && h("td", d.kayit || "–")))))));
  }), h("div.dugmeler", h("button.ikincil", { type: "button", onclick: (e) => transkriptAc(e.currentTarget) }, ikon("dosya"), "Transkript"), h("a.ikincil", { href: `${OBS}/ogrenci/DersKayitIslemleri/AkademikDurum`, target: "_blank", rel: "noreferrer" }, "Kepler'de aç", ikon("dis"))));
}
const durum = ekran("akademikDurum", akademikDurumAl, durumCiz);

export const durumGorunumu = () => durum.goster();
export const mezuniyetGorunumu = () => mezuniyet.goster();
export const stajGorunumu = () => staj.goster();
export const ogrenciYenile = (sekme) => ({ staj, durum }[sekme] ?? mezuniyet).yenile();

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

export function borcAc(kaynak) {
  const ic = h("div");
  pencere(kaynak, "para", "Borç", ic);
  const satir = (b) => h("li", h("b", [b.tur || "Borç", typeof b.tutar === "number" ? `${b.tutar.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL` : b.tutar].filter(Boolean).join(", ")), h("p", [b.donem, b.odendi ? `Ödendi${b.odeme ? `, ${tarih(b.odeme)}` : ""}` : b.son ? `Son ödeme ${tarih(b.son)}` : b.durum].filter(Boolean).join(", ")));
  doldur(ic, async () => {
    const l = await borcAl(), acikBorc = l.filter((b) => !b.odendi), odenen = l.filter((b) => b.odendi);
    return [acikBorc.length ? h("ul.portalListe", acikBorc.map(satir)) : h("p.bosluk", "Kepler'de ödenmemiş borcun görünmüyor."), odenen.length > 0 && h("details.tamamlar", h("summary", h("b", `Ödenenler (${odenen.length})`), ikon("asagi")), h("ul.portalListe", odenen.map(satir))),
      h("div.dugmeler", h("a.ikincil", { href: `${OBS}/ogrenci/KatkiPayiIslemleri/BorcBilgisi`, target: "_blank", rel: "noreferrer" }, "Kepler'de aç", ikon("dis")))].filter(Boolean);
  });
}

// Belge bellekte durur; pencere kapanınca bırakılır. belgeler: [Kepler'deki ad, düğme yazısı, dosya adı]
function belgeAc(kaynak, baslik, belgeler, not) {
  const ic = h("div"), dugmeler = belgeler.map((b) => h("button", { type: "button", onclick: () => sec(b) }, b[1]));
  let adres = "", no = 0;
  const birak = () => { if (adres) URL.revokeObjectURL(adres); adres = ""; };
  function sec(b) {
    const benim = ++no;
    dugmeler.forEach((d, i) => d.setAttribute("aria-pressed", String(belgeler[i] === b)));
    doldur(ic, async () => {
      const belge = await belgeAl(b[0]);
      if (benim !== no || !ic.isConnected) return [...ic.childNodes];
      birak(); adres = URL.createObjectURL(belge);
      return [h("iframe.belge", { src: adres, title: baslik }), h("div.dugmeler", h("a.ana", { href: adres, download: b[2] }, "İndir"), h("a.ikincil", { href: adres, target: "_blank" }, "Yeni sekmede aç", ikon("dis"))), h("p.taslakNot", not)];
    });
  }
  pencere(kaynak, "dosya", baslik, belgeler.length > 1 && h("div.planSec", { role: "group", "aria-label": "Dil" }, dugmeler), ic);
  sec(belgeler[0]);
  ic.closest("dialog")?.addEventListener("close", () => { no++; birak(); }, { once: true });
}
export const transkriptAc = (kaynak) => belgeAc(kaynak, "Transkript", [["TranskriptOnizleme", "Türkçe", "transkript.pdf"], ["TranskriptIngilizceOnizleme", "İngilizce", "transcript.pdf"]], "Bu bir önizlemedir. Resmî belgeyi Öğrenci İşleri ya da e-Devlet verir.");
export const mikroKrediAc = (kaynak) => belgeAc(kaynak, "Mikrokredi", [["MikroKrediOnizleme", "", "mikrokredi.pdf"]], "Bu, Kepler'in önizlemesidir.");

const ITU_TAKVIM = "https://www.takvim.sis.itu.edu.tr/AkademikTakvim/TR/akademik-takvim/";
export function kayitGecmisiAc(kaynak) {
  const ic = h("div");
  pencere(kaynak, "yaz", "Kayıt geçmişi", ic);
  doldur(ic, async () => {
    const l = await kayitGecmisiAl();
    return [l.length ? h("ul.portalListe", l.map((i) => h("li", h("b", i.zaman ? new Date(i.zaman).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Tarihi yok"),
      i.sonuclar.map((r) => h(`p.kayitSonuc${r.oldu ? ".oldu" : ""}`, h("span", `${r.islem}: ${r.ders || `CRN ${r.crn}`}${r.ders ? ` (CRN ${r.crn})` : ""}`), h("strong", r.oldu ? "Yapıldı" : r.neden)))))) : h("p.bosluk", "Kepler'de ders kayıt denemen görünmüyor.")];
  });
}

// Portal'daki tablo sayfaları: burs başvuruları ve otopark aboneliği. Saklanmaz.
function portalPenceresi(kaynak, simge, baslik, adres, bolumler, bos, not) {
  const ic = h("div");
  pencere(kaynak, simge, baslik, ic);
  const dolu = async () => {
    ic.replaceChildren(iskelet());
    const ac = h("div.dugmeler", h("a.ikincil", { href: adres, target: "_blank", rel: "noreferrer" }, "Portal'da aç", ikon("dis")));
    try {
      const tablolar = await portalTablolariAl(adres), l = bolumler.map((ad, i) => [ad, tablolar[i] ?? []]).filter(([, satirlar]) => satirlar.length);
      ic.replaceChildren(...(l.length ? l.flatMap(([ad, satirlar]) => [h("h3.araBaslik", ad), h("ul.portalListe", satirlar.map((s) => h("li", h("b", s[0][1]), h("p", s.slice(1).map(([k, v]) => `${k}: ${v}`).join(", ")))))]) : [h("p.bosluk", bos)]), ...(not ? [h("p.taslakNot", not)] : []), ac);
    } catch (hata) {
      ic.replaceChildren(h("p.bosluk", hata instanceof OturumKapali ? "Portal'a giriş yapman gerekiyor." : `Portal okunamadı: ${hata.message}`), h("div.dugmeler", h("a.ana", { href: PORTAL_ANA, target: "_blank", rel: "noreferrer" }, "Portal'a giriş yap"), h("button.ikincil", { type: "button", onclick: dolu }, "Tekrar dene")));
    }
  };
  dolu();
}
export const bursAc = (kaynak) => portalPenceresi(kaynak, "para", "Burs", PORTAL_BURS, ["Başvuruların"], "Kayıtlı burs başvurun yok.", "Yeni başvuru Portal'dan yapılır.");
export const otoparkAc = (kaynak) => portalPenceresi(kaynak, "araba", "Otopark", PORTAL_OTOPARK, ["Aktif abonelikler", "Geçmiş abonelikler"], "Otopark aboneliğin görünmüyor.", "Abonelik almak ve iptal etmek için Portal'ı kullan.");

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
    }))] : [h("p.bosluk", "Kepler bu dönemin takvimini boş veriyor. İTÜ takvimi kendi sayfasında yayınlıyor."), h("div.dugmeler", h("a.ana", { href: ITU_TAKVIM, target: "_blank", rel: "noreferrer" }, "İTÜ akademik takvimi", ikon("dis")))];
  }); };
  // En yeni dönemin takvimi boş olabilir: önce bugünü içeren, yoksa takvimi yayınlanmış en yeni dönem açılır.
  const donemler = async () => {
    const l = await akademikTakvimDonemleri(tur.value), simdi = +gunBasi(new Date());
    const dolu = (await Promise.all(l.slice(0, 5).map(async (x) => ({ id: x.id, olay: await akademikTakvimAl(x.id).catch(() => []) })))).filter((x) => x.olay.length);
    const icinde = dolu.filter((x) => Math.min(...x.olay.map((o) => o.bas)) <= simdi && Math.max(...x.olay.map((o) => o.bit)) >= simdi);
    secenek(donem, l);
    const secilen = (icinde.at(-1) ?? dolu[0])?.id;
    if (secilen != null) donem.value = secilen;
    secim.hidden = false; olaylar();
  };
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
