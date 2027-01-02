// Kepler'den okunan öğrenci ekranları: mezuniyet, akademik durum, staj ve pencereler.
import { SAFARI, KEPLER_GIRIS } from "./ortam.js";
import { h, ikon, dis, bicim, yazSayi, tost } from "./arac.js";
import { OBS, OBS_GIRIS, gecmisAl, mezuniyetAl, grupDersleriAl, stajAl, danismanAl, akademikDurumAl, borcAl, belgeAl, kayitGecmisiAl, alinanlarAl } from "./obs.js";
import { OturumKapali, rehberAra, GELEN_KUTUSU } from "./mail.js";
import { yazmaAc } from "./posta.js";
import { portalStajAl, portalTablolariAl, PORTAL_STAJ, PORTAL_ANA, PORTAL_BURS, PORTAL_OTOPARK } from "./portal.js";
import { programaEkleAc, planlari } from "./taslak.js";
import { kalanlar, butunKodlar, donemKazanci, donemNo, secmeliAdi } from "./mezuniyet.js";
import { kova } from "./su.js";
import { gecmisKur, kok as dersKoku, gectiMi, harfSirasi } from "./onsart.js";
import { krediAl } from "./kredi.js";
import { pencere } from "./kampus.js";
import { keplerUyarisi, kepleriGoster } from "./yanmenu.js";

const iskelet = () => h("div.iskelet", h("i"), h("i"), h("i"), h("i"));

function uyari(hata, tekrar) {
  const kapali = hata instanceof OturumKapali;
  return h("div.bosDurum", h("h3", kapali ? (SAFARI ? "Açık bir Kepler sekmesi gerekiyor" : "Kepler'e giriş yapman gerekiyor") : "Kepler'den okunamadı"),
    h("p", kapali ? "Kepler yeni sekmede açılır. Giriş yapıp dönünce burası dolar." : hata.message),
    h("div.dugmeler", kapali ? h("a.ana", { href: OBS_GIRIS, target: "_blank", rel: "noreferrer" }, KEPLER_GIRIS) : h("button.ikincil", { type: "button", onclick: kepleriGoster }, ikon("kilit"), "Kepler'e bağlı olduğundan emin ol"), h("button.ikincil", { type: "button", onclick: tekrar }, "Tekrar dene")));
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
// Programa ekle: derse tıklayınca şubeleri açılır, eklenince satırda hangi planda olduğu yazar.
const eklenir = (r) => ({ type: "button", title: "Program taslağına ekle", "data-kodlar": butunKodlar(r).join("|"), onclick: (e) => programaEkleAc(e.currentTarget, r, planlariYaz) });
async function planlariYaz() {
  const bul = await planlari();
  for (const e of document.querySelectorAll("[data-kodlar]")) { const p = bul(e.dataset.kodlar.split("|")); e.querySelector(".eklePlan").textContent = p.length ? `Plan ${p.join(", ")}` : "Programa ekle"; e.classList.toggle("planda", p.length > 0); }
}
const ekleYazi = () => h("span.ekleYazi", ikon("takvim"), h("span.eklePlan", "Programa ekle"));
const kodYaz = (r) => (r.kodlar.length ? r.kodlar.join(" / ") : "Seçmeli");

function grupIci(kutu, r, gecmis) {
  if (!gruplar.has(r.grup)) gruplar.set(r.grup, grupDersleriAl(r.grup).catch((hata) => { gruplar.delete(r.grup); throw hata; }));
  gruplar.get(r.grup).then((l) => (setTimeout(planlariYaz), kutu.replaceChildren(...(l.length ? [h("ul.grupDers", l.map((d) => {
    const g = gecmis?.get(dersKoku(d.kod));
    const not_ = g?.suruyor ? h("small", "Bu dönem alıyorsun") : g?.harf && h(`small${gectiMi(g.harf) ? "" : ".hata"}`, g.harf);
    // Geçtiğin ya da aldığın seçmeli eklenmez.
    return g?.suruyor || gectiMi(g?.harf) ? h("li", h("b", d.kod), h("span", d.ad), not_) : h("li", h("button.grupEkle", eklenir({ kodlar: [d.kod], ad: d.ad }), h("b", d.kod), h("span", d.ad, not_), ekleYazi()));
  }))] : [h("p.bosluk", "Bu grupta ders görünmüyor.")]))), (hata) => kutu.replaceChildren(keplerUyarisi(hata instanceof OturumKapali ? "Kepler oturumun kapalı." : `Dersler şu an okunamadı (${hata.message}).`, () => { kutu.replaceChildren(iskelet()); grupIci(kutu, r, gecmis); })));
}
function kalanSatir(r, gecmis) {
  const ozet = [h("b.dersKod", kodYaz(r)), h("span", h("b", r.secmeli && { title: r.ad }, r.secmeli ? secmeliAdi(r.ad, 0).tur : r.ad), h("small", r.suruyor ? (r.secmeli ? `Bu dönem ${r.surenKod} dersini alıyorsun` : r.surenKod ? `Yerine denk sayılan ${r.surenKod} dersini alıyorsun` : "Bu dönem alıyorsun") : r.kaldi ? r.neden : r.secmeli ? "Bu gruptan bir ders seçeceksin" : null)), h("small.kredi", r.kredi != null && `${yazSayi(r.kredi, 1)} kredi`)];
  if (!r.secmeli && !r.suruyor && r.kodlar.length) return h(`button.kalanDers.ekleSatir${r.kaldi ? ".kaldi" : ""}`, eklenir(r), ozet, ekleYazi());
  if (!r.secmeli) return h(`div.kalanDers${r.kaldi ? ".kaldi" : r.suruyor ? ".suruyor" : ""}`, ozet);
  const ic = h("div", iskelet()), anahtar = `${r.grup}#${r.donem}#${r.sira}`;
  const e = h("details.kalanGrup", { open: acik.has(anahtar), ontoggle: () => { acik[e.open ? "add" : "delete"](anahtar); if (e.open) grupIci(ic, r, gecmis); } }, h(`summary.kalanDers${r.suruyor ? ".suruyor" : ""}`, ozet, ikon("asagi")), ic);
  return e;
}
function mezuniyetCiz({ programlar, dersler }, yaz) {
  setTimeout(planlariYaz);
  const p = programlar[secili] ?? programlar[0], gecmis = dersler && gecmisKur(dersler);
  const kalan = kalanlar(p.satirlar, gecmis), tamam = p.satirlar.filter((r) => r.tamam), suren = kalan.filter((r) => r.suruyor).length, kazanc = donemKazanci(kalan);
  const donemler = [...Map.groupBy([...kalan].sort((a, b) => a.donem - b.donem || a.sira - b.sira), (r) => r.donem)];
  return h("div",
    programlar.length > 1 && h("div.planSec", { role: "group", "aria-label": "Program" }, programlar.map((x, i) => h("button", { type: "button", "aria-pressed": String(x === p), onclick: () => { secili = i; yaz(); } }, x.ad || `Program ${i + 1}`))),
    h("p.mezunOzet", h("strong", kalan.length > suren ? `${kalan.length - suren} ders kaldı` : suren ? "Son derslerini alıyorsun" : "Bütün derslerin tamam"), suren > 0 && h("span", `Bu dönem aldığın ${suren} ders hariç`)),
    h("div.olcutler", p.olcut.map((o) => {
      // Ortalamanın yolu 4'e kadardır; gereken değer kartta sınır çizgisi olur.
      const ek = kazanc[o.ad] ?? 0, tavan = o.ad === "Ortalama" ? Math.max(4, o.gerek) : o.gerek, oran = (n) => Math.max(0, Math.min(1, n / tavan));
      return h(`div.olcut${o.var >= o.gerek ? ".tamam" : ""}`, kova(oran(o.var), oran(o.var + ek)), h("small", o.ad), h("b", `${yazSayi(o.var)} / ${yazSayi(tavan)}`),
        tavan > o.gerek && h("small.sinirCizgi", { stil: { "--y": oran(o.gerek) }, title: "Mezuniyet için gereken en düşük ortalama" }, `Sınır ${yazSayi(o.gerek)}`),
        ek > 0 && h("small.olcutSonra", "Geçersen ", h("strong", yazSayi(o.var + ek))));
    })),
    suren > 0 && h("p.taslakNot", "“Geçersen”, bu dönem aldığın derslerin hepsini geçtiğin durumu gösterir; tahminidir. Ortalama notlarına bağlı olduğu için hesaplanmaz."),
    h("div.dugmeler", h("a.ana", { href: "#takvim/taslak" }, ikon("takvim"), "Önümüzdeki dönemi planla"), h("a.ikincil", { href: `${OBS}/ogrenci/MezuniyetIslemleri/MezuniyetimeNeKaldi`, target: "_blank", rel: "noreferrer" }, "Kepler'de aç", ikon("dis"))),
    donemler.map(([d, l]) => h("section.kalanDonem", h("h2.araBaslik", d ? `${d}. yarıyıl` : "Diğer"), l.map((r) => kalanSatir(r, gecmis)))),
    tamam.length > 0 && h("details.tamamlar", { open: acik.has("tamam"), ontoggle: (e) => acik[e.target.open ? "add" : "delete"]("tamam") }, h("summary", h("b", `Tamamladıkların (${tamam.length})`), ikon("asagi")),
      h("ul.grupDers", tamam.map((r) => h("li", h("b", kodYaz(r)), h("span", r.grup != null ? secmeliAdi(r.ad, 0).tur : r.ad), h("small", r.harf || "Sayıldı"))))),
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
// Kepler yalnız kaydı açılmış stajları listeler. Mezuniyet hesabındaki toplamdan eksik kalan gün, henüz başlanmamış zorunlu stajdır.
function eksikStaj(gunler, zorunlu) {
  const gun = (zorunlu?.gerek ?? 0) - gunler.reduce((t, x) => t + x.gerek, 0);
  if (gun <= 0) return [];
  // Kepler eksik stajın adını vermez; Endüstri Mühendisliği'nde iki zorunlu staj vardır: üretim ve yönetim.
  const var_ = gunler.map((x) => x.tur.toLocaleLowerCase("tr")), cift = /endüstri müh|industrial eng/i.test(zorunlu.program) && gunler.length === 1;
  const tur = cift && /üretim/.test(var_[0]) ? "Yönetim Stajı" : cift && /yönetim/.test(var_[0]) ? "Üretim Stajı" : gunler.length ? "Kalan zorunlu staj" : "Zorunlu staj";
  return [{ tur, gun: 0, gerek: gun, yok: true }];
}
function stajCiz({ kepler, portal, portalHata, zorunlu }) {
  const gunler = [...Map.groupBy(kepler ?? [], (s) => s.tur || "Staj")].map(([tur, l]) => ({ tur, gun: l.reduce((t, s) => t + (Number(s.gun) || 0), 0), gerek: Math.max(0, ...l.map((s) => Number(s.gerek) || 0)) })).filter((x) => x.gerek > 0);
  if (kepler) gunler.push(...eksikStaj(gunler, zorunlu));
  const kayitli = (kepler ?? []).map((s) => h("div.kalanDers.staj", h("span", h("b", s.yer || "Yeri yazmıyor"), h("small", [tarih(s.bas), tarih(s.bit)].filter(Boolean).join(" – "))), h(`small.rozet${Number(s.gun) > 0 ? ".iyi" : ""}`, Number(s.gun) > 0 ? `${s.gun} gün sayıldı` : "Henüz sayılmadı")));
  return h("div",
    gunler.length > 0 && h("div.olcutler", gunler.map((x) => h(`div.olcut${x.gun >= x.gerek ? ".tamam" : ""}`, kova(Math.min(1, x.gun / x.gerek), 0), h("small", x.tur), h("b", `${x.gun} / ${x.gerek} gün`), x.yok && h("small", "Kepler'de henüz kaydı yok")))),
    portal?.length ? portal.map(stajKarti) : kayitli.length ? kayitli : !portalHata && h("div.bosDurum", ikon("canta"), h("h3", "Staj kaydın yok"), h("p", "Portal'dan başvurunca durumu ve belgeleri burada görünür.")),
    portalHata && h("p.taslakNot", portalHata === "kapali" ? ["Başvuru durumu ve belgeler için ", dis(PORTAL_ANA, "Portal'a giriş yap"), ", sonra Yenile'ye bas."] : `Portal'daki staj bilgisi okunamadı: ${portalHata}`),
    kepler == null && h("p.taslakNot", "Kepler'e giriş yapmadığın için sayılan ve gereken günler gösterilemiyor."),
    h("p.taslakNot", "Belge yüklemek ve yeni staj başlatmak için Portal'ı kullan."), h("div.dugmeler", h("a.ikincil", { href: PORTAL_STAJ, target: "_blank", rel: "noreferrer" }, "Portal'da staj işlemleri", ikon("dis"))));
}
async function stajTopla() {
  const [k, p, m] = await Promise.allSettled([stajAl(), portalStajAl(), mezuniyetAl()]);
  // Çift anadalda stajın hangi programa ait olduğu listede yazmadığından eksik hesabı yalnız tek programda yapılır.
  const programlar = m.value ?? (await chrome.storage.local.get("mezuniyet")).mezuniyet?.programlar ?? [], gereken = programlar.length === 1 && programlar[0].olcut.find((o) => o.ad === "Staj günü");
  if (k.status === "rejected" && p.status === "rejected") throw k.reason;
  return { zorunlu: gereken ? { gerek: gereken.gerek, program: `${programlar[0].ad} ${programlar[0].plan}` } : null, kepler: k.value ?? null, portal: p.value ?? null, portalHata: p.status === "rejected" ? (p.reason instanceof OturumKapali ? "kapali" : p.reason.message) : "" };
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

// ---- Aldığın dersler ----
let notaGore = false;
function alinanSatir(d, donemAdi) {
  const kredi = h("small"), kaldi = d.harf && !gectiMi(d.harf) && harfSirasi(d.harf) >= 0 || d.harf === "BZ";
  if (d.kredi != null) kredi.textContent = `${yazSayi(d.kredi)} kredi`; else krediAl(d.kod).then((b) => b && (kredi.textContent = `${yazSayi(b.kredi)} kredi`));
  const not = d.sonra ? `Sonra tekrar aldın${d.sonra.harf ? `: ${d.sonra.harf}` : ""}` : d.once ? `${d.kacinci}. alışın, önceki notun ${d.once.harf || "yok"}` : "";
  return h(`div.kalanDers.alinan${d.sonra ? ".eski" : ""}`, h("b.dersKod", d.kod), h("span", h("b", d.ad), h("small", [donemAdi, not].filter(Boolean).join(", "))), kredi,
    h(`strong.harf${kaldi ? ".kotu" : d.harf ? "" : ".yok"}`, d.harf || (d.suruyor ? "Sürüyor" : "Not yok")));
}
function alinanCiz({ donemler, krediler, ortalamalar }, yaz) {
  // Aynı dersin bütün alışları eskiden yeniye bağlanır.
  const gorulen = new Map();
  const dolu = donemler.map((x, i) => ({ ...x, dersler: x.dersler.map((d) => ({ ...d, donem: x.ad, sira: i, suruyor: i === 0 && !d.harf, kredi: krediler[dersKoku(d.kod)] })) }));
  for (const x of [...dolu].reverse()) for (const d of x.dersler) {
    const l = gorulen.get(dersKoku(d.kod)) ?? [];
    if (l.length) { d.once = l.at(-1); d.once.sonra = d; }
    l.push(d); d.kacinci = l.length; gorulen.set(dersKoku(d.kod), l);
  }
  const hepsi = dolu.flatMap((x) => x.dersler), farkli = [...gorulen.values()], gecilen = farkli.filter((l) => l.some((d) => gectiMi(d.harf))).length, tekrar = farkli.filter((l) => l.length > 1).length;
  const bolum = (ad, alt, l, donemli) => h("section.kalanDonem", h("h2.araBaslik", ad, alt && h("small", alt)), l.map((d) => alinanSatir(d, donemli && d.donem)));
  const notlu = [...Map.groupBy(hepsi.filter((d) => d.harf), (d) => d.harf)].sort(([a], [b]) => harfSirasi(b) - harfSirasi(a) || a.localeCompare(b, "tr"));
  return h("div",
    h("p.mezunOzet", h("strong", `${gecilen} ders geçtin`), h("span", [`${farkli.length} farklı ders aldın`, tekrar > 0 && `${tekrar} tanesini tekrar aldın`].filter(Boolean).join(", "))),
    h("div.planSec", { role: "group", "aria-label": "Sıralama" }, [[false, "Dönem dönem"], [true, "Nota göre"]].map(([d, ad]) => h("button", { type: "button", "aria-pressed": String(notaGore === d), onclick: () => { notaGore = d; yaz(); } }, ad))),
    notaGore ? notlu.map(([harf, l]) => bolum(harf, `${l.length} ders`, l, true)) : dolu.map((x) => bolum(x.ad, ortalamalar[donemNo(x.ad)] ? `Ortalama ${not2(ortalamalar[donemNo(x.ad)])}` : "", x.dersler)),
    h("div.dugmeler", h("button.ikincil", { type: "button", onclick: (e) => transkriptAc(e.currentTarget) }, ikon("dosya"), "Transkript"), h("a.ikincil", { href: "#notlar" }, ikon("not"), "Sınav notların")));
}
const alinan = ekran("alinanDersler", async () => {
  const [donemler, durumlar, depo] = await Promise.all([alinanlarAl(), akademikDurumAl().catch(() => []), chrome.storage.local.get("mezuniyet")]);
  const krediler = {}, ortalamalar = {};
  for (const r of (depo.mezuniyet?.programlar ?? []).flatMap((p) => p.satirlar)) if (r.kredi != null && r.grup == null) for (const k of r.kodlar) krediler[dersKoku(k)] ??= r.kredi;
  for (const d of durumlar[0]?.donemler ?? []) if (d.ort && donemNo(d.ad)) ortalamalar[donemNo(d.ad)] = d.ort;
  return { donemler: donemler.filter((d) => d.dersler.length), krediler, ortalamalar };
}, alinanCiz);

export const alinanGorunumu = () => alinan.goster();
export const durumGorunumu = () => durum.goster();
export const mezuniyetGorunumu = () => { setTimeout(planlariYaz); return mezuniyet.goster(); };
export const stajGorunumu = () => staj.goster();
export const ogrenciYenile = (sekme) => ({ staj, durum, alinan }[sekme] ?? mezuniyet).yenile();

// ---- Pencereler ----
async function doldur(kutu, is) {
  kutu.replaceChildren(iskelet());
  try { kutu.replaceChildren(...await is()); } catch (hata) { kutu.replaceChildren(uyari(hata, () => doldur(kutu, is))); }
}
export function danismanAc(kaynak) {
  const ic = h("div");
  pencere(kaynak, "kisi", "Danışman", ic);
  doldur(ic, async () => { const l = await danismanAl(); return l.length ? [h("ul.portalListe", l.map((d) => { const mail = h("div.hocaMail"); mailBul(d.ad, mail); return h("li", h("b", d.ad), h("p", [d.tur, d.birim].filter(Boolean).join(", ")), mail); }))] : [h("p.bosluk", "Kepler'de danışman bilgin yok.")]; });
}

// Rehberde arama Mail bölümündeki alıcı aramasıyla aynıdır. Adın bütün sözcükleri tutmayan kişi gösterilmez.
const sade = (s) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i");
async function rehberdeBul(ad) {
  const sozcukler = sade(ad).split(" ").filter(Boolean), uyan = (l) => l.filter((k) => /@(\w+\.)?itu\.edu\.tr$/i.test(k.adres) && sozcukler.every((s) => sade(k.ad).split(/\s+/).includes(s)));
  let l = uyan(await rehberAra(ad));
  if (!l.length) l = uyan(await rehberAra(ad.split(" ").at(-1)));
  return l.filter((k, i) => l.findIndex((x) => x.adres.toLowerCase() === k.adres.toLowerCase()) === i);
}
// Rehberde bulunan kişiye hazır taslak açar; hiçbir şey kendiliğinden gönderilmez.
async function taslakAc(k, konu = "") {
  const benim = await chrome.storage.local.get(["ad", "tamAd"]);
  document.getElementById("ayrinti").close();
  yazmaAc({ alici: { adres: k.adres, kime: `"${k.ad.replace(/["\\]/g, "")}" <${k.adres}>`, ad: benim.tamAd || benim.ad || "", konu } });
}
async function mailBul(ad, kutu) {
  kutu.replaceChildren(h("small", "Mail adresi aranıyor…"));
  try {
    const l = await rehberdeBul(ad);
    kutu.replaceChildren(...(l.length ? l.map((k) => h("button.ikincil", { type: "button", "aria-label": `${k.adres} adresine mail yaz`, onclick: () => taslakAc(k) }, ikon("yaz"), k.adres)) : [h("small", "Rehberde mail adresi bulunamadı.")]));
  } catch (hata) {
    kutu.replaceChildren(h("small", ...(hata instanceof OturumKapali ? ["Mail adresi için ", dis(GELEN_KUTUSU, "webmail'e giriş yap"), "."] : [`Mail adresi aranamadı: ${hata.message}`])));
  }
}

// Ders sayfasındaki ve sınav penceresindeki hoca adları: tıklayınca taslak açılır. Birden çok ad virgülle ayrılır.
async function hocayaYaz(ad, konu, dugme) {
  dugme.disabled = true;
  try {
    const l = await rehberdeBul(ad);
    if (l.length === 1) await taslakAc(l[0], konu);
    else if (l.length) pencere(dugme, "posta", ad, h("p.bosluk", "Rehberde bu adla birden çok adres var."), h("div.hocaMail", l.map((k) => h("button.ikincil", { type: "button", onclick: () => taslakAc(k, konu) }, ikon("yaz"), k.adres))));
    else tost(`${ad} için rehberde mail adresi bulunamadı.`, "hata");
  } catch (hata) {
    tost(hata instanceof OturumKapali ? "Mail adresi için önce webmail'e giriş yap." : `Mail adresi aranamadı: ${hata.message}`, "hata");
  }
  dugme.disabled = false;
}
export const hocaBaglari = (adlar, konu) => String(adlar ?? "").split(/\s*,\s*/).filter(Boolean).flatMap((ad, i) => [...(i ? [", "] : []), h("button.hocaBag", { type: "button", title: `${ad} adlı hocaya mail yaz`, onclick: (e) => hocayaYaz(ad, konu, e.currentTarget) }, ad)]);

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
      return [h("iframe.belge", { src: `${adres}#navpanes=0&view=FitH`, title: baslik }) /* küçük resim paneli kapalı, sayfa pencere genişliğinde */, h("div.dugmeler", h("a.ana", { href: adres, download: b[2] }, "İndir"), h("a.ikincil", { href: adres, target: "_blank" }, "Yeni sekmede aç", ikon("dis"))), h("p.taslakNot", not)];
    });
  }
  pencere(kaynak, "dosya", baslik, belgeler.length > 1 && h("div.planSec", { role: "group", "aria-label": "Dil" }, dugmeler), ic);
  sec(belgeler[0]);
  ic.closest("dialog")?.addEventListener("close", () => { no++; birak(); }, { once: true });
}
export const transkriptAc = (kaynak) => belgeAc(kaynak, "Transkript", [["TranskriptOnizleme", "Türkçe", "transkript.pdf"], ["TranskriptIngilizceOnizleme", "İngilizce", "transcript.pdf"]], "Bu bir önizlemedir. Resmî belgeyi Öğrenci İşleri ya da e-Devlet verir.");
export const mikroKrediAc = (kaynak) => belgeAc(kaynak, "Mikrokredi", [["MikroKrediOnizleme", "", "mikrokredi.pdf"]], "Bu, Kepler'in önizlemesidir.");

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
