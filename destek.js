// Yardım ekranı: yeni talep formu ve biletler.
import { cv, YEREL, dilde, dilDegisince } from "./dil.js";
import { h, ikon, dis, tost, yakinlik, bicim, baglantili, hataliAlanlar } from "./arac.js";
import { OturumKapali } from "./mail.js";
import { birimleriAl, birimNumarasi, formAl, biletleriAl, biletOku, talepGonder, biletAdresi, YARDIM, YARDIM_GIRIS, EN_BUYUK } from "./yardim.js";

let SIK;
dilde(() => { SIK = [cv("Bilgi İşlem"), cv("Öğrenci İşleri"), cv("Kart İşlem"), cv("Burslar ve Yurtlar"), cv("Kütüphane")]; });
let kok, formKutu, biletKutu, secimler, ekler, uyari, gonderDugme, baslik, aciklama, dosyaAlani;
let birimler = [], birim = null, form = null, konu = "0", alt = "0", istek = 0, girisBekliyor = false, gonderiliyor = false;
dilDegisince(() => { if (!gonderiliyor) kok = null; });
const ekDegerler = new Map(); // ek alanın adı -> değerini okuyan işlev

export function yardimGorunumu() {
  if (kok) { if (!gonderiliyor) biletleriYenile(); return kok; }
  formKutu = h("section.kart.talep");
  biletKutu = h("section.kart.biletler");
  kok = h("div.ikili", formKutu, biletKutu);
  baslat();
  return kok;
}
function baslat() { formuBaslat(); biletleriYenile(); }

// Kullanıcı diğer sekmede giriş yapıp dönünce kendiliğinden yeniden dener.
addEventListener("focus", () => {
  if (!girisBekliyor || !kok?.isConnected) return;
  girisBekliyor = false;
  biletleriYenile();
  if (!gonderDugme) formuBaslat();
  else if (form) uyari.textContent = ""; // form dolu duruyor, yalnız gönderilecek
  else if (birim) yukle(async () => { birim.no ??= await birimNumarasi(birim); return formAl(birim.no, konu, alt); });
});

function hataKutusu(hata, tekrar) {
  const kapali = hata instanceof OturumKapali;
  girisBekliyor ||= kapali;
  return h("div.bosDurum", h("h3", kapali ? cv("İTÜ Yardım'a giriş yapman gerekiyor") : cv("İTÜ Yardım okunamadı")),
    h("p", kapali ? cv("Giriş yeni sekmede açılır. Buraya dönünce kaldığın yerden devam eder.") : hata.message),
    h("div.dugmeler", kapali && h("a.ana", { href: YARDIM_GIRIS, target: "_blank" }, cv("Giriş yap")), h("button.ikincil", { type: "button", onclick: tekrar }, cv("Tekrar dene"))));
}

// ---- Yeni talep ----
const secenek = (no, ad) => h("option", { value: no }, ad);
const alan = (id, etiket, girdi, not) => h("div.formAlan", h("label", { for: id }, etiket), girdi, not && h("small", not));
function dosyaSecici(id, degisti) {
  const adlar = h("small");
  const girdi = h("input", { type: "file", id, multiple: true, onchange: () => { ciz(); degisti?.(); } });
  const ciz = () => (adlar.textContent = [...girdi.files].map((d) => d.name).join(", ") || cv("En fazla 10 MB"));
  ciz();
  return { girdi, el: h("div.dosyaSec", girdi, h("label.ikincil", { for: id }, ikon("ek"), cv("Dosya seç")), adlar) };
}

async function formuBaslat() {
  formKutu.replaceChildren(h("header", h("h2", cv("Yeni talep"))), h("div.iskelet", h("i"), h("i"), h("i")));
  try {
    birimler = await birimleriAl();
    if (!birimler.length) throw new Error(cv("Birim listesi boş geldi."));
  } catch (hata) {
    return formKutu.replaceChildren(h("header", h("h2", cv("Yeni talep"))), hataKutusu(hata, formuBaslat));
  }
  secimler = h("div.formAlanlar");
  ekler = h("div.formAlanlar");
  baslik = h("input", { id: "talepBaslik", maxlength: 200, autocomplete: "off" });
  aciklama = h("textarea", { id: "talepAciklama", rows: 7 });
  dosyaAlani = dosyaSecici("talepDosya");
  uyari = h("p.yazBilgi", { role: "status" });
  gonderDugme = h("button.ana", ikon("gonder"), cv("Talebi gönder"));
  const birimSecimi = h("select", { id: "talepBirim", onchange: (e) => birimSec(birimler[e.target.value]) }, secenek("", cv("Birim seç")), birimler.map((b, i) => secenek(i, b.ad)));
  const sik = SIK.map((s) => birimler.findIndex((b) => b.ad.includes(s))).filter((i) => i >= 0);
  formKutu.replaceChildren(h("header", h("h2", cv("Yeni talep"))),
    h("form", { onsubmit: yolla, novalidate: true },
      alan("talepBirim", cv("Birim"), birimSecimi),
      h("div.sik", sik.map((i) => h("button", { type: "button", onclick: () => { birimSecimi.value = i; birimSec(birimler[i]); } }, birimler[i].ad))),
      secimler, ekler,
      alan("talepBaslik", cv("Başlık"), baslik), alan("talepAciklama", cv("Açıklama"), aciklama),
      alan("talepDosya", cv("Ek dosya (isteğe bağlı)"), dosyaAlani.el),
      h("footer", gonderDugme, uyari)));
  birim = form = null;
  durumla();
}

function durumla() { gonderDugme.setAttribute("aria-busy", String(gonderiliyor)); gonderDugme.disabled = gonderiliyor || !form || konu === "0" || (!!form.altKonular?.length && alt === "0") || form.taninmayan; }

async function birimSec(b) {
  birim = b ?? null;
  konu = alt = "0";
  form = null;
  secimler.replaceChildren();
  ekler.replaceChildren();
  durumla();
  if (!b) return;
  await yukle(async () => { b.no ??= await birimNumarasi(b); return formAl(b.no); });
}

async function yukle(getir) {
  const no = ++istek;
  uyari.textContent = cv("Yükleniyor…");
  form = null;
  durumla();
  try {
    const sonuc = await getir();
    if (no !== istek) return;
    form = sonuc;
    uyari.textContent = "";
    alanlariCiz();
  } catch (hata) {
    if (no !== istek) return;
    if (hata instanceof OturumKapali) {
      girisBekliyor = true;
      uyari.replaceChildren(dis(YARDIM_GIRIS, cv("İTÜ Yardım'a giriş yap")), cv(", sonra buraya dön. Yazdıkların duruyor."));
    } else uyari.textContent = hata.message;
  }
  durumla();
}

function alanlariCiz() {
  const secici = (id, etiket, liste, secili, degis) => alan(id, etiket, (() => {
    const s = h("select", { id, onchange: (e) => degis(e.target.value) }, secenek("0", cv("Seç")), liste.map((k) => secenek(k.no, k.ad)));
    s.value = secili;
    return s;
  })());
  const odak = document.activeElement?.id;
  secimler.replaceChildren(
    secici("talepKonu", cv("Konu"), form.konular, konu, (v) => { konu = v; alt = "0"; yukle(() => formAl(birim.no, konu)); }),
    ...(konu !== "0" && form.altKonular?.length ? [secici("talepAlt", cv("Alt konu"), form.altKonular, alt, (v) => { alt = v; yukle(() => formAl(birim.no, konu, alt)); })] : []));
  if (["talepKonu", "talepAlt"].includes(odak)) document.getElementById(odak)?.focus();
  ekler.replaceChildren(...form.ekAlanlar.map((a, i) => {
    const id = `talepEk${i}`, etiket = a.zorunlu ? a.etiket : cv`${a.etiket} (isteğe bağlı)`;
    if (a.tur === "dosya") {
      const d = dosyaSecici(id);
      ekDegerler.set(a.ad, () => [...d.girdi.files]);
      return alan(id, etiket, d.el);
    }
    const girdi = a.tur === "secim" ? h("select", { id }, a.secenekler.map((s) => secenek(s.no, s.ad))) : h(a.tur === "uzun" ? "textarea" : "input", { id, autocomplete: "off" });
    ekDegerler.set(a.ad, () => girdi.value.trim());
    return alan(id, etiket, girdi);
  }), ...(form.taninmayan ? [h("p.uyari", cv("Bu konunun formunda panelin tanımadığı bir alan var. "), dis(`${YARDIM}/${form.adres}`, cv("Talebi İTÜ Yardım'da aç")))] : []));
}

async function yolla(e) {
  e.preventDefault();
  if (gonderDugme.disabled) return;
  const ek = new Map(form.ekAlanlar.map((a) => [a.ad, ekDegerler.get(a.ad)()]));
  const dosyalar = [...dosyaAlani.girdi.files];
  const el = (id) => document.getElementById(id);
  const hata = (metin, idler) => { uyari.textContent = metin; hataliAlanlar(idler.map(el).filter(Boolean)); };
  // Eksiklerin hepsi birden işaretlenir; yazılanlar yerinde kalır.
  const eksikler = [...form.ekAlanlar.map((a, i) => a.zorunlu && !ek.get(a.ad).length && [a.etiket, `talepEk${i}`]),
    !baslik.value.trim() && [cv("Başlık"), "talepBaslik"], !aciklama.value.trim() && [cv("Açıklama"), "talepAciklama"]].filter(Boolean);
  if (eksikler.length) return hata(cv`Eksik: ${eksikler.map(([ad]) => ad).join(", ")}.`, eksikler.map(([, id]) => id));
  const isaretli = [["talepBaslik", baslik.value], ["talepAciklama", aciklama.value], ...form.ekAlanlar.map((a, i) => [`talepEk${i}`, ek.get(a.ad)])].filter(([, d]) => typeof d === "string" && /[<>]/.test(d));
  if (isaretli.length) return hata(cv("İTÜ Yardım < ve > işaretlerini kabul etmiyor. Onları kaldır."), isaretli.map(([id]) => id));
  const buyuk = (l) => l.reduce((t, d) => t + d.size, 0) > EN_BUYUK;
  const agir = [buyuk(dosyalar) && "talepDosya", ...form.ekAlanlar.map((a, i) => Array.isArray(ek.get(a.ad)) && buyuk(ek.get(a.ad)) && `talepEk${i}`)].filter(Boolean);
  if (agir.length) return hata(cv("Dosyalar en fazla 10 MB olabilir."), agir);

  gonderiliyor = true;
  durumla();
  uyari.textContent = cv("Gönderiliyor…");
  try {
    const bilet = await talepGonder(form, { konu, alt, baslik: baslik.value.trim(), aciklama: aciklama.value, dosyalar, ek });
    tost(cv`Talebin açıldı. Bilet no ${bilet.no}`);
    gonderiliyor = false;
    formuBaslat();
  } catch (sorun) {
    gonderiliyor = false;
    if (sorun instanceof OturumKapali) {
      girisBekliyor = true;
      uyari.replaceChildren(dis(YARDIM_GIRIS, cv("İTÜ Yardım'a giriş yap")), cv(", sonra tekrar gönder. Yazdıkların duruyor."));
    } else uyari.textContent = sorun.message;
    durumla();
  }
  biletleriYenile();
}

// ---- Biletler ----
export async function biletleriYenile() {
  const ust = h("header", h("h2", cv("Taleplerim")), dis(`${YARDIM}/Biletlerim.aspx`, cv("İTÜ Yardım")));
  if (!biletKutu.children.length) biletKutu.replaceChildren(ust, h("div.iskelet", h("i"), h("i"), h("i")));
  try {
    const liste = await biletleriAl();
    biletKutu.replaceChildren(ust, liste.length ? h("ul", liste.map((b) => h("li", h("button", { type: "button", onclick: () => biletAc(b) },
      h("b", b.konu || cv("(başlıksız)")), h("span.durum", b.durum), h("small", cv`No ${b.no}`), b.son && h("time", yakinlik(b.son))))))
      : h("p.bosluk", cv("Henüz açtığın bir talep yok.")));
  } catch (hata) {
    biletKutu.replaceChildren(ust, hataKutusu(hata, () => { biletKutu.replaceChildren(); biletleriYenile(); }));
  }
}

async function biletAc(b) {
  const kutu = document.getElementById("ayrinti");
  const ic = h("div.biletIc", h("div.iskelet", h("i"), h("i")));
  kutu.replaceChildren(h("header.biletUst", h("div", h("small", cv`Bilet ${b.no}, ${b.durum}`), h("h2", b.konu)),
    h("button.simge", { type: "button", "aria-label": cv("Kapat"), onclick: () => kutu.close() }, ikon("kapat"))), ic);
  kutu.showModal();
  try {
    const d = await biletOku(b.no);
    const saatli = (t) => t && `${bicim(t, { day: "numeric", month: "long", year: "numeric" })} ${t.toLocaleTimeString(YEREL, { hour: "2-digit", minute: "2-digit" })}`;
    ic.replaceChildren(
      h("dl", d.bilgiler.filter(([ad]) => !/^(Bilet No|Durum)/.test(ad)).map(([ad, deger]) => h("div", h("dt", ad), h("dd", deger)))),
      h("ol.mesajlar", d.mesajlar.map((m) => h("li", h("header", h("b", m.kim), h("time", saatli(m.zaman) ?? "")), h("p", baglantili(m.metin))))),
      h("div.dugmeler", dis(biletAdresi(b.no), cv("Yanıtlamak için İTÜ Yardım'da aç"), ikon("dis"))));
  } catch (hata) {
    ic.replaceChildren(hataKutusu(hata, () => { kutu.close(); biletAc(b); }));
  }
}
