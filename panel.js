import { h, ikon, dis, bicim, saat, gunBasi, gunEkle, gunFarki, haftaGunu, yakinlik, baglantili, tost } from "./arac.js";
import { modelKur, olaylar, finalOlayi } from "./veri.js";
import { dersProgrami, finalTakvimi, seritle, sinirlar } from "./takvim.js";
import { postaGorunumu, postaYenile, yazmaAc } from "./posta.js";
import { yardimGorunumu, biletleriYenile } from "./destek.js";
import { ISLEMLER } from "./islemler.js";
import { karneGorunumu, karneYenile, notAyrintilari } from "./karne.js";
import { kampusGorunumu, kampusModeli, hizliSimgeler, PENCERELER, pencere, KAHVE, bildirimDene } from "./kampus.js";
import { kutuBirlestir, bildirimAnahtari } from "./bildirim.js";
import { yoklamaIcerigi } from "./yoklama.js";
import { odevUyarisiCiz, odevlerGorunumu, odevAdresi } from "./odevler.js";
import { panolarGorunumu, dersPanosu, mesajAdresi } from "./mesaj.js";
import { taslakGorunumu, taslakYenile } from "./taslak.js";
import { SAFARI, KEPLER_GIRIS, sekmeAc } from "./ortam.js";
import { taraIste, safariDongusu } from "./tetik.js";
import { guncellemeDenetle } from "./guncelle.js";
import { geriBildirimAcik, geriBildirimAc } from "./geribildirim.js";
import { YILDIZ, yildizDenetle, yildizBasildi } from "./yildiz.js";
import { duyuruMetni } from "./oku.js";
import { listele } from "./mail.js";
import { akademikGorunumu, akademikYenile } from "./akademik.js";
import { yanMenuKur } from "./yanmenu.js";
import { cekmeceKur, altSekmeler, altEkran, ALT } from "./cekmece.js";
import { yerCumleleri, finalIle, sinavBasligi, baskaSinav } from "./sinavyeri.js";
import { NINOVA } from "./ninova.js";
import { OBS_NOTLAR } from "./obs.js";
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
const $ = (id) => document.getElementById(id);
const MENU = [["bugun", "Bugün"], ["takvim", "Takvim"], ["dersler", "Dersler", "ders"], ["odevler", "Ödevler", "odev"], ["notlar", "Notlar", "not"], ["mezuniyet", "Mezuniyet", "mezun"], ["posta", "Mail"], ["kampus", "Kampüs"], ["yardim", "Yardım"]];
// Safari'de Kepler ancak açık bir Kepler sekmesinden okunur.
const KEPLER_SEKME = { yok: "Kepler'i aç", sessiz: "Kepler sekmesini yenile" };
const GIRIS = [
  ["Ninova", "oturumNinova", `${NINOVA}/Login.aspx?ReturnUrl=%2fKampus1`], ["Kepler", "oturumKepler", OBS_NOTLAR],
  ["Portal", "oturumPortal", PORTAL_ANA], ["Mail", "oturumMail", GELEN_KUTUSU],
];
const TUR = { program: ["Ders programı", "takvim"], gelistirici: ["İTÜ Kampüs", "zil"], duyuru: ["Duyuru", "duyuru"], dosya: ["Dosya", "dosya"], not: ["Not", "not"], harf: ["Harf notu", "not"], final: ["Final", "takvim"], portal: ["Portal", "zil"], yoklama: ["Yoklama", "tik"], odev: ["Ödev", "odev"], mesaj: ["Mesaj panosu", "mesaj"] };
const dersAdresi = (d, bolum = "") => `#ders/${encodeURIComponent(d.url)}${bolum && `/${bolum}`}`;

let model, sonGorulme = 0;
const acikDuyurular = new Set(), metinler = new Map();

const kart = (simge, baslik, sag, ...ic) => h("section.kart", h("header", h("h2", ikon(simge), baslik), sag), ...ic);
const bosluk = (metin) => h("p.bosluk", metin);

// ---- Ders / final ayrıntısı ----
// Final penceresinde: dersin duyuruları, mesaj panosu ve konusunda ders kodu geçen mailler taranır.
function sinavYeriKutusu(ders, pencereKutusu) {
  const kutu = h("section.sinavYeri", { "aria-live": "polite" }, h("h3", "Hocanın yazdıkları"), h("small", "Duyurularda sınav yeri aranıyor…"));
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
    kutu.replaceChildren(h("h3", "Hocanın yazdıkları"),
      ...bulunan.slice(0, 3).map(({ o, cumle }) => h("blockquote", cumle.map((c) => h("p", c)), h("small", git(o), o.ayrinti ? `, ${o.ayrinti}` : ""))),
      ...baslikta.slice(0, 3).map((o) => h("p", git(o))),
      ...mailler.map((m) => h("p", h("a", { href: `#posta/${m.uid}`, onclick: () => pencereKutusu.close() }, `Mail: ${m.konu}`))),
      ...(bulunan.length || baslikta.length || mailler.length ? [] : [h("small", "Duyuru, mesaj ve mail konularında bu finalin yeri geçmiyor.")]),
      ...(okunamadi ? [h("small", "Bazı duyurular okunamadı; Ninova oturumun kapanmış olabilir.")] : []));
  })();
  return kutu;
}

function ayrintiAc(o) {
  const { ders } = o, kutu = $("ayrinti");
  const satir = (simge, ad, deger) => deger && h("div", ikon(simge), h("dt", ad), h("dd", deger));
  const gunMetni = o.gun instanceof Date ? bicim(o.gun, { weekday: "long", day: "numeric", month: "long" })
    : ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"][o.gun];
  kutu.replaceChildren(h("div.ayrintiIc", { stil: { "--ton": ders.ton } },
    h("header", h("div", h("span", o.tur === "final" ? `${ders.kod} final sınavı` : ders.kod), h("h2", ders.ad)),
      h("button.simge", { type: "button", "aria-label": "Kapat", onclick: () => kutu.close() }, ikon("kapat"))),
    h("dl", satir("saat", "Zaman", `${gunMetni}, ${saat(o.bas)} – ${saat(o.bit)}`),
      satir("yer", "Yer", [o.yer, o.kampus].filter(Boolean).join(", ") || "Belirtilmemiş"),
      satir("kisi", "Öğretim üyesi", ders.hoca ? hocaBaglari(ders.hoca, ders.kod) : "Ninova'da belirtilmemiş"), satir("kisi", "Asistan", ders.asistan && hocaBaglari(ders.asistan, ders.kod)),
      satir("ders", "CRN", ders.crn),
      o.tur === "ders" && ders.final && satir("takvim", "Final", `${bicim(ders.final.bas, { day: "numeric", month: "long", weekday: "long" })} ${saat(finalOlayi(ders).bas)}`)),
    o.tur === "final" && sinavYeriKutusu(ders, kutu),
    h("div.dugmeler", h("a.ana", { href: dersAdresi(ders), onclick: () => kutu.close() }, "Ders sayfasına git"),
      ders.url.startsWith("http") && h("a.ikincil", { href: ders.url, target: "_blank" }, "Ninova'da aç", ikon("dis")))));
  kutu.showModal();
}

// ---- Bugün ----
function bugunGorunumu() {
  const simdi = new Date(), bugun = gunBasi(simdi), dkSimdi = simdi.getHours() * 60 + simdi.getMinutes();
  const sonFinal = model.finaller.at(-1);
  const uzunluk = Math.max(14, Math.min(28, sonFinal ? gunFarki(bugun, sonFinal.final.bas) + 1 : 14));
  const liste = olaylar(model, bugun, uzunluk);
  const siradaki = liste.find((o) => +o.gun > +bugun || o.bit > dkSimdi);
  const suruyor = siradaki && +siradaki.gun === +bugun && siradaki.bas <= dkSimdi;
  const gunAdi = (o) => ["bugün", "yarın"][gunFarki(bugun, o.gun)] ?? bicim(o.gun, { weekday: "long", ...(gunFarki(bugun, o.gun) > 6 && { day: "numeric", month: "long" }) });
  const ilkFinal = model.finaller.find((d) => d.final.bit > simdi);
  const kalan = ilkFinal && gunFarki(bugun, ilkFinal.final.bas);
  // Yalnız hafta içi: cumartesi biten haftanın sağı, pazar gelecek haftanın solu parlar.
  const hg = haftaGunu(bugun), pazartesi = gunEkle(bugun, hg === 6 ? 1 : -hg);
  const gunler = Array.from({ length: 5 }, (_, i) => gunEkle(pazartesi, i));
  const hafta = olaylar(model, pazartesi, 5);
  const { ilk, son } = sinirlar(hafta);

  const ufuk = h("section.ufuk",
    h("div.ufukUst",
      siradaki ? h("button.siradaki", { type: "button", onclick: () => ayrintiAc(siradaki) },
        h("span", suruyor ? `Şu an, ${saat(siradaki.bit)} bitiyor` : `Sıradaki ${siradaki.tur === "final" ? "final" : "ders"} ${gunAdi(siradaki)} ${saat(siradaki.bas)}`),
        h("strong", siradaki.ders.ad), siradaki.yer && h("span", siradaki.yer))
        : h("div.siradaki", h("strong", model.hazir ? "Önünde ders ya da final yok" : model.v.oturumKepler === false ? `Ders programın için ${KEPLER_GIRIS}` : "Ders programın okunuyor")),
      ilkFinal && h("a.geriSayim", { href: "#takvim/finaller" }, h("strong", kalan > 0 ? String(kalan) : "Bugün"), h("span", kalan > 0 ? "gün sonra ilk final" : "final var"))),
    (model.hazir || model.finaller.length > 0) && h(`div.gunSeridi${{ 5: ".sagIsik", 6: ".solIsik" }[hg] ?? ""}`, { role: "group", "aria-label": "Haftalık program", stil: { "--saatler": (son - ilk) / 60 } },
      h("div.seritSaat", { "aria-hidden": "true" }, Array.from({ length: (son - ilk) / 60 + 1 }, (_, i) => h("span", { stil: { "--y": i } }, saat(ilk + i * 60)))),
      gunler.map((g) => {
        const bugunMu = +g === +bugun, o = seritle(hafta.filter((x) => +x.gun === +g));
        return h(`div.gunKutu${bugunMu ? ".bugun" : g < bugun ? ".gecti" : ""}${o.length ? "" : ".bos"}`,
          h("header", h("b", String(g.getDate())), h("span", bugunMu ? "Bugün" : bicim(g, { weekday: "short" }))),
          h("div.gunSaat", bugunMu && dkSimdi >= ilk && dkSimdi <= son && h("i.simdi", { stil: { "--y": (dkSimdi - ilk) / 60 } }),
            o.map((x) => h(`button.${x.tur}`, { type: "button", title: `${x.ders.ad}, ${saat(x.bas)} – ${saat(x.bit)}`, onclick: () => ayrintiAc(x),
              stil: { "--ton": x.ders.ton, "--y": (x.bas - ilk) / 60, "--boy": (x.bit - x.bas) / 60, "--serit": x.serit, "--seritler": x.seritSayisi } },
            h("b", x.tur === "final" ? `${x.ders.kod} final` : x.ders.kod),
            // Ad, bir buçuk saatten uzun kutulara sığar; üç saat ve üstünde üç satıra kadar yazılır.
            x.bit - x.bas >= 90 && h(`small.dersAdi${x.bit - x.bas >= 150 ? ".uzun" : ""}`, x.ders.ad), h("span", h("i", saat(x.bas)), " – ", h("i", saat(x.bit)))))));
      })));

  // Yenilikler: önce tarayıcının yakaladığı değişiklikler, azsa son duyurular.
  const yeniler = (model.v.degisiklikler ?? []).slice(0, 7).map((d) => ({ ...d, dersi: model.bul.get(d.ders), t: new Date(d.zaman), yeni: d.zaman > sonGorulme }));
  const gorulen = new Set(yeniler.map((d) => d.id));
  const dolgu = model.dersler.flatMap((d) => [...d.duyurular, ...d.dosyalar]).filter((o) => o.tarih && !gorulen.has(o.id))
    .sort((a, b) => b.tarih - a.tarih).slice(0, Math.max(0, 7 - yeniler.length)).map((o) => ({ ...o, t: o.tarih }));
  const akis = [...yeniler, ...dolgu];

  const { mail } = model.v;
  // Eski kayıt gösterilmez: oturum kapanmış olabilir.
  const { uzaktan } = model.v, canli = uzaktan && simdi - uzaktan.zaman < 60 * 60000 ? uzaktan.liste : [];
  const canliDers = canli.map((o) => h("section.canliDers", h("i", { "aria-hidden": "true" }), h("div", h("b", "Aktif uzaktan ders"), h("span", o.metin.join(", "))),
    h("a.ana", { href: o.url ?? `${NINOVA}/Kampus1`, target: "_blank", rel: "noreferrer" }, o.url ? "Aç" : "Ninova'da aç", ikon("dis"))));

  return h("div", canliDers, ufuk, h("div.ikili.anaAlt",
    kart("zil", "Yeni", null, akis.length ? h("ul.akis", akis.map(akisSatiri)) : bosluk("Yeni duyuru, dosya ve notlar burada görünecek.")),
    h("div.yigin", hizliSimgeler(),
      kart("posta", "Mail", h("a", { href: "#posta" }, mail?.okunmamis ? `${mail.okunmamis} okunmamış` : "Tümü"),
        mail?.mailler?.length ? h("ul.miniMail", mail.mailler.slice(0, 4).map((m) => h("li", h(`a${m.okundu ? "" : ".okunmamis"}`, { href: `#posta/${m.uid}` }, h("b", m.gonderen), h("span", m.konu || "(konusuz)")))))
          : bosluk(model.v.oturumMail === false ? "Webmail oturumu kapalı." : "Henüz okunmadı.")))));
}

// ---- Bildirim kutusu (üst çubuktaki zil) ----
let bildirimGorulme = 0;
const kutudakiler = () => kutuBirlestir(model.v.bildirimKutusu, model.v.bildirimSilinen, [...(model.v.degisiklikler ?? []), ...(model.v.portal?.bildirimler ?? [])]);
function zilCiz() {
  const yeni = kutudakiler().filter((o) => o.zaman > bildirimGorulme).length, d = $("zil");
  d.replaceChildren(ikon("zil"), ...(yeni ? [h("small", { "aria-hidden": "true" }, yeni > 99 ? "99+" : String(yeni))] : []));
  d.setAttribute("aria-label", yeni ? `Bildirimler, ${yeni} yeni` : "Bildirimler");
}
async function bildirimSil(anahtarlar) {
  const sil = new Set(anahtarlar);
  model.v.bildirimSilinen = [...(model.v.bildirimSilinen ?? []), ...sil].slice(-2000);
  model.v.bildirimKutusu = kutudakiler();
  await chrome.storage.local.set({ bildirimSilinen: model.v.bildirimSilinen, bildirimKutusu: model.v.bildirimKutusu });
}
// Silinen satırlar yukarıdan aşağıya sırayla sağa kayar; kutunun kenarında kaybolur.
async function kaydirarakSil(satirlar) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !satirlar.length) return;
  // Sıra ekranda görünen ilk satırdan başlar; görünmeyenler beklenmez.
  const liste = satirlar[0].parentElement, ust = liste.getBoundingClientRect(), ilk = Math.max(0, satirlar.findIndex((li) => li.getBoundingClientRect().bottom > ust.top));
  // Sekme çizilmiyorsa animasyon hiç bitmeyebilir; silme en geç bir saniyede yapılır.
  await Promise.race([new Promise((r) => setTimeout(r, 1000)), Promise.all(satirlar.map((li, i) => li.animate([{ transform: "none", opacity: 1 }, { transform: "translateX(110%)", opacity: 0 }],
    { duration: 260, delay: Math.min(Math.max(0, i - ilk), 9) * 60, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }).finished.catch(() => {})))]);
}
function bildirimAc(kaynak) {
  const govde = h("div");
  const ciz_ = () => {
    const l = kutudakiler();
    govde.replaceChildren(l.length ? h("ul.akis.kutu", l.map((o) => {
      const li = akisSatiri({ ...o, dersi: model.bul.get(o.ders), t: o.zaman ? new Date(o.zaman) : null, yeni: o.zaman > oncekiGorulme });
      li.firstChild.addEventListener("click", () => $("ayrinti").close());
      const adres = o.baglanti ?? o.url ?? (o.tur === "harf" || o.tur === "final" || o.tur === "yoklama" ? OBS_NOTLAR : null);
      if (adres) li.append(h("a.simge", { href: adres, target: "_blank", rel: "noreferrer", title: "Tarayıcıda aç", "aria-label": `${o.baslik} bildirimini tarayıcıda aç` }, ikon("dis")));
      li.append(h("button.simge", { type: "button", "aria-label": `${o.baslik} bildirimini sil`, onclick: async (e) => { e.currentTarget.disabled = true; await kaydirarakSil([li]); await bildirimSil([bildirimAnahtari(o)]); ciz_(); zilCiz(); } }, ikon("kapat")));
      return li;
    })) : h("p.bosluk", "Bildirim yok."), h("div.dugmeler",
      l.length > 0 && h("button.ana", { type: "button", onclick: async (e) => { e.currentTarget.disabled = true; await kaydirarakSil([...govde.querySelectorAll(".kutu li")]); await bildirimSil(l.map(bildirimAnahtari)); ciz_(); zilCiz(); } }, "Hepsini temizle"),
      h("button.ikincil", { type: "button", onclick: bildirimDene }, "Deneme bildirimi gönder")));
  };
  const oncekiGorulme = bildirimGorulme;
  bildirimGorulme = Date.now();
  chrome.storage.local.set({ bildirimGorulme });
  ciz_(); zilCiz();
  pencere(kaynak, "zil", "Bildirimler", govde);
}

function akisSatiri(o) {
  const [ad, simge] = TUR[o.tur] ?? ["Yenilik", "zil"];
  const ders = o.dersi;
  const hedef = o.tur === "program" ? { href: "#takvim/taslak" } : o.tur === "gelistirici" ? (o.baglanti ? { href: o.baglanti, target: "_blank", rel: "noreferrer" } : {}) : ders && o.tur === "duyuru" ? { href: dersAdresi(ders, "duyurular"), onclick: () => acikDuyurular.add(o.id) }
    : ders && o.tur === "not" ? { href: dersAdresi(ders, "notlar") }
      : o.tur === "odev" ? { href: odevAdresi(o) } : o.tur === "mesaj" ? { href: mesajAdresi(o) } : o.tur === "final" ? { href: "#takvim/finaller" } : o.tur === "harf" ? { href: "#notlar" } : o.tur === "portal" ? { href: o.url, target: "_blank", rel: "noreferrer" } : o.tur === "yoklama" ? { href: ders ? dersAdresi(ders, "yoklama") : "#dersler" } : { href: o.url, target: "_blank" };
  const puan = o.tur === "not" ? o.olcu?.puan ?? o.ayrinti : o.tur === "harf" ? o.ayrinti : null;
  return h("li", h(`a${o.yeni ? ".yeni" : ""}`, { ...hedef, stil: { "--ton": ders?.ton ?? 262 } },
    h("i.simgeKutu", ikon(simge)), h("span.akisMetin", h("b", o.baslik), h("small", [ders?.kod, o.durum === "güncellendi" ? `${ad} güncellendi` : ad, o.tur === "portal" || o.tur === "program" || o.tur === "gelistirici" ? o.ayrinti : null].filter(Boolean).join(", "))),
    puan && h("strong", puan), o.t && h("time", yakinlik(o.t))));
}

// ---- Takvim ----
function takvimGorunumu(sekme) {
  const final = sekme === "finaller", taslak = sekme === "taslak", akademik = sekme === "akademik";
  return h("div",
    altSekmeler("takvim", sekme),
    akademik ? akademikGorunumu() : taslak ? taslakGorunumu() : final ? finalTakvimi(model, ayrintiAc) : dersProgrami(model, ayrintiAc));
}

// ---- Notlar ----
function mezuniyetSayfasi(sekme) {
  const ekranlar = { alinan: alinanGorunumu, durum: durumGorunumu, staj: stajGorunumu };
  return h("div", altSekmeler("mezuniyet", sekme), (ekranlar[sekme] ?? mezuniyetGorunumu)());
}

// ---- Dersler ----
const GORUNUMLER = [["liste", "Liste", "liste"], ["kucuk", "Küçük döşemeler", "kucukler"], ["buyuk", "Büyük döşemeler", "kampus"]];
let dersBicimi = "liste";
const birOndalik = (n) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
function notIcerigi(d) {
  if (!d.notlar.length) return [bosluk("Bu derse henüz not girilmedi.")];
  const o = d.ortalama;
  return [o && h("div.yokUst", h("strong", birOndalik(o.deger)), h("p", o.agirlikli ? "Ağırlıklı ortalaman" : "Notlarının düz ortalaması, ağırlık girilmemiş", o.disarida > 0 && `, ağırlığı yazmayan ${o.disarida} not hariç`)), notAyrintilari(d.notlar)];
}
// Dersin yanındaki iki kutu: ortalaman ve devam oranın. Tıklayınca ayrıntısı açılır.
function dersKutulari(d) {
  const kutu = (ad, simge, deger, ic) => h(`button.ozetKutu${deger ? "" : ".yok"}`, { type: "button", "aria-label": `${d.ad}, ${ad.toLocaleLowerCase("tr")}: ${deger ?? "girilmemiş"}`,
    onclick: (e) => pencere(e.currentTarget, simge, d.ad, h("p.pencereAlt", ad), ...[ic()].flat()) }, h("small", ad), h("strong", deger ?? "–"));
  return h("div.ozetKutular", kutu("Not", "not", d.ortalama && birOndalik(d.ortalama.deger), () => notIcerigi(d)), kutu("Yoklama", "tik", d.yoklama && `%${d.yoklama.oran}`, () => yoklamaIcerigi(d)));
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
  if (!model.dersler.length) return bosluk("Dersler henüz okunmadı. Ninova'ya giriş yapıp Yenile'ye bas.");
  const liste = (dersler) => h(`div.${{ liste: "dersListe", kucuk: "dersKucuk", buyuk: "dersler" }[dersBicimi]}`, dersler.map((d) => h("div.dersOge", { stil: { "--ton": d.ton } }, oge(d), dersKutulari(d))));
  const diger = model.eskiler.filter((d) => d.url.startsWith("http"));
  return h("div",
    h("div.derslerUst", krediToplami(model.simdiki.map((d) => d.kod)), h("div.gorunumSec", { role: "group", "aria-label": "Görünüm" }, GORUNUMLER.map(([id, ad, simge]) => h("button.simge", { type: "button", title: ad, "aria-label": ad, "aria-pressed": String(id === dersBicimi),
      onclick: () => { dersBicimi = id; chrome.storage.local.set({ dersBicimi: id }); ciz(); document.querySelector(".gorunumSec [aria-pressed=true]").focus(); } }, ikon(simge))))),
    liste(model.simdiki), diger.length > 0 && h("details.diger", h("summary", ikon("sag"), `Ninova'daki diğer sınıflar (${diger.length})`), liste(diger)));
}

function dersGorunumu(url, bolum) {
  const d = model.bul.get(url);
  if (!d) return bosluk("Bu ders bulunamadı.");
  const sekmeler = [["duyurular", "Duyurular", d.duyurular.length], ["dosyalar", "Dosyalar", d.dosyalar.length], ["notlar", "Notlar", d.notlar.length], ["yoklama", "Yoklama", d.yoklama ? `%${d.yoklama.oran}` : "–"], ["mesajlar", "Mesajlar", d.mesajlar.length]];
  bolum ||= sekmeler.slice(0, 3).find((s) => s[2])?.[0] ?? "duyurular";
  const gunler = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  const icerik = {
    duyurular: () => d.duyurular.length ? h("div.duyurular", d.duyurular.map((o) => {
      const govde = h("div", baglantili(metinler.get(o.id) ?? o.govde ?? ""));
      const acildi = async () => {
        acikDuyurular[e.open ? "add" : "delete"](o.id);
        if (!e.open || metinler.has(o.id)) return;
        if (!o.govde) govde.textContent = "Yükleniyor…";
        try {
          metinler.set(o.id, await duyuruMetni(o.url));
          govde.replaceChildren(...baglantili(metinler.get(o.id)));
        } catch {
          govde.append(h("p", "Tam metin alınamadı. Ninova oturumun kapanmış olabilir."));
        }
      };
      const e = h("details", { open: acikDuyurular.has(o.id), ontoggle: acildi },
        h("summary", h("b", o.baslik), h("small", [o.yazar, o.ayrinti].filter(Boolean).join(", ")), ikon("asagi")),
        h("div.duyuruGovde", govde, h("p", dis(o.url, "Ninova'da aç", ikon("dis")))));
      return e;
    })) : bosluk("Bu derste duyuru yok."),
    dosyalar: () => dosyaListesi(d),
    notlar: () => h("div", notIcerigi(d)), yoklama: () => yoklamaIcerigi(d), mesajlar: () => dersPanosu(d),
  }[bolum] ?? (() => bosluk("Böyle bir bölüm yok."));
  return h("div.dersSayfasi", { stil: { "--ton": d.ton } },
    h("header.dersUst", h("a.geri", { href: "#dersler" }, ikon("sol"), "Dersler"), h("h2", d.ad),
      h("ul", h("li", d.kod), h("li.krediSatir", krediYazi(d.kod, { ayrintili: true })), d.hoca && h("li", ikon("kisi"), h("span", hocaBaglari(d.hoca, d.kod))),
        d.dilimler.map((z) => h("li", ikon("saat"), `${gunler[z.gun]} ${saat(z.bas)} – ${saat(z.bit)}${z.yer ? `, ${z.yer}` : ""}`)),
        d.final && h("li", h("button.metinDugme", { type: "button", onclick: () => ayrintiAc(finalOlayi(d)) }, `Final ${bicim(d.final.bas, { day: "numeric", month: "long" })}`)),
        h("li", d.url.startsWith("http") ? dis(d.url, "Ninova'da aç", ikon("dis")) : dis(OBS_NOTLAR, "Kepler'de aç", ikon("dis"))))),
    h("nav.sekmeler", { "aria-label": "Ders bölümleri" }, sekmeler.map(([id, ad, n]) => h("a", { href: dersAdresi(d, id), "aria-current": id === bolum ? "page" : null }, ad, h("small", String(n))))),
    icerik());
}

function dosyaListesi(d) {
  if (!d.dosyalar.length) return bosluk("Bu derste dosya yok.");
  const liste = h("ul.dosyalar");
  const ciz = (ara = "") => liste.replaceChildren(...d.dosyalar.filter((o) => kucuk(o.baslik).includes(kucuk(ara))).map((o) => {
    const uzanti = /\.([a-z0-9]{1,5})$/i.exec(o.baslik)?.[1]?.toLowerCase() ?? "link";
    return h("li", h("a", { href: o.url, target: "_blank" }, h("i.uzanti", { "data-u": uzanti }, uzanti), h("b", o.baslik), h("small", (o.imza ?? "").split("|")[0]), h("time", o.tarih ? yakinlik(o.tarih) : "")));
  }));
  ciz();
  return h("div", d.dosyalar.length > 8 && h("label.suz", ikon("ara"), h("input", { type: "search", id: "dosyaAra", placeholder: "Dosyalarda ara", "aria-label": "Dosyalarda ara", oninput: (e) => ciz(e.target.value) })), liste);
}

// ---- Genel arama ----
const kucuk = (s) => String(s ?? "").toLocaleLowerCase("tr");
function aramaAc() {
  const kutu = $("arama");
  if (kutu.open) return;
  const ogeler = [
    ...MENU.map(([id, ad, simge]) => ({ ad, alt: "Bölüm", simge: simge ?? id, href: `#${id}` })),
    { ad: "Finaller", alt: "Takvim", simge: "takvim", href: "#takvim/finaller" },
    { ad: "Program taslağı", alt: "Takvim", simge: "takvim", href: "#takvim/taslak" },
    ...(geriBildirimAcik ? [{ ad: "Geri bildirim", alt: "Puan ver, fikrini yaz", simge: "mesaj", ac: geriBildirimAc }] : []),
    { ad: YILDIZ[0], alt: "Başkaları da bulsun", simge: YILDIZ[2], href: YILDIZ[1], once: yildizBasildi },
    { ad: KAHVE[0], alt: "İsteğe bağlı destek", simge: KAHVE[2], href: KAHVE[1] },
    { ad: "Ayarlar", alt: "Tema, menü, gizlilik", simge: "ayarlar", ac: ayarlarAc },
    ...PENCERELER.map(([ad, simge, ac]) => ({ ad, alt: "Kampüs", simge, ac })),
    { ad: "Bildirimler", alt: "Yenilikler", simge: "zil", ac: bildirimAc },
    ...model.dersler.map((d) => ({ ad: d.ad, alt: [d.kod, d.hoca].filter(Boolean).join(", "), simge: "ders", href: dersAdresi(d) })),
    { ad: "Mesaj panoları", alt: "Dersler", simge: "mesaj", href: "#dersler/mesajlar" },
    ...Object.values(ISLEMLER).flat().map(([ad, hedef, simge]) => (typeof hedef === "function" ? { ad, alt: "Kampüs", simge, ac: hedef } : { ad, alt: hedef.startsWith("#") ? "Notlar" : "İTÜ sayfası", simge, href: hedef })),
    ...model.dersler.flatMap((d) => [
      ...d.duyurular.map((o) => ({ ad: o.baslik, alt: `${d.kod}, duyuru`, simge: "duyuru", href: dersAdresi(d, "duyurular"), once: () => acikDuyurular.add(o.id) })),
      ...d.mesajlar.map((o) => ({ ad: o.baslik, alt: `${d.kod}, mesaj panosu`, simge: "mesaj", href: mesajAdresi(o) })),
      ...d.dosyalar.map((o) => ({ ad: o.baslik, alt: `${d.kod}, dosya`, simge: "dosya", href: o.url })),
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
    sonuclar.replaceChildren(...(bulunan.length ? bulunan.map((o) => h("li", { role: "option", onclick: () => git(o) }, ikon(o.simge), h("b", o.ad), h("small", o.alt))) : [h("li.yok", "Sonuç yok")]));
    isaretle();
  };
  const girdi = h("input", { type: "search", id: "aramaGirdi", placeholder: "Ders, duyuru, dosya ya da işlem ara", "aria-label": "Panelde ara", "aria-controls": "aramaSonuc", autocomplete: "off",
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
const TEMALAR = [["", "Sistem", "ekran"], ["acik", "Açık", "gunes"], ["koyu", "Koyu", "ay"]];
const RENKLER = [["mavi", "Mavi"], ["gece", "Gece mavisi"], ["petrol", "Petrol"], ["sarap", "Şarap"], ["mor", "Mor"], ["yesil", "Yeşil"], ["bordo", "Bordo"], ["gri", "Gri"]];
function ayarlarAc(kaynak) {
  const sec = (degisen) => { temaKaydet(degisen); isaretle(); };
  const gorunumler = TEMALAR.map(([id, ad, simge]) => h("button", { type: "button", "data-id": id, onclick: () => sec({ gorunum: id }) }, ikon(simge), ad));
  const ozelOrnek = h("i"), renkler = [...RENKLER.map(([id, ad]) => h("button", { type: "button", "data-id": id, onclick: () => sec({ renk: id }) }, h("i", { "data-renk": id }), ad)),
    h("button", { type: "button", "data-id": "ozel", onclick: () => sec({ renk: "ozel" }) }, ozelOrnek, "Kendi renklerim")];
  // Renk seçilince tema kendiliğinden "Kendi renklerim" olur ve hemen kaydedilir.
  const rgb = (r) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16)).join(", ");
  const secici = (alan, ad) => {
    const girdi = h("input", { type: "color", value: temaOku()[alan], oninput: (e) => sec({ [alan]: e.target.value, renk: "ozel" }) }), deger = h("small");
    return { alan, girdi, deger, el: h("label", girdi, h("span", ad, deger)) };
  };
  const seciciler = [secici("ana", "Ana renk"), secici("yan", "Yan renk")];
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
  } }, "Varsayılan renge dön");
  // Telefondaki gibi: önce satırlar, dokununca o bölümün sayfası. Menü satırı telefonda yok (menü altta).
  const raptiye = document.getElementById("raptiye");
  const sayfalar = [
    ["palet", "Görünüm", () => [h("div.temaSec", { role: "group", "aria-label": "Görünüm" }, gorunumler), h("div.renkSec", { role: "group", "aria-label": "Renk" }, renkler), h("div.ozelSec", seciciler.map((s) => s.el)), sifirla,
      h("label.ayarSatir.camSec", h("input", { type: "checkbox", checked: temaOku().cam, onchange: (e) => temaKaydet({ cam: e.target.checked }) }), h("span", "Cam tuşlar"))]],
    raptiye && !matchMedia("(max-width: 760px)").matches && ["liste", "Menü", () => [h("label.ayarSatir", h("input", { type: "checkbox", checked: raptiye.getAttribute("aria-pressed") === "true", onchange: () => raptiye.click() }), h("span", "Sol menü hep açık dursun"))]],
    ["kilit", "Gizlilik", () => [sayacAyari(), h("p.taslakNot", dis("https://github.com/yskirca1/itu-kampus/blob/main/GIZLILIK.md", "Verilerin nerede? ", ikon("dis")))]],
    ["yardim", "Hakkında", () => [h("p.taslakNot", `İTÜ Kampüs ${chrome.runtime.getManifest().version}`), h("div.dugmeler", geriBildirimAcik && h("button.ikincil", { type: "button", onclick: (e) => geriBildirimAc(e.currentTarget) }, "Geri bildirim gönder"), dis("https://github.com/yskirca1/itu-kampus", "GitHub ", ikon("dis")))]],
  ].filter(Boolean);
  const govde = h("div");
  pencere(kaynak, "ayarlar", "Ayarlar", govde);
  const ust = document.querySelector("#ayrinti .pencereUst"), kapat = ust.lastElementChild;
  const liste = (odak) => {
    ust.replaceChildren(ikon("ayarlar"), h("h2", "Ayarlar"), kapat);
    const satirlar = sayfalar.map(([simge, ad]) => h("button.ayarGit", { type: "button", onclick: () => ac(ad) }, ikon(simge), h("span", ad), ikon("sag")));
    const cik = h("button.ayarGit.cikis", { type: "button", onclick: cikisSor }, ikon("cikis"), h("span", "Çıkış yap"));
    govde.replaceChildren(...satirlar, ...(chrome.cookies ? [cik] : [])); // Safari paketinde çerez izni yok
    satirlar[sayfalar.findIndex(([, ad]) => ad === odak)]?.focus();
  };
  // Yanlışlıkla basılmasın: önce sorulur.
  const cikisSor = () => {
    const vazgec = h("button.ikincil", { type: "button", onclick: () => liste() }, "Vazgeç");
    const evet = h("button.ana.tehlike", { type: "button", onclick: async () => {
      evet.disabled = true; evet.setAttribute("aria-busy", "true");
      const kalan = await tumundenCik();
      document.getElementById("ayrinti").close();
      tost(kalan ? "Bazı oturumlar kapatılamadı. İTÜ sekmesinden çıkış yap." : "İTÜ hesaplarından çıkış yapıldı.");
      document.getElementById("yenile").click();
    } }, "Çıkış yap");
    ust.replaceChildren(ikon("cikis"), h("h2", "Çıkış yap"), kapat);
    govde.replaceChildren(h("p", "Ninova, Kepler, portal, İTÜ maili ve İTÜ Yardım oturumların kapanır; açık İTÜ sekmelerin de çıkış yapmış olur."), h("div.dugmeler", evet, vazgec));
    vazgec.focus();
  };
  const ac = (ad) => {
    const [simge, , icerik] = sayfalar.find((s) => s[1] === ad);
    const geri = h("button.simge", { type: "button", "aria-label": "Ayarlara dön", title: "Geri", onclick: () => liste(ad) }, ikon("sol"));
    ust.replaceChildren(geri, ikon(simge), h("h2", ad), kapat);
    govde.replaceChildren(...icerik());
    geri.focus();
  };
  liste();
}

// ---- Çerçeve ----
let sonYol = null;
function ciz() {
  const [yol, a, b] = (location.hash.slice(1) || "bugun").split("/");
  const parca = a ? decodeURIComponent(a) : "";
  const bolum = yol === "ders" ? "dersler" : yol;
  const gorunumler = {
    bugun: () => [bicim(new Date(), { day: "numeric", month: "long", weekday: "long" }), bugunGorunumu()],
    takvim: () => ["Takvim", takvimGorunumu(parca)], dersler: () => ["Dersler", derslerGorunumu(parca, b && decodeURIComponent(b))], ders: () => ["Dersler", dersGorunumu(parca, b)],
    odevler: () => ["Ödevler", odevlerGorunumu(model, parca)], notlar: () => ["Notlar", karneGorunumu(model)], mezuniyet: () => ["Mezuniyet", mezuniyetSayfasi(parca)], posta: () => ["Mail", postaGorunumu(Number(parca) || null)], kampus: () => ["Kampüs", kampusGorunumu(geriBildirimAcik && ["Geri bildirim", "mesaj", geriBildirimAc])], yardim: () => ["Yardım", yardimGorunumu()],
  };
  const [baslik, icerik] = (gorunumler[yol] ?? gorunumler.bugun)();
  // Sekmeler çekmecede olduğundan hangi alt ekranda olunduğu başlıkta yazar.
  const alt = altEkran(yol, parca)?.[1];
  $("baslik").replaceChildren(baslik, ...(alt ? [h("span.altBaslik", alt)] : []));
  document.title = yol === "bugun" ? "İTÜ Kampüs" : `${alt ?? baslik} · İTÜ Kampüs`;
  document.body.dataset.gorunum = yol;
  if ($("icerik").firstChild !== icerik) $("icerik").replaceChildren(icerik);
  if (sonYol !== location.hash && yol !== "posta") $("ana").scrollTop = 0;
  sonYol = location.hash;
  zilCiz();
  const okunmamis = model.v.mail?.okunmamis;
  $("menu").replaceChildren(...MENU.map(([id, ad, simge]) => h("a", { href: `#${id}`, "aria-current": id === bolum ? "page" : null, "aria-expanded": ALT[id] ? "false" : null },
    ikon(simge ?? id), h("span", ad), ALT[id] && h("i.altVar", ikon("sag")), id === "posta" && okunmamis > 0 && h("small", { "aria-label": `${okunmamis} okunmamış` }, okunmamis > 999 ? "999+" : String(okunmamis)))));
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
  $("durum").textContent = okunuyor ? "Güncelleniyor" : v.sonKontrol ? `Güncellendi ${new Date(v.sonKontrol).toLocaleString("tr-TR", gunFarki(new Date(v.sonKontrol), new Date()) ? { day: "numeric", month: "short" } : { hour: "2-digit", minute: "2-digit" })}` : "";
  $("durum").title = v.hata ?? "";
  $("baglantilar").replaceChildren(...GIRIS.map(([ad, anahtar, url]) => {
    const kapali = v[anahtar] === false;
    return h(`a${kapali ? ".kapali" : ""}`, { "data-ad": ad, href: url, target: "_blank", title: kapali ? `${ad} oturumu kapalı` : `${ad} sitesini aç` }, h("i"), h("span", kapali ? (ad === "Kepler" && SAFARI && KEPLER_SEKME[v.keplerSekme]) || `${ad}'a giriş yap`.replace("Kepler'a", "Kepler'e").replace("Mail'a", "Mail'e").replace("Ninova'a", "Ninova'ya") : ad));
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
  dersBicimi = GORUNUMLER.some(([id]) => id === v.dersBicimi) ? v.dersBicimi : "liste";
  durumCiz(v);
  odevUyarisiCiz(v, model.bul);
  $("selam").replaceChildren(...(v.ad ? [h("b", `Hoş geldin ${v.ad}`), h("span", { "aria-hidden": "true" }, "( ◠‿◠ )")] : []));
  if (cizim) ciz();
}

$("araDugme").append(ikon("ara"), h("span", "Ara"), h("kbd", /Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K"));
$("yenile").append(ikon("yenile"));
$("ayarlar").append(ikon("ayarlar"));
$("ayarlar").addEventListener("click", (e) => model && ayarlarAc(e.currentTarget));
$("araDugme").addEventListener("click", aramaAc);
$("yenile").addEventListener("click", () => { taraIste(); if (document.body.dataset.gorunum === "notlar") karneYenile(); if (document.body.dataset.gorunum === "mezuniyet") ogrenciYenile(location.hash.split("/")[1]); if (document.body.dataset.gorunum === "posta") postaYenile(); if (document.body.dataset.gorunum === "yardim") biletleriYenile(); if (location.hash === "#takvim/taslak") taslakYenile(); if (location.hash === "#takvim/akademik") akademikYenile(); });
addEventListener("hashchange", () => model && ciz());
addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (model) aramaAc(); }
});
for (const id of ["ayrinti", "arama"]) $(id).addEventListener("click", (e) => e.target === $(id) && $(id).close());

// Tarama sırasında gelen ara kayıtlar yalnız durum satırını günceller; ekran veri değişince çizilir.
const VERI = ["ogeler", "halledilen", "dersler", "degisiklikler", "kepler", "portal", "mail", "bilgiler", "yoklama", "keplerYoklama", "uzaktan"];
let bekleyen;
chrome.storage.onChanged.addListener((degisen = {}) => {
  const veri = VERI.some((k) => k in degisen);
  clearTimeout(bekleyen);
  bekleyen = setTimeout(() => yukle(veri && !document.activeElement?.matches("#icerik :is(input, textarea)")), 80);
});

({ gorulme: sonGorulme = 0 } = await chrome.storage.local.get("gorulme"));
({ bildirimGorulme = Date.now() } = await chrome.storage.local.get("bildirimGorulme"));
$("zil").onclick = (e) => bildirimAc(e.currentTarget);
yanMenuKur();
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
setInterval(() => document.body.dataset.gorunum === "bugun" && !document.querySelector("dialog[open]") && yukle(), 60000);
setInterval(() => odevUyarisiCiz(model.v, model.bul), 60000);
if (!SAFARI) guncellemeDenetle();
if (geriBildirimAcik) { const d = $("geri"); d.append(ikon("mesaj")); d.hidden = false; d.onclick = () => geriBildirimAc(d); }
$("yildiz").href = YILDIZ[1];
$("yildiz").append(ikon(YILDIZ[2]));
$("yildiz").addEventListener("click", yildizBasildi);
yildizDenetle();
$("kahve").href = KAHVE[1];
$("kahve").append(ikon(KAHVE[2]));
export { yazmaAc };
