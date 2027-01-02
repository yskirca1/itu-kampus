import { dilTusuKur } from "./diltusu.js";
import { cv, YEREL, yuzdeYaz, cvKayit, EN, dilde, dilDegisince } from "./dil.js";
import { h, ikon, dis, bicim, saat, gunBasi, gunEkle, gunFarki, haftaGunu, yakinlik, baglantili, tost } from "./arac.js";
import { modelKur, olaylar, finalOlayi, saatsizVizeler } from "./veri.js";
import { dersProgrami, finalTakvimi, seritle, sinirlar } from "./takvim.js";
import { postaGorunumu, postaYenile, yazmaAc } from "./posta.js";
import { yardimGorunumu, biletleriYenile } from "./destek.js";
import { ISLEMLER } from "./islemler.js";
import { karneGorunumu, karneYenile, notAyrintilari } from "./karne.js";
import { kampusGorunumu, kampusModeli, hizliSimgeler, PENCERELER, pencere, KAHVE, bildirimDene } from "./kampus.js";
import { kutuBirlestir, notlariTopla, notBasligi, portalKopyasiz, bildirimAnahtari, silinmisleriAt } from "./bildirim.js";
import { yoklamaIcerigi } from "./yoklama.js";
import { vizeAc, vizeSil, sinavUyarilari, hatirlatSecimi, sinavAdi, sinavSaati } from "./vizeekran.js";
import { sinavListesi, gectiMi, programHaftasi } from "./vize.js";
import { odevUyarisiCiz, odevlerGorunumu, odevAdresi } from "./odevler.js";
import { panolarGorunumu, dersPanosu, mesajAdresi } from "./mesaj.js";
import { taslakGorunumu, taslakYenile } from "./taslak.js";
import { SAFARI, KEPLER_GIRIS, sekmeAc } from "./ortam.js";
import { taraIste, safariDongusu, girisIzle } from "./tetik.js";
import { cekYenileKur } from "./cekyenile.js";
import { ikiHafta } from "./ikihafta.js";
import { yeniKutusu } from "./yenikutu.js";
import { bildirimlerSayfasi } from "./bildirimler.js";
import { dagilimKutusu } from "./dagilim.js";
import { guncellemeDenetle } from "./guncelle.js";
import { geriBildirimAcik, geriBildirimAc } from "./geribildirim.js";
import { YILDIZ, yildizDenetle, yildizBasildi } from "./yildiz.js";
import { duyuruMetni } from "./oku.js";
import { listele } from "./mail.js";
import { akademikGorunumu, akademikYenile } from "./akademik.js";
import { yanMenuKur } from "./yanmenu.js";
import { siteIzniDenetle } from "./izin.js";
import { menuDuzenKur, menuIcerigi, menuSifirla } from "./menuduzen.js";
import { cekmeceKur, donemSekmesi, altSekmeler, altEkran, ALT } from "./cekmece.js";
import { yerCumleleri, finalIle, sinavBasligi, baskaSinav } from "./sinavyeri.js";
import { NINOVA } from "./ninova.js";
import { OBS_NOTLAR, OBS_GIRIS } from "./obs.js";
import { mezuniyetGorunumu, durumGorunumu, stajGorunumu, alinanGorunumu, ogrenciYenile, hocaBaglari } from "./ogrenci.js";
import { PORTAL_ANA } from "./portal.js";
import { GELEN_KUTUSU } from "./mail.js";
import { sayacAyari } from "./sayac.js";
import { tumundenCik } from "./cikis.js";
import { krediYazi, krediToplami } from "./kredi.js";
import { acilisAc, acilisBitir, acilisIlerle, acilisVar } from "./acilis.js";

// Sekmeyi yenilemek yalnız ekranı tazeler, arka plan eski sürümde kalır. Dosyalar daha yeniyse eklenti kendini yeniden başlatır.
const diskteki = SAFARI ? null : await fetch("manifest.json", { cache: "no-store" }).then((r) => r.json()).catch(() => null);
if (diskteki && diskteki.version !== chrome.runtime.getManifest().version) {
  const { yenidenAc = 0 } = await chrome.storage.local.get("yenidenAc");
  if (Date.now() - yenidenAc > 60000) {
    await chrome.storage.local.set({ yenidenAc: Date.now() });
    chrome.runtime.reload();
  }
}

safariDongusu();
// panel.html'deki sabit yazılar
const sabitler = [...document.querySelectorAll("[title], [aria-label]")].flatMap((e) => ["title", "aria-label"].filter((a) => e.hasAttribute(a)).map((a) => [e, a, e.getAttribute(a)]));
dilde(() => { document.documentElement.lang = EN ? "en" : "tr"; for (const [e, a, yazi] of sabitler) e.setAttribute(a, cv(yazi)); });
dilTusuKur(document.getElementById("dil"), () => yukle());
const $ = (id) => document.getElementById(id);
let MENU;
dilde(() => { MENU = [["bugun", cv("Bugün")], ["bildirimler", cv("Bildirimler"), "zil"], ["takvim", cv("Takvim")], ["dersler", cv("Dersler"), "ders"], ["odevler", cv("Ödevler"), "odev"], ["notlar", cv("Notlar"), "not"], ["mezuniyet", cv("Mezuniyet"), "mezun"], ["posta", "Mail"], ["kampus", cv("Kampüs")], ["yardim", cv("Yardım")]]; });
// Safari'de Kepler ancak açık bir Kepler sekmesinden okunur.
let KEPLER_SEKME;
dilde(() => { KEPLER_SEKME = { yok: cv("Kepler'i aç"), sessiz: cv("Kepler sekmesini yenile") }; });
const GIRIS = [
  ["Ninova", "oturumNinova", `${NINOVA}/Login.aspx?ReturnUrl=%2fKampus1`], ["Kepler", "oturumKepler", OBS_GIRIS],
  ["Portal", "oturumPortal", PORTAL_ANA], ["Mail", "oturumMail", GELEN_KUTUSU],
];
let TUR;
dilde(() => { TUR = { program: [cv("Ders programı"), "takvim"], gelistirici: ["İTÜ Kampüs", "zil"], duyuru: [cv("Duyuru"), "duyuru"], dosya: [cv("Dosya"), "dosya"], not: [cv("Not"), "not"], harf: [cv("Harf notu"), "not"], final: [cv("Final"), "takvim"], sinav: [cv("Sınav hatırlatması"), "mezun"], portal: ["Portal", "zil"], yoklama: [cv("Yoklama"), "tik"], odev: [cv("Ödev"), "odev"], mesaj: [cv("Mesaj panosu"), "mesaj"] }; });
const dersAdresi = (d, bolum = "") => `#ders/${encodeURIComponent(d.url)}${bolum && `/${bolum}`}`;

let model, sonGorulme = 0;
const acikDuyurular = new Set(), metinler = new Map();

const kart = (simge, baslik, sag, ...ic) => h("section.kart", h("header", h("h2", ikon(simge), baslik), sag), ...ic);
const bosluk = (metin) => h("p.bosluk", metin);

// ---- Ders / final ayrıntısı ----
// Final penceresinde: dersin duyuruları, mesaj panosu ve konusunda ders kodu geçen mailler taranır.
function sinavYeriKutusu(ders, pencereKutusu) {
  const kutu = h("section.sinavYeri", { "aria-live": "polite" }, h("h3", cv("Hocanın yazdıkları")), h("small", cv("Duyurularda sınav yeri aranıyor…")));
  (async () => {
    const adaylar = [...ders.duyurular.slice(0, 12), ...ders.mesajlar.slice(0, 12)], bulunan = [], baslikta = [];
    let okunamadi = false;
    for (const o of adaylar) {
      let metin = metinler.get(o.id) ?? o.govde ?? "";
      // Liste sayfası metni yarıda keser; sınavdan söz edenlerin tamamı okunur.
      if (o.tur === "duyuru" && o.url && (finalIle(`${o.baslik} ${metin}`) || sinavBasligi(o.baslik))) {
        try { metin = await duyuruMetni(o.url); metinler.set(o.id, metin); } catch { okunamadi = true; }
      }
      const cumle = yerCumleleri(o.baslik, metin);
      if (cumle.length) bulunan.push({ o, cumle }); else if (finalIle(o.baslik) && !baskaSinav(o.baslik)) baslikta.push(o);
    }
    let mailler = [];
    try { mailler = (await listele({ ara: ders.kod })).mailler.filter((m) => sinavBasligi(m.konu)).slice(0, 3); } catch { /* webmail kapalıysa yalnız Ninova taranır */ }
    if (!kutu.isConnected) return;
    const adres = (o) => dersAdresi(ders, o.tur === "mesaj" ? "mesajlar" : "duyurular");
    const git = (o) => h("a", { href: adres(o), onclick: () => { acikDuyurular.add(o.id); pencereKutusu.close(); } }, o.baslik);
    kutu.replaceChildren(h("h3", cv("Hocanın yazdıkları")),
      ...bulunan.slice(0, 3).map(({ o, cumle }) => h("blockquote", cumle.map((c) => h("p", c)), h("small", git(o), o.ayrinti ? `, ${cvKayit(o.ayrinti)}` : ""))),
      ...baslikta.slice(0, 3).map((o) => h("p", git(o))),
      ...mailler.map((m) => h("p", h("a", { href: `#posta/${m.uid}`, onclick: () => pencereKutusu.close() }, cv`Mail: ${m.konu}`))),
      ...(bulunan.length || baslikta.length || mailler.length ? [] : [h("small", cv("Duyuru, mesaj ve mail konularında bu finalin yeri geçmiyor."))]),
      ...(okunamadi ? [h("small", cv("Bazı duyurular okunamadı; Ninova oturumun kapanmış olabilir."))] : []));
  })();
  return kutu;
}

function ayrintiAc(o) {
  const { ders } = o, kutu = $("ayrinti");
  const sinav = o.tur !== "ders" && sinavListesi(model).find((s) => s.tur === o.tur && s.ders.url === ders.url && +s.gun === +o.gun && (!o.kayit || s.kayit.id === o.kayit.id));
  const satir = (simge, ad, deger) => deger && h("div", ikon(simge), h("dt", ad), h("dd", deger));
  const gunMetni = o.gun instanceof Date ? bicim(o.gun, { weekday: "long", day: "numeric", month: "long" })
    : [cv("Pazartesi"), cv("Salı"), cv("Çarşamba"), cv("Perşembe"), cv("Cuma"), cv("Cumartesi"), cv("Pazar")][o.gun];
  kutu.replaceChildren(h("div.ayrintiIc", { stil: { "--ton": ders.ton } },
    h("header", h("div", h("span", o.tur === "final" ? cv`${ders.kod} final sınavı` : o.tur === "vize" ? cv`${ders.kod} vizesi` : ders.kod), h("h2", ders.ad)),
      h("button.simge", { type: "button", "aria-label": cv("Kapat"), onclick: () => kutu.close() }, ikon("kapat"))),
    h("dl", satir("saat", cv("Zaman"), o.tur === "vize" ? `${gunMetni}, ${sinavSaati(o)}` : `${gunMetni}, ${saat(o.bas)} – ${saat(o.bit)}`),
      satir("yer", cv("Yer"), [cvKayit(o.yer), o.kampus].filter(Boolean).join(", ") || cv("Belirtilmemiş")),
      satir("kisi", cv("Öğretim üyesi"), ders.hoca ? hocaBaglari(ders.hoca, ders.kod) : cv("Ninova'da belirtilmemiş")), satir("kisi", cv("Asistan"), ders.asistan && hocaBaglari(ders.asistan, ders.kod)),
      satir("ders", "CRN", ders.crn),
      o.tur === "ders" && ders.final && satir("takvim", cv("Final"), `${bicim(ders.final.bas, { day: "numeric", month: "long", weekday: "long" })} ${saat(finalOlayi(ders).bas)}`)),
    o.tur === "final" && sinavYeriKutusu(ders, kutu),
    sinav && hatirlatSecimi(model.v, sinav),
    h("div.dugmeler", o.kayit && [h("button.ana", { type: "button", onclick: () => vizeAc(null, model, o.kayit) }, cv("Düzenle")), h("button.ikincil", { type: "button", onclick: async () => { if (await vizeSil(o.kayit)) kutu.close(); } }, cv("Sil"))],
      h(`a.${o.kayit ? "ikincil" : "ana"}`, { href: dersAdresi(ders), onclick: () => kutu.close() }, cv("Ders sayfasına git")),
      ders.url.startsWith("http") && h("a.ikincil", { href: ders.url, target: "_blank" }, cv("Ninova'da aç"), ikon("dis")))));
  if (!kutu.open) kutu.showModal();
}

// ---- Bugün ----
function bugunGorunumu() {
  const simdi = new Date(), bugun = gunBasi(simdi), dkSimdi = simdi.getHours() * 60 + simdi.getMinutes();
  const sonFinal = model.finaller.at(-1);
  const uzunluk = Math.max(14, Math.min(28, sonFinal ? gunFarki(bugun, sonFinal.final.bas) + 1 : 14));
  const liste = olaylar(model, bugun, uzunluk);
  const siradaki = liste.find((o) => +o.gun > +bugun || o.bit > dkSimdi);
  const suruyor = siradaki && +siradaki.gun === +bugun && siradaki.bas <= dkSimdi;
  const gunAdi = (o) => [cv("bugün"), cv("yarın")][gunFarki(bugun, o.gun)] ?? bicim(o.gun, { weekday: "long", ...(gunFarki(bugun, o.gun) > 6 && { day: "numeric", month: "long" }) });
  const ilkFinal = model.finaller.find((d) => d.final.bit > simdi);
  const kalan = ilkFinal && gunFarki(bugun, ilkFinal.final.bas);
  const vize = model.vizeler.find((v) => !gectiMi(v)), vizeKalan = vize && gunFarki(bugun, vize.gun), vizeOnce = vize && vizeKalan <= 21 && !(kalan < vizeKalan);
  const { ilk: pazartesi, gunSayisi } = programHaftasi(model, simdi);
  const gunler = Array.from({ length: gunSayisi }, (_, i) => gunEkle(pazartesi, i));
  const hafta = olaylar(model, pazartesi, gunSayisi);
  const { ilk, son } = sinirlar(hafta), saatsiz = saatsizVizeler(model, pazartesi, gunSayisi), enCok = Math.max(0, ...gunler.map((g) => saatsiz.filter((v) => +v.gun === +g).length));

  const ufuk = h("section.ufuk",
    h("div.ufukUst",
      siradaki ? h("button.siradaki", { type: "button", onclick: () => ayrintiAc(siradaki) },
        h("span", suruyor ? cv`Şu an, ${saat(siradaki.bit)} bitiyor` : cv`Sıradaki ${siradaki.tur === "final" ? cv("final") : siradaki.tur === "vize" ? cv("vize") : cv("ders")} ${gunAdi(siradaki)} ${saat(siradaki.bas)}`),
        h("strong", siradaki.ders.ad), siradaki.yer && h("span", cvKayit(siradaki.yer)))
        : h("div.siradaki", h("strong", model.donemBitti && gunSayisi > 0 ? sinavAdi(sinavListesi(model).find((x) => !gectiMi(x))) : model.donemBitti ? cv("Dönem bitti, sınavın kalmadı") : model.hazir ? cv("Önünde ders ya da final yok") : model.v.oturumKepler === false ? cv`Ders programın için ${!SAFARI && model.v.oturumNinova === false && model.v.oturumPortal === false ? cv("İTÜ'ye giriş yap") : KEPLER_GIRIS}` : cv("Ders programın okunuyor"))),
      h("div.ufukSag", vizeOnce ? h("button.geriSayim", { type: "button", onclick: () => ayrintiAc(vize) }, h("strong", vizeKalan > 0 ? String(vizeKalan) : cv("Bugün")), h("span", vizeKalan > 0 ? cv`gün sonra ${vize.ders.kod} vizesi` : cv`${vize.ders.kod} vizesi`))
        : ilkFinal && h("a.geriSayim", { href: "#takvim/finaller" }, h("strong", kalan > 0 ? String(kalan) : cv("Bugün")), h("span", kalan > 0 ? cv("gün sonra ilk final") : cv("final var"))),
        model.hazir && h("button.vizeArti", { type: "button", title: cv("Vize ekle"), "aria-label": cv("Vize ekle"), onclick: (e) => vizeAc(e.currentTarget, model) }, ikon("arti")))),
    gunSayisi > 0 && (model.hazir || model.finaller.length > 0) && h(`div.gunSeridi${pazartesi > bugun ? ".solIsik" : ""}`, { role: "group", "aria-label": model.donemBitti ? cv("Sınav haftası") : cv("Haftalık program"), stil: { "--saatler": (son - ilk) / 60, "--tum": enCok, "--gun": gunSayisi } },
      h("div.seritSaat", { "aria-hidden": "true" }, Array.from({ length: (son - ilk) / 60 + 1 }, (_, i) => h("span", { stil: { "--y": i } }, saat(ilk + i * 60)))),
      gunler.map((g) => {
        const bugunMu = +g === +bugun, o = seritle(hafta.filter((x) => +x.gun === +g));
        return h(`div.gunKutu${bugunMu ? ".bugun" : g < bugun ? ".gecti" : ""}${o.length ? "" : ".bos"}`,
          h("header", h("b", String(g.getDate())), h("span", bugunMu ? cv("Bugün") : bicim(g, { weekday: "short" }))),
          enCok > 0 && h("div.gunTum", saatsiz.filter((v) => +v.gun === +g).map((v) => h("button", { type: "button", title: `${v.ders.ad}, ${cv("saati belli değil")}`, stil: { "--ton": v.ders.ton }, onclick: () => ayrintiAc(v) }, cv`${v.ders.kod} vize`))),
          h("div.gunSaat", bugunMu && dkSimdi >= ilk && dkSimdi <= son && h("i.simdi", { stil: { "--y": (dkSimdi - ilk) / 60 } }),
            o.map((x) => h(`button.${x.tur}`, { type: "button", title: `${x.ders.ad}, ${saat(x.bas)}${x.tur === "vize" ? "" : ` – ${saat(x.bit)}`}`, onclick: () => ayrintiAc(x),
              stil: { "--ton": x.ders.ton, "--y": (x.bas - ilk) / 60, "--boy": (x.bit - x.bas) / 60, "--serit": x.serit, "--seritler": x.seritSayisi } },
            h("b", x.tur === "final" ? cv`${x.ders.kod} final` : x.tur === "vize" ? cv`${x.ders.kod} vize` : x.ders.kod),
            // Ad, bir buçuk saatten uzun kutulara sığar; üç saat ve üstünde üç satıra kadar yazılır.
            x.bit - x.bas >= 90 && h(`small.dersAdi${x.bit - x.bas >= 150 ? ".uzun" : ""}`, x.ders.ad), h("span", h("i", saat(x.bas)), x.tur !== "vize" && [" – ", h("i", saat(x.bit))])))));
      })));

  const { mail } = model.v;
  // Eski kayıt gösterilmez: oturum kapanmış olabilir.
  const { uzaktan } = model.v, canli = uzaktan && simdi - uzaktan.zaman < 60 * 60000 ? uzaktan.liste : [];
  const canliDers = canli.map((o) => h("section.canliDers", h("i", { "aria-hidden": "true" }), h("div", h("b", cv("Aktif uzaktan ders")), h("span", o.metin.join(", "))),
    h("a.ana", { href: o.url ?? `${NINOVA}/Kampus1`, target: "_blank", rel: "noreferrer" }, o.url ? cv("Aç") : cv("Ninova'da aç"), ikon("dis"))));

  return h("div", canliDers, ufuk, h("div.ikili.anaAlt",
    h("div.yigin", yeniKutu(),
      kart("takvim", cv("Önümüzdeki 2 hafta"), h("a", { href: "#takvim/akademik" }, cv("Takvim")), ikiHafta(model, ayrintiAc))),
    h("div.yigin", hizliSimgeler(),
      kart("posta", "Mail", h("a", { href: "#posta" }, mail?.okunmamis ? cv`${mail.okunmamis} okunmamış` : cv("Tümü")),
        mail?.mailler?.length ? h("ul.miniMail", mail.mailler.slice(0, 4).map((m) => h("li", h(`a${m.okundu ? "" : ".okunmamis"}`, { href: `#posta/${m.uid}` }, h("b", m.gonderen), h("span", m.konu || "(konusuz)")))))
          : bosluk(model.v.oturumMail === false ? cv("Webmail oturumu kapalı.") : cv("Henüz okunmadı."))))));
}

// ---- Bildirimler ----
let bildirimGorulme = 0;
const kalanlar = (l) => silinmisleriAt(l, model.v.bildirimSilinen, model.v.sinavlar);
const kutudakiler = () => portalKopyasiz(kalanlar(kutuBirlestir(model.v.bildirimKutusu, [...(model.v.degisiklikler ?? []), ...(model.v.portal?.bildirimler ?? [])])),
  Object.values(model.v.ogeler ?? {}).map((o) => ({ kod: model.bul.get(o.ders)?.kod, baslik: o.baslik })));
function zilCiz() {
  const yeni = notlariTopla(kutudakiler()).filter((o) => o.zaman > bildirimGorulme).length, d = $("zil");
  d.replaceChildren(ikon("zil"), ...(yeni ? [h("small", { "aria-hidden": "true" }, yeni > 99 ? "99+" : String(yeni))] : []));
  d.setAttribute("aria-label", yeni ? cv`Bildirimler, ${yeni} yeni` : cv("Bildirimler"));
}
// Ana sayfada son 3 gün, Bildirimler sekmesinde hepsi.
const akisOgesi = (d, gorulme) => ({ ...d, dersi: d.dersi ?? model.bul.get(d.ders), t: d.zaman ? new Date(d.zaman) : d.tarih ?? null, yeni: d.zaman > gorulme });
// Eklenti kurulmadan önceki duyuru ve dosyaların da tarihi Ninova'da yazar.
// Silinen bildirimin Ninova'daki eski kaydı da geri gelmez.
const ninovaGecmisi = (olan, silinen = new Set((model.v.bildirimSilinen ?? []).map((k) => k.slice(0, k.lastIndexOf("|"))))) => model.dersler.flatMap((d) => [...d.duyurular, ...d.dosyalar]).filter((o) => o.tarih && !olan.has(o.id) && !silinen.has(o.id)).map((o) => akisOgesi(o, Infinity));
const sirala = (l) => l.sort((a, b) => (b.t ?? 0) - (a.t ?? 0));
const yeniKutu = () => {
  const l = kalanlar(model.v.degisiklikler ?? []);
  return yeniKutusu({ akis: sirala([...notlariTopla(l).map((d) => akisOgesi(d, sonGorulme)), ...ninovaGecmisi(new Set(l.map((d) => d.id)))]), satir: akisSatiri, gorulen: (model.v.yeniGorulen ??= []), sonGorulme, kart });
};
async function bildirimSil(liste) {
  const eklenen = liste.flatMap((o) => o.uyeler ?? [o]).map(bildirimAnahtari), yaz = (l) => chrome.storage.local.set({ bildirimSilinen: (model.v.bildirimSilinen = l.slice(-4000)) });
  await yaz([...(model.v.bildirimSilinen ?? []), ...eklenen]);
  tost(liste.length > 1 ? cv`${liste.length} bildirim silindi.` : cv("Bildirim silindi."));
  $("tost").append(h("button", { type: "button", onclick: () => { const geri = new Set(eklenen); yaz(model.v.bildirimSilinen.filter((k) => !geri.has(k))); $("tost").className = ""; } }, cv("Geri al")));
}
// Görülenler ana sayfadaki "Gördüm" ile aynı listededir: birinde görülen öbüründe de görülmüştür.
const gorulenler = {
  mi: (o) => { const l = new Set(model.v.yeniGorulen ?? []); return (o.uyeler ?? [o]).every((x) => l.has(bildirimAnahtari(x))); },
  yap: (liste, goruldu) => {
    const k = liste.flatMap((o) => o.uyeler ?? [o]).map(bildirimAnahtari), yeni = new Set(k), kalan = (model.v.yeniGorulen ?? []).filter((x) => !yeni.has(x));
    return chrome.storage.local.set({ yeniGorulen: (model.v.yeniGorulen = [...kalan, ...(goruldu ? k : [])].slice(-4000)) });
  },
};
// Bildirime basınca açılan pencere: bilgi burada okunur, istenirse ilgili sayfaya geçilir.
function bildirimAc(o, kaynak, kapaninca) {
  const [ad, simge] = TUR[o.tur] ?? [cv("Yenilik"), "zil"], ders = o.dersi, kutu = $("ayrinti"), { href, target, onclick } = akisHedefi(o);
  const govde = h("div.bildirimGovde");
  if (o.notlar) govde.append(h("div.notDizi", o.notlar.map((n) => h("span", h("strong", n.puan), h("small", n.ad)))));
  else if (o.tur === "duyuru") {
    const kayit = ders?.duyurular.find((x) => x.id === o.id) ?? o, yaz = (m) => govde.replaceChildren(...(m ? baglantili(m) : [cv("Duyurunun metni yok.")]));
    // Listede yalnız duyurunun başı durur; tamamı Ninova'dan okunur.
    if (metinler.has(o.id) || !kayit.url) yaz(metinler.get(o.id) ?? kayit.govde);
    else {
      govde.append(...(kayit.govde ? baglantili(kayit.govde) : [cv("Yükleniyor…")]));
      duyuruMetni(kayit.url).then((m) => { metinler.set(o.id, m); yaz(m); }, () => { if (!kayit.govde) govde.replaceChildren(); govde.append(h("p", cv("Tam metin alınamadı. Ninova oturumun kapanmış olabilir."))); });
    }
  } else if (o.olcu?.puan ?? o.ayrinti) govde.append(...(o.olcu?.puan != null || o.tur === "harf" ? [h("strong.bildirimPuan", o.olcu?.puan ?? o.ayrinti)] : []), ...(o.ayrinti && o.ayrinti !== o.olcu?.puan && o.tur !== "harf" ? [h("p", cvKayit(o.ayrinti))] : []));
  pencere(kaynak, simge, o.notlar ? notBasligi(ders?.kod, o) : o.baslik,
    h("p.bildirimKunye", [o.durum === "güncellendi" ? cv`${ad} güncellendi` : ad, ders && `${ders.kod} ${ders.ad}`, o.t && bicim(o.t, { weekday: "long", day: "numeric", month: "long", ...(o.t.getHours() || o.t.getMinutes() ? { hour: "2-digit", minute: "2-digit" } : {}) })].filter(Boolean).join(" · ")),
    govde.childNodes.length > 0 && govde,
    h("div.dugmeler", href && h("a.ana", { href, target, rel: target && "noreferrer", onclick: () => { onclick?.(); kutu.close(); } }, target ? cv("Sitede aç") : cv("Sayfasına git"), target && ikon("dis")),
      h("button.ikincil", { type: "button", onclick: () => kutu.close() }, cv("Kapat"))));
  kutu.addEventListener("close", kapaninca, { once: true });
}
let bildirimOnceki = 0;
function bildirimlerGorunumu() {
  if (sonYol !== location.hash) bildirimOnceki = bildirimGorulme; // sayfada kaldıkça yeniler koyu kalsın
  bildirimGorulme = Date.now();
  chrome.storage.local.set({ bildirimGorulme });
  const l = kutudakiler();
  return bildirimlerSayfasi({ liste: sirala([...notlariTopla(l).map((d) => akisOgesi(d, bildirimOnceki)), ...ninovaGecmisi(new Set(l.map((d) => d.id)))]), satir: akisSatiri, sil: bildirimSil, ac: bildirimAc, gorulenler, gizle: model.v.bildirimGizle === true });
}

// Bildirimin ilgili sayfası.
const akisHedefi = (o, ders = o.dersi) => o.tur === "program" ? { href: "#takvim/taslak" } : o.tur === "gelistirici" ? (o.baglanti ? { href: o.baglanti, target: "_blank", rel: "noreferrer" } : {}) : ders && o.tur === "duyuru" ? { href: dersAdresi(ders, "duyurular"), onclick: () => acikDuyurular.add(o.id) }
    : ders && o.tur === "not" ? { href: dersAdresi(ders, "notlar") }
      : o.tur === "odev" ? { href: odevAdresi(o) } : o.tur === "mesaj" ? { href: mesajAdresi(o) } : o.tur === "sinav" ? { href: `#takvim/sinav/${encodeURIComponent(o.id.slice(6))}` } : o.tur === "final" ? { href: "#takvim/finaller" } : o.tur === "harf" ? { href: "#notlar" } : o.tur === "portal" ? { href: o.url, target: "_blank", rel: "noreferrer" } : o.tur === "yoklama" ? { href: ders ? dersAdresi(ders, "yoklama") : "#dersler" } : { href: o.url, target: "_blank" };
// ac verilirse satıra basınca sayfaya gidilmez, ac çağrılır; yeni sekmede açma (Ctrl, ⌘) olduğu gibi kalır.
function akisSatiri(o, ac) {
  const [ad, simge] = TUR[o.tur] ?? [cv("Yenilik"), "zil"], ders = o.dersi, hedef = akisHedefi(o);
  if (typeof ac === "function") Object.assign(hedef, { href: hedef.href ?? "#bildirimler", onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); ac(e.currentTarget); } });
  if (o.notlar) return h("li", h(`a.notSatiri${o.yeni ? ".yeni" : ""}`, { ...hedef, stil: { "--ton": ders?.ton ?? 262 } }, h("i.simgeKutu", ikon(simge)),
    h("span.akisMetin", h("b", notBasligi(ders?.kod, o)), h("span.notDizi", o.notlar.map((n) => h("span", h("strong", n.puan), h("small", { title: n.ad }, n.ad))))), o.t && h("time", yakinlik(o.t))));
  const puan = o.tur === "not" ? o.olcu?.puan ?? o.ayrinti : o.tur === "harf" ? o.ayrinti : null;
  return h("li", h(`a${o.yeni ? ".yeni" : ""}`, { ...hedef, stil: { "--ton": ders?.ton ?? 262 } },
    h("i.simgeKutu", ikon(simge)), h("span.akisMetin", h("b", o.baslik), h("small", [ders?.kod, o.durum === "güncellendi" ? cv`${ad} güncellendi` : ad, o.tur === "portal" || o.tur === "program" || o.tur === "gelistirici" || o.tur === "sinav" ? o.ayrinti : null].filter(Boolean).join(", "))),
    puan && h("strong", puan), o.t && h("time", yakinlik(o.t))));
}

// ---- Takvim ----
function takvimGorunumu(sekme) {
  const final = sekme === "finaller", taslak = sekme === "taslak", akademik = sekme === "akademik";
  return h("div",
    altSekmeler("takvim", sekme),
    akademik ? akademikGorunumu() : taslak ? taslakGorunumu() : final || model.donemBitti ? finalTakvimi(model, ayrintiAc, (k) => vizeAc(k, model)) : dersProgrami(model, ayrintiAc, (k) => vizeAc(k, model)));
}

// ---- Notlar ----
function mezuniyetSayfasi(sekme) {
  const ekranlar = { alinan: alinanGorunumu, durum: durumGorunumu, staj: stajGorunumu };
  return h("div", altSekmeler("mezuniyet", sekme), (ekranlar[sekme] ?? mezuniyetGorunumu)());
}

// ---- Dersler ----
let GORUNUMLER;
dilde(() => { GORUNUMLER = [["liste", cv("Liste"), "liste"], ["kucuk", cv("Küçük döşemeler"), "kucukler"], ["buyuk", cv("Büyük döşemeler"), "kampus"]]; });
let dersBicimi = "liste";
const birOndalik = (n) => n.toLocaleString(YEREL, { maximumFractionDigits: 1 });
function notIcerigi(d) {
  if (!d.notlar.length) return [bosluk(cv("Bu derse henüz not girilmedi."))];
  const o = d.ortalama;
  return [o && h("div.yokUst", h("strong", birOndalik(o.deger)), h("p", o.agirlikli ? cv("Ağırlıklı ortalaman") : cv("Notlarının düz ortalaması, ağırlık girilmemiş"), o.disarida > 0 && cv`, ağırlığı yazmayan ${o.disarida} not hariç`)), notAyrintilari(d.notlar)];
}
// Dersin yanındaki iki kutu: ortalaman ve devam oranın. Tıklayınca ayrıntısı açılır.
function dersKutulari(d) {
  const kutu = (ad, simge, deger, ic) => h(`button.ozetKutu${deger ? "" : ".yok"}`, { type: "button", "aria-label": `${d.ad}, ${ad.toLocaleLowerCase("tr")}: ${deger ?? cv("girilmemiş")}`,
    onclick: (e) => pencere(e.currentTarget, simge, d.ad, h("p.pencereAlt", ad), ...[ic()].flat()) }, h("small", ad), h("strong", deger ?? "–"));
  return h("div.ozetKutular", kutu(cv("Not"), "not", d.ortalama && birOndalik(d.ortalama.deger), () => notIcerigi(d)), kutu(cv("Yoklama"), "tik", d.yoklama && yuzdeYaz(d.yoklama.oran), () => yoklamaIcerigi(d)));
}
function derslerGorunumu(sekme, hedef) {
  const mesajlar = sekme === "mesajlar";
  return h("div",
    altSekmeler("dersler", sekme),
    mesajlar ? panolarGorunumu(model, hedef) : dersListesi());
}
function dersListesi() {
  const hareket = (d) => d.sonHareket && [ikon(TUR[d.sonHareket.tur][1]), h("span", d.sonHareket.baslik), h("time", yakinlik(d.sonHareket.tarih))];
  // Eski sınıflar için okunmaz: kapalı duran liste yüzünden onlarca istek atılmasın.
  const kredi = (d) => (model.simdiki.includes(d) ? krediYazi(d.kod) : null);
  const oge = {
    liste: (d) => h("a", { href: dersAdresi(d), stil: { "--ton": d.ton } }, h("b.kod", d.kod), h("b", d.ad), h("span.hareket", hareket(d)), h("small", kredi(d), d.crn && h("span", `CRN ${d.crn}`))),
    kucuk: (d) => h("a", { href: dersAdresi(d), stil: { "--ton": d.ton } }, h("span.dersKod", d.kod), h("b", d.ad), h("small", kredi(d) ?? d.crn)),
    buyuk: (d) => h("a.dersKart", { href: dersAdresi(d), stil: { "--ton": d.ton } }, h("div.dersKod", d.kod), h("h3", d.ad), h("p", d.hoca || "\u00a0"), h("p", kredi(d)), h("p.sonHareket", hareket(d))),
  }[dersBicimi];
  if (!model.dersler.length) return bosluk(cv("Dersler henüz okunmadı. Ninova'ya giriş yapıp Yenile'ye bas."));
  const liste = (dersler) => h(`div.${{ liste: "dersListe", kucuk: "dersKucuk", buyuk: "dersler" }[dersBicimi]}`, dersler.map((d) => h("div.dersOge", { stil: { "--ton": d.ton } }, oge(d), dersKutulari(d))));
  const diger = model.eskiler.filter((d) => d.url.startsWith("http"));
  return h("div",
    h("div.derslerUst", krediToplami(model.simdiki.map((d) => d.kod)), h("div.gorunumSec", { role: "group", "aria-label": cv("Görünüm") }, GORUNUMLER.map(([id, ad, simge]) => h("button.simge", { type: "button", title: ad, "aria-label": ad, "aria-pressed": String(id === dersBicimi),
      onclick: () => { dersBicimi = id; chrome.storage.local.set({ dersBicimi: id }); ciz(); document.querySelector(".gorunumSec [aria-pressed=true]").focus(); } }, ikon(simge))))),
    liste(model.simdiki), diger.length > 0 && h("details.diger", h("summary", ikon("sag"), cv`Ninova'daki diğer sınıflar (${diger.length})`), liste(diger)));
}

function dersGorunumu(url, bolum) {
  const d = model.bul.get(url);
  if (!d) return bosluk(cv("Bu ders bulunamadı."));
  const sekmeler = [["duyurular", cv("Duyurular"), d.duyurular.length], ["dosyalar", cv("Dosyalar"), d.dosyalar.length], ["notlar", cv("Notlar"), d.notlar.length], ["yoklama", cv("Yoklama"), d.yoklama ? yuzdeYaz(d.yoklama.oran) : "–"], ["mesajlar", cv("Mesajlar"), d.mesajlar.length]];
  bolum ||= sekmeler.slice(0, 3).find((s) => s[2])?.[0] ?? "duyurular";
  const gunler = [cv("Pzt"), cv("Sal"), cv("Çar"), cv("Per"), cv("Cum"), cv("Cmt"), cv("Paz")];
  const icerik = {
    duyurular: () => d.duyurular.length ? h("div.duyurular", d.duyurular.map((o) => {
      const govde = h("div", baglantili(metinler.get(o.id) ?? o.govde ?? ""));
      const acildi = async () => {
        acikDuyurular[e.open ? "add" : "delete"](o.id);
        if (!e.open || metinler.has(o.id)) return;
        if (!o.govde) govde.textContent = cv("Yükleniyor…");
        try {
          metinler.set(o.id, await duyuruMetni(o.url));
          govde.replaceChildren(...baglantili(metinler.get(o.id)));
        } catch {
          govde.append(h("p", cv("Tam metin alınamadı. Ninova oturumun kapanmış olabilir.")));
        }
      };
      const e = h("details", { open: acikDuyurular.has(o.id), ontoggle: acildi },
        h("summary", h("b", o.baslik), h("small", [o.yazar, cvKayit(o.ayrinti)].filter(Boolean).join(", ")), ikon("asagi")),
        h("div.duyuruGovde", govde, h("p", dis(o.url, cv("Ninova'da aç"), ikon("dis")))));
      return e;
    })) : bosluk(cv("Bu derste duyuru yok.")),
    dosyalar: () => dosyaListesi(d),
    notlar: () => h("div", notIcerigi(d), dagilimKutusu(d.kod)), yoklama: () => yoklamaIcerigi(d), mesajlar: () => dersPanosu(d),
  }[bolum] ?? (() => bosluk(cv("Böyle bir bölüm yok.")));
  return h("div.dersSayfasi", { stil: { "--ton": d.ton } },
    h("header.dersUst", h("a.geri", { href: "#dersler" }, ikon("sol"), cv("Dersler")), h("h2", d.ad),
      h("ul", h("li", d.kod), h("li.krediSatir", krediYazi(d.kod, { ayrintili: true })), d.hoca && h("li", ikon("kisi"), h("span", hocaBaglari(d.hoca, d.kod))),
        d.dilimler.map((z) => h("li", ikon("saat"), `${gunler[z.gun]} ${saat(z.bas)} – ${saat(z.bit)}${z.yer ? `, ${z.yer}` : ""}`)),
        d.final && h("li", h("button.metinDugme", { type: "button", onclick: () => ayrintiAc(finalOlayi(d)) }, cv`Final ${bicim(d.final.bas, { day: "numeric", month: "long" })}`)),
        h("li", d.url.startsWith("http") ? dis(d.url, cv("Ninova'da aç"), ikon("dis")) : dis(OBS_NOTLAR, cv("Kepler'de aç"), ikon("dis"))))),
    h("nav.sekmeler", { "aria-label": cv("Ders bölümleri") }, sekmeler.map(([id, ad, n]) => h("a", { href: dersAdresi(d, id), "aria-current": id === bolum ? "page" : null }, ad, h("small", String(n))))),
    icerik());
}

function dosyaListesi(d) {
  if (!d.dosyalar.length) return bosluk(cv("Bu derste dosya yok."));
  const liste = h("ul.dosyalar");
  const ciz = (ara = "") => liste.replaceChildren(...d.dosyalar.filter((o) => kucuk(o.baslik).includes(kucuk(ara))).map((o) => {
    const uzanti = /\.([a-z0-9]{1,5})$/i.exec(o.baslik)?.[1]?.toLowerCase() ?? "link";
    return h("li", h("a", { href: o.url, target: "_blank" }, h("i.uzanti", { "data-u": uzanti }, uzanti), h("b", o.baslik), h("small", (o.imza ?? "").split("|")[0]), h("time", o.tarih ? yakinlik(o.tarih) : "")));
  }));
  ciz();
  return h("div", d.dosyalar.length > 8 && h("label.suz", ikon("ara"), h("input", { type: "search", id: "dosyaAra", placeholder: cv("Dosyalarda ara"), "aria-label": cv("Dosyalarda ara"), oninput: (e) => ciz(e.target.value) })), liste);
}

// ---- Genel arama ----
const kucuk = (s) => String(s ?? "").toLocaleLowerCase("tr");
function aramaAc() {
  const kutu = $("arama");
  if (kutu.open) return;
  const ogeler = [
    ...MENU.map(([id, ad, simge]) => ({ ad, alt: cv("Bölüm"), simge: simge ?? id, href: `#${id}` })),
    { ad: cv("Finaller"), alt: cv("Takvim"), simge: "takvim", href: "#takvim/finaller" },
    { ad: cv("Vize ekle"), alt: cv("Takvim"), simge: "arti", href: "#takvim/vize" },
    { ad: cv("Program taslağı"), alt: cv("Takvim"), simge: "takvim", href: "#takvim/taslak" },
    ...(geriBildirimAcik ? [{ ad: cv("Geri bildirim"), alt: cv("Puan ver, fikrini yaz"), simge: "mesaj", ac: geriBildirimAc }] : []),
    { ad: YILDIZ[0], alt: cv("Başkaları da bulsun"), simge: YILDIZ[2], href: YILDIZ[1], once: yildizBasildi },
    { ad: KAHVE[0], alt: cv("İsteğe bağlı destek"), simge: KAHVE[2], href: KAHVE[1] },
    { ad: cv("Ayarlar"), alt: cv("Tema, menü, gizlilik"), simge: "ayarlar", ac: ayarlarAc },
    ...PENCERELER.map(([ad, simge, ac]) => ({ ad, alt: cv("Kampüs"), simge, ac })),
    ...model.dersler.map((d) => ({ ad: d.ad, alt: [d.kod, d.hoca].filter(Boolean).join(", "), simge: "ders", href: dersAdresi(d) })),
    { ad: cv("Mesaj panoları"), alt: cv("Dersler"), simge: "mesaj", href: "#dersler/mesajlar" },
    ...Object.values(ISLEMLER).flat().map(([ad, hedef, simge]) => (typeof hedef === "function" ? { ad, alt: cv("Kampüs"), simge, ac: hedef } : { ad, alt: hedef.startsWith("#") ? cv("Notlar") : cv("İTÜ sayfası"), simge, href: hedef })),
    ...model.dersler.flatMap((d) => [
      ...d.duyurular.map((o) => ({ ad: o.baslik, alt: cv`${d.kod}, duyuru`, simge: "duyuru", href: dersAdresi(d, "duyurular"), once: () => acikDuyurular.add(o.id) })),
      ...d.mesajlar.map((o) => ({ ad: o.baslik, alt: cv`${d.kod}, mesaj panosu`, simge: "mesaj", href: mesajAdresi(o) })),
      ...d.dosyalar.map((o) => ({ ad: o.baslik, alt: cv`${d.kod}, dosya`, simge: "dosya", href: o.url })),
    ]),
  ].map((o) => ({ ...o, metin: kucuk(`${o.ad} ${o.alt}`) }));
  const sonuclar = h("ul", { role: "listbox", id: "aramaSonuc" });
  let secili = 0, bulunan = [];
  const git = (o) => { o.once?.(); kutu.close(); if (o.ac) o.ac(); else if (o.href.startsWith("#")) { if (location.hash === o.href) ciz(); location.hash = o.href; } else sekmeAc(o.href); };
  const isaretle = () => [...sonuclar.children].forEach((li, i) => { li.setAttribute("aria-selected", i === secili); if (i === secili) li.scrollIntoView({ block: "nearest" }); });
  const suz = (ara) => {
    const kelimeler = kucuk(ara).split(/\s+/).filter(Boolean);
    bulunan = ogeler.filter((o) => kelimeler.every((k) => o.metin.includes(k))).slice(0, ara ? 40 : 7);
    secili = 0;
    sonuclar.replaceChildren(...(bulunan.length ? bulunan.map((o) => h("li", { role: "option", onclick: () => git(o) }, ikon(o.simge), h("b", o.ad), h("small", o.alt))) : [h("li.yok", cv("Sonuç yok"))]));
    isaretle();
  };
  const girdi = h("input", { type: "search", id: "aramaGirdi", placeholder: cv("Ders, duyuru, dosya ya da işlem ara"), "aria-label": cv("Panelde ara"), "aria-controls": "aramaSonuc", autocomplete: "off",
    oninput: (e) => suz(e.target.value),
    onkeydown: (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); secili = Math.max(0, Math.min(bulunan.length - 1, secili + (e.key === "ArrowDown" ? 1 : -1))); isaretle(); }
      else if (e.key === "Enter" && bulunan[secili]) { e.preventDefault(); git(bulunan[secili]); }
    } });
  kutu.replaceChildren(h("label", ikon("ara"), girdi), sonuclar);
  suz("");
  kutu.showModal();
}

// ---- Ayarlar ----
let TEMALAR;
dilde(() => { TEMALAR = [["", cv("Sistem"), "ekran"], ["acik", cv("Açık"), "gunes"], ["koyu", cv("Koyu"), "ay"]]; });
let RENKLER;
dilde(() => { RENKLER = [["mavi", cv("Mavi")], ["gece", cv("Gece mavisi")], ["petrol", cv("Petrol")], ["sarap", cv("Şarap")], ["mor", cv("Mor")], ["yesil", cv("Yeşil")], ["bordo", cv("Bordo")], ["gri", cv("Gri")]]; });
function ayarlarAc(kaynak) {
  const sec = (degisen) => { temaKaydet(degisen); isaretle(); };
  const gorunumler = TEMALAR.map(([id, ad, simge]) => h("button", { type: "button", "data-id": id, onclick: () => sec({ gorunum: id }) }, ikon(simge), ad));
  const ozelOrnek = h("i"), renkler = [...RENKLER.map(([id, ad]) => h("button", { type: "button", "data-id": id, onclick: () => sec({ renk: id }) }, h("i", { "data-renk": id }), ad)),
    h("button", { type: "button", "data-id": "ozel", onclick: () => sec({ renk: "ozel" }) }, ozelOrnek, cv("Kendi renklerim"))];
  // Renk seçilince tema kendiliğinden "Kendi renklerim" olur ve hemen kaydedilir.
  const rgb = (r) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16)).join(", ");
  const secici = (alan, ad) => {
    const girdi = h("input", { type: "color", value: temaOku()[alan], oninput: (e) => sec({ [alan]: e.target.value, renk: "ozel" }) }), deger = h("small");
    return { alan, girdi, deger, el: h("label", girdi, h("span", ad, deger)) };
  };
  const seciciler = [secici("ana", cv("Ana renk")), secici("yan", cv("Yan renk"))];
  const isaretle = () => {
    const t = temaOku();
    for (const [liste, deger] of [[gorunumler, t.gorunum], [renkler, t.renk]]) for (const b of liste) b.setAttribute("aria-pressed", b.dataset.id === deger);
    ozelOrnek.style.background = `linear-gradient(135deg, ${t.ana} 50%, ${t.yan} 50%)`;
    for (const s of seciciler) s.deger.textContent = `RGB ${rgb(t[s.alan])}`;
  };
  isaretle();
  // Kendi renkleriyle oynayan başladığı hâle tek tıkla dönsün. Açık/koyu seçimi değişmez.
  const sifirla = h("button.ikincil.renkSifirla", { type: "button", onclick: () => {
    sec({ renk: "", ana: null, yan: null });
    for (const s of seciciler) s.girdi.value = temaOku()[s.alan];
  } }, cv("Varsayılan renge dön"));
  // Telefondaki gibi: önce satırlar, dokununca o bölümün sayfası. Menü satırı telefonda yok (menü altta).
  const raptiye = document.getElementById("raptiye");
  const sayfalar = [
    ["palet", cv("Görünüm"), () => [h("div.temaSec", { role: "group", "aria-label": cv("Görünüm") }, gorunumler), h("div.renkSec", { role: "group", "aria-label": cv("Renk") }, renkler), h("div.ozelSec", seciciler.map((s) => s.el)), sifirla,
      h("label.ayarSatir.camSec", h("input", { type: "checkbox", checked: temaOku().cam, onchange: (e) => temaKaydet({ cam: e.target.checked }) }), h("span", cv("Cam tuşlar")))]],
    raptiye && !matchMedia("(max-width: 760px)").matches && ["liste", cv("Menü"), () => [h("label.ayarSatir", h("input", { type: "checkbox", checked: raptiye.getAttribute("aria-pressed") === "true", onchange: () => raptiye.click() }), h("span", cv("Sol menü hep açık dursun"))), h("p.taslakNot", cv("Menüdeki ikonları sürükleyerek sırala, kullanmadığını sağ tıklayıp gizle.")), h("div.dugmeler", h("button.ikincil", { type: "button", onclick: () => { menuSifirla(); tost(cv("Menü varsayılan sırasına döndü.")); } }, cv("Varsayılan sıraya dön")))]],
    ["zil", cv("Bildirim"), () => [h("div.dugmeler", h("button.ikincil", { type: "button", onclick: bildirimDene }, cv("Deneme bildirimi gönder")))]],
    ["kilit", cv("Gizlilik"), () => [sayacAyari(), h("p.taslakNot", dis("https://github.com/yskirca1/itu-kampus/blob/main/GIZLILIK.md", cv("Verilerin nerede? "), ikon("dis")))]],
    ["yardim", cv("Hakkında"), () => [h("p.taslakNot", cv`İTÜ Kampüs ${chrome.runtime.getManifest().version}`), h("div.dugmeler", geriBildirimAcik && h("button.ikincil", { type: "button", onclick: (e) => geriBildirimAc(e.currentTarget) }, cv("Geri bildirim gönder")), dis("https://github.com/yskirca1/itu-kampus", cv("GitHub "), ikon("dis")))]],
  ].filter(Boolean);
  const govde = h("div");
  pencere(kaynak, "ayarlar", cv("Ayarlar"), govde);
  const ust = document.querySelector("#ayrinti .pencereUst"), kapat = ust.lastElementChild;
  const liste = (odak) => {
    ust.replaceChildren(ikon("ayarlar"), h("h2", cv("Ayarlar")), kapat);
    const satirlar = sayfalar.map(([simge, ad]) => h("button.ayarGit", { type: "button", onclick: () => ac(ad) }, ikon(simge), h("span", ad), ikon("sag")));
    const cik = h("button.ayarGit.cikis", { type: "button", onclick: cikisSor }, ikon("cikis"), h("span", cv("Çıkış yap")));
    govde.replaceChildren(...satirlar, ...(chrome.cookies ? [cik] : [])); // Safari paketinde çerez izni yok
    satirlar[sayfalar.findIndex(([, ad]) => ad === odak)]?.focus();
  };
  // Yanlışlıkla basılmasın: önce sorulur.
  const cikisSor = () => {
    const vazgec = h("button.ikincil", { type: "button", onclick: () => liste() }, cv("Vazgeç"));
    const evet = h("button.ana.tehlike", { type: "button", onclick: async () => {
      evet.disabled = true; evet.setAttribute("aria-busy", "true");
      const kalan = await tumundenCik();
      document.getElementById("ayrinti").close();
      tost(kalan ? cv("Bazı oturumlar kapatılamadı. İTÜ sekmesinden çıkış yap.") : cv("İTÜ hesaplarından çıkış yapıldı."));
      document.getElementById("yenile").click();
    } }, cv("Çıkış yap"));
    ust.replaceChildren(ikon("cikis"), h("h2", cv("Çıkış yap")), kapat);
    govde.replaceChildren(h("p", cv("Ninova, Kepler, portal, İTÜ maili ve İTÜ Yardım oturumların kapanır; açık İTÜ sekmelerin de çıkış yapmış olur.")), h("div.dugmeler", evet, vazgec));
    vazgec.focus();
  };
  const ac = (ad) => {
    const [simge, , icerik] = sayfalar.find((s) => s[1] === ad);
    const geri = h("button.simge", { type: "button", "aria-label": cv("Ayarlara dön"), title: cv("Geri"), onclick: () => liste(ad) }, ikon("sol"));
    ust.replaceChildren(geri, ikon(simge), h("h2", ad), kapat);
    govde.replaceChildren(...icerik());
    geri.focus();
  };
  liste();
}

// ---- Çerçeve ----
let sonYol = null;
// Bildirimlerden gelen adresler: "#takvim/vize" ekleme penceresini, "#takvim/sinav/…" o sınavı açar.
function pencereYolu() {
  const [, tur, no = ""] = /^#takvim\/(vize|sinav)(?:\/(.+))?$/.exec(location.hash) ?? [];
  if (!tur) return;
  history.replaceState(null, "", "#takvim");
  const s = tur === "sinav" && sinavListesi(model).find((x) => x.anahtar === decodeURIComponent(no));
  setTimeout(() => (s ? ayrintiAc(s) : tur === "vize" ? vizeAc(null, model) : tost(cv("Bu sınav takvimde artık yok."))));
}
function ciz() {
  pencereYolu();
  const [yol, a, b] = (location.hash.slice(1) || "bugun").split("/");
  const parca = a ? decodeURIComponent(a) : "";
  const bolum = yol === "ders" ? "dersler" : yol;
  const gorunumler = {
    bugun: () => [bicim(new Date(), { day: "numeric", month: "long", weekday: "long" }), bugunGorunumu()],
    takvim: () => [cv("Takvim"), takvimGorunumu(parca)], dersler: () => [cv("Dersler"), derslerGorunumu(parca, b && decodeURIComponent(b))], ders: () => [cv("Dersler"), dersGorunumu(parca, b)],
    odevler: () => [cv("Ödevler"), odevlerGorunumu(model, parca)], notlar: () => [cv("Notlar"), karneGorunumu(model)], mezuniyet: () => [cv("Mezuniyet"), mezuniyetSayfasi(parca)], posta: () => ["Mail", postaGorunumu(Number(parca) || null)], kampus: () => [cv("Kampüs"), kampusGorunumu(geriBildirimAcik && [cv("Geri bildirim"), "mesaj", geriBildirimAc])], yardim: () => [cv("Yardım"), yardimGorunumu()], bildirimler: () => [cv("Bildirimler"), bildirimlerGorunumu()],
  };
  const [baslik, icerik] = (gorunumler[yol] ?? gorunumler.bugun)();
  // Sekmeler çekmecede olduğundan hangi alt ekranda olunduğu başlıkta yazar.
  const alt = altEkran(yol, parca)?.[1];
  $("baslik").replaceChildren(baslik, ...(alt ? [h("span.altBaslik", alt)] : []));
  document.title = yol === "bugun" ? "İTÜ Kampüs" : cv`${alt ?? baslik} · İTÜ Kampüs`;
  document.body.dataset.gorunum = yol;
  if ($("icerik").firstChild !== icerik) $("icerik").replaceChildren(icerik);
  if (sonYol !== location.hash && yol !== "posta") $("ana").scrollTop = 0;
  sonYol = location.hash;
  zilCiz();
  menuCiz();
}
function menuCiz(duzen) {
  if (duzen) model.v.menuDuzen = duzen;
  if (document.body.classList.contains("menuSurukle")) return; // sürüklenen satır elden kaçmasın
  const yol = (location.hash.slice(1) || "bugun").split("/")[0], bolum = yol === "ders" ? "dersler" : yol, okunmamis = model.v.mail?.okunmamis;
  const bag = ([id, ad, simge]) => h("a", { href: `#${id}`, "aria-current": id === bolum ? "page" : null, "aria-expanded": ALT[id] ? "false" : null },
    ikon(simge ?? id), h("span", ad), ALT[id] && h("i.altVar", ikon("sag")), id === "posta" && okunmamis > 0 && h("small", { "aria-label": cv`${okunmamis} okunmamış` }, okunmamis > 999 ? "999+" : String(okunmamis)));
  $("menu").replaceChildren(...menuIcerigi(MENU, model.v.menuDuzen, bag, bolum));
}

// Süren tarama bu zamanı 5 saniyede bir tazeler; taramayı yapan sayfa kapandıysa işaret kendiliğinden geçersizleşir.
const TARAMA_MS = 30000;
const taraniyorMu = (v) => !!v.taraniyor && Date.now() - v.taraniyor < TARAMA_MS;
let isaretSayaci;
function durumCiz(v) {
  const okunuyor = taraniyorMu(v);
  clearTimeout(isaretSayaci);
  if (okunuyor) isaretSayaci = setTimeout(() => yukle(false), v.taraniyor + TARAMA_MS - Date.now() + 50);
  $("yenile").disabled = okunuyor;
  $("yenile").classList.toggle("doner", okunuyor);
  $("durum").textContent = okunuyor ? cv("Güncelleniyor") : v.sonKontrol ? cv`Güncellendi ${new Date(v.sonKontrol).toLocaleString(YEREL, gunFarki(new Date(v.sonKontrol), new Date()) ? { day: "numeric", month: "short" } : { hour: "2-digit", minute: "2-digit" })}` : "";
  $("durum").title = v.hata ?? "";
  // Ninova, Kepler ve Portal aynı İTÜ girişiyle açılır: üçü de kapalıyken tek bağlantı çıkar. Biri açılınca ötekilere bakılırken
  // "giriş yap" denmez. Safari'de Kepler ayrıca açık bir sekme istediği için üçü ayrı kalır.
  const ortak = GIRIS.filter(([ad]) => ad !== "Mail"), kapaliSay = ortak.filter(([, k]) => v[k] === false).length, tekGiris = !SAFARI && kapaliSay === ortak.length;
  const baglar = tekGiris ? [["İTÜ", "oturumNinova", GIRIS[0][2]], GIRIS.at(-1)] : GIRIS;
  $("baglantilar").replaceChildren(...baglar.map(([ad, anahtar, url]) => {
    const kapali = v[anahtar] === false;
    if (ad === "İTÜ") return h("a.kapali", { "data-ad": "Kepler", href: url, target: "_blank", title: cv("Tek girişle Ninova, Kepler ve Portal açılır") }, h("i"), h("span", cv("İTÜ'ye giriş yap")));
    if (kapali && okunuyor && !SAFARI && ad !== "Mail" && kapaliSay < ortak.length) return h("a.bakiliyor", { "data-ad": ad, href: url, target: "_blank", title: cv`${ad} oturumuna bakılıyor` }, h("i"), h("span", ad));
    return h(`a${kapali ? ".kapali" : ""}`, { "data-ad": ad, href: url, target: "_blank", title: kapali ? cv`${ad} oturumu kapalı` : cv`${ad} sitesini aç` }, h("i"), h("span", kapali ? (ad === "Kepler" && SAFARI && KEPLER_SEKME[v.keplerSekme]) || cv`${ad}'a giriş yap`.replace("Kepler'a", "Kepler'e").replace("Mail'a", "Mail'e").replace("Ninova'a", "Ninova'ya") : ad));
  }), ...(v.hata ? [h("p", v.hata)] : []));
}

// Açılış ekranı yalnız hiç veri yokken: ilk kurulumda hemen, sonradan giriş yapılınca okuma 4 saniyeyi geçerse.
let okumaBasi = 0;
function acilisDenetle(v) {
  acilisIlerle(v);
  if (v.sonKontrol) return acilisBitir();
  const hicOkunmadi = !["oturumNinova", "oturumKepler", "oturumPortal"].some((k) => k in v) && !v.hata;
  if (taraniyorMu(v)) {
    okumaBasi ||= Date.now();
    if (hicOkunmadi) acilisAc();
    else if (!acilisVar()) setTimeout(async () => { const s = await chrome.storage.local.get(["sonKontrol", "taraniyor"]); if (!s.sonKontrol && taraniyorMu(s)) acilisAc(); }, 4000);
  } else {
    if (hicOkunmadi && !okumaBasi && !acilisVar()) {
      acilisAc();
      // Arka plan hiç başlamazsa ekran kilitli kalmasın.
      setTimeout(async () => { if (!taraniyorMu(await chrome.storage.local.get("taraniyor"))) acilisBitir(); }, 15000);
      return;
    }
    if (hicOkunmadi && !okumaBasi) return;
    okumaBasi = 0;
    acilisBitir();
  }
}

async function yukle(cizim = true) {
  const v = await chrome.storage.local.get(null);
  acilisDenetle(v);
  model = modelKur(v);
  kampusModeli(model);
  donemSekmesi(model.donemBitti);
  dersBicimi = GORUNUMLER.some(([id]) => id === v.dersBicimi) ? v.dersBicimi : "liste";
  durumCiz(v);
  odevUyarisiCiz(v, model.bul, sinavUyarilari(model, ayrintiAc));
  $("selam").replaceChildren(...(v.ad ? [h("b", cv`Hoş geldin ${v.ad}`), h("span", { "aria-hidden": "true" }, "( ◠‿◠ )")] : []));
  if (cizim) ciz();
}

dilde(() => $("araDugme").replaceChildren(ikon("ara"), h("span", cv("Ara")), h("kbd", /Mac/.test(navigator.platform) ? "⌘ K" : cv("Ctrl K"))));
$("yenile").append(ikon("yenile"));
$("ayarlar").append(ikon("ayarlar"));
$("ayarlar").addEventListener("click", (e) => model && ayarlarAc(e.currentTarget));
$("araDugme").addEventListener("click", aramaAc);
const hepsiniYenile = () => { taraIste(); if (document.body.dataset.gorunum === "notlar") karneYenile(); if (document.body.dataset.gorunum === "mezuniyet") ogrenciYenile(location.hash.split("/")[1]); if (document.body.dataset.gorunum === "posta") postaYenile(); if (document.body.dataset.gorunum === "yardim") biletleriYenile(); if (location.hash === "#takvim/taslak") taslakYenile(); if (location.hash === "#takvim/akademik") akademikYenile(); };
$("yenile").addEventListener("click", hepsiniYenile);
addEventListener("hashchange", () => model && ciz());
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (model) aramaAc(); }
});
for (const id of ["ayrinti", "arama"]) $(id).addEventListener("click", (e) => e.target === $(id) && $(id).close());

// Tarama sırasında gelen ara kayıtlar yalnız durum satırını günceller; ekran veri değişince çizilir.
const VERI = ["ogeler", "halledilen", "dersler", "degisiklikler", "kepler", "portal", "mail", "bilgiler", "yoklama", "keplerYoklama", "uzaktan", "sinavlar", "sinavUyari", "bildirimSilinen", "menuDuzen", "akademik15", "akademik19", "akademik18"];
let bekleyen;
chrome.storage.onChanged.addListener((degisen = {}) => {
  const veri = VERI.some((k) => k in degisen);
  clearTimeout(bekleyen);
  bekleyen = setTimeout(() => yukle(veri && !document.activeElement?.matches("#icerik :is(input, textarea)")), 80);
});

({ gorulme: sonGorulme = 0 } = await chrome.storage.local.get("gorulme"));
({ bildirimGorulme = Date.now() } = await chrome.storage.local.get("bildirimGorulme"));
$("zil").onclick = () => (location.hash = "#bildirimler");
yanMenuKur();
menuDuzenKur(menuCiz);
cekYenileKur(hepsiniYenile);
cekmeceKur();
// Araç çubuğu simgesi tarayıcının temasına uyar: açıkta lacivert, koyuda sarı. Panel açılana kadar turuncu durur.
const koyuTarayici = matchMedia("(prefers-color-scheme: dark)");
const simgeRengi = () => { const r = koyuTarayici.matches ? "sari" : "mavi"; chrome.action.setIcon?.({ path: { 16: `icon16-${r}.png`, 32: `icon32-${r}.png` } }); };
koyuTarayici.addEventListener("change", simgeRengi);
simgeRengi();
chrome.action.setBadgeText({ text: "" });
chrome.storage.local.set({ gorulme: Date.now() });
await yukle();
if (Date.now() - (model.v.sonKontrol ?? 0) > 5 * 60000) taraIste();
girisIzle();
setInterval(() => document.body.dataset.gorunum === "bugun" && !document.querySelector("dialog[open]") && yukle(), 60000);
setInterval(() => odevUyarisiCiz(model.v, model.bul, sinavUyarilari(model, ayrintiAc)), 60000);
siteIzniDenetle(hepsiniYenile);
if (!SAFARI) { guncellemeDenetle(); dilDegisince(guncellemeDenetle); }
if (geriBildirimAcik) { const d = $("geri"); d.append(ikon("mesaj")); d.hidden = false; d.onclick = () => geriBildirimAc(d); }
$("yildiz").href = YILDIZ[1];
$("yildiz").append(ikon(YILDIZ[2]));
$("yildiz").addEventListener("click", yildizBasildi);
yildizDenetle();
$("kahve").href = KAHVE[1];
$("kahve").append(ikon(KAHVE[2]));
export { yazmaAc };
