// Panel içi mail ortamı: klasörler, liste, okuma ve sağ altta açılan yazma penceresi.
import { h, ikon, dis, tost, yakinlik, yazSayi } from "./arac.js";
import { kutulariAl, listele, oku, rehberAra, OturumKapali, GELEN_KUTUSU, WEBMAIL } from "./mail.js";
import { formHazirla, gonder, ekYukle, ekSil } from "./gonder.js";
import { baglantilariTut } from "./ortam.js";

const ADLAR = { INBOX: ["Gelen kutusu", "gelen"], Drafts: ["Taslaklar", "yaz"], Sent: ["Gönderilenler", "gonder"], Trash: ["Çöp kutusu", "cop"] };
const kutuAdi = (id) => ADLAR[id]?.[0] ?? durum.kutular.find((k) => k.id === id)?.ad ?? id;
const durum = { kutu: "INBOX", sayfa: 1, ara: "", mailler: null, toplam: 0, sayfaSayisi: 1, kutular: [], acik: null, istek: 0 };
const kisiler = new Map(); // adres -> ad, alıcı önerileri için
let kok, listeEl, okumaEl, rayEl;

// Webmail'in dili İngilizce olabilir: "Today 10:12", "Mon 17:28", "2026-12-18 14:56"
const GUN = { Today: "Bugün", Mon: "Pzt", Tue: "Sal", Wed: "Çar", Thu: "Per", Fri: "Cum", Sat: "Cmt", Sun: "Paz" };
function kisaTarih(t) {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d))?/.exec(t);
  if (m) return yakinlik(new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)));
  const y = /^([A-Z][a-z]+) (\d{1,2}):(\d\d)$/.exec(t);
  if (y && y[1] in GUN) { // "Today 10:12" ya da haftanın günü: en son o güne geri sayılır
    const d = new Date();
    if (y[1] !== "Today") d.setDate(d.getDate() - ((d.getDay() - Object.keys(GUN).indexOf(y[1]) % 7 + 6) % 7 + 1));
    d.setHours(+y[2], +y[3], 0, 0);
    return yakinlik(d);
  }
  return t.replace(/^[A-Z][a-z]+/, (g) => GUN[g] ?? g);
}
const harf = (ad) => (ad.replace(/[^\p{L}]/gu, "")[0] ?? "?").toLocaleUpperCase("tr");
const ton = (metin) => [...metin].reduce((t, c) => (t * 31 + c.codePointAt(0)) % 360, 7);
const kisiEkle = (ad, adres) => adres?.includes("@") && kisiler.set(adres.toLowerCase(), ad && ad !== adres ? ad : kisiler.get(adres.toLowerCase()) ?? "");

export function postaGorunumu(uid) {
  if (!kok) {
    rayEl = h("nav.klasorler", { "aria-label": "Mail klasörleri" });
    listeEl = h("section.mailListe", { "aria-label": "Mailler" });
    okumaEl = h("article.okuma", { "aria-live": "polite" });
    const arama = h("form.mailAra", { role: "search", onsubmit: (e) => { e.preventDefault(); listeAc({ ara: girdi.value.trim() }); } });
    const girdi = h("input", { type: "search", id: "mailArama", placeholder: "Maillerde ara", "aria-label": "Maillerde ara",
      oninput: (e) => { if (!e.target.value && durum.ara) listeAc({ ara: "" }); } });
    arama.append(ikon("ara"), girdi);
    kok = h("div.posta",
      h("div.mailYan", h("button.ana", { type: "button", onclick: () => yazmaAc() }, ikon("yaz"), "Yeni mail"), rayEl),
      h("div.mailOrta", arama, listeEl), okumaEl);
    rayCiz();
    okumaBos();
    baslat(uid);
  } else if (uid && durum.acik !== uid) mailAc(uid);
  else if (!uid) { durum.acik = null; okumaBos(); listeCiz(); }
  kok.classList.toggle("okuyor", !!uid);
  return kok;
}

async function baslat(uid) {
  try {
    listeEl.replaceChildren(iskelet());
    durum.kutular = await kutulariAl();
    rayCiz();
    await listeAc({});
    if (uid) mailAc(uid);
  } catch (hata) {
    hataGoster(listeEl, hata, () => baslat(uid));
  }
}

export const postaYenile = () => kok && listeAc({ sayfa: durum.sayfa });

function rayCiz() {
  const bilinen = ["INBOX", "Sent", "Drafts", "Trash"];
  const digerleri = durum.kutular.filter((k) => !bilinen.includes(k.id));
  const dugme = (id, simge) => h("button", {
    type: "button", "aria-current": id === durum.kutu ? "true" : null,
    onclick: () => { location.hash = "#posta"; listeAc({ kutu: id, ara: "" }); },
  }, ikon(simge), h("span", kutuAdi(id)));
  rayEl.replaceChildren(...bilinen.map((id) => dugme(id, ADLAR[id][1])),
    ...(digerleri.length ? [h("details", { open: digerleri.some((k) => k.id === durum.kutu) }, h("summary", "Diğer klasörler"), digerleri.map((k) => dugme(k.id, "klasor")))] : []));
}

const iskelet = () => h("div.iskelet", { "aria-label": "Yükleniyor" }, Array.from({ length: 9 }, () => h("i")));

function hataGoster(yer, hata, tekrar) {
  const kapali = hata instanceof OturumKapali;
  yer.replaceChildren(h("div.bosDurum",
    h("h3", kapali ? "Webmail oturumu kapalı" : "Mailler okunamadı"),
    h("p", kapali ? "Webmail ayrı giriş istiyor. Yeni sekmede giriş yap, sonra buraya dön." : hata.message),
    h("div.dugmeler", kapali && h("a.ana", { href: GELEN_KUTUSU, target: "_blank" }, "Webmail'e giriş yap"),
      h("button.ikincil", { type: "button", onclick: tekrar }, "Tekrar dene"))));
}

async function listeAc(yeni) {
  Object.assign(durum, { sayfa: 1 }, yeni);
  if ("kutu" in yeni) { durum.acik = null; okumaBos(); document.getElementById("mailArama").value = ""; }
  rayCiz();
  const istek = ++durum.istek;
  listeEl.replaceChildren(iskelet());
  try {
    const sonuc = await listele(durum);
    if (istek !== durum.istek) return; // bu arada başka klasöre geçildi
    Object.assign(durum, sonuc);
    durum.mailler.forEach((m) => kisiEkle(m.gonderen, m.adres));
    listeCiz();
  } catch (hata) {
    if (istek === durum.istek) hataGoster(listeEl, hata, () => listeAc({ sayfa: durum.sayfa }));
  }
}

function listeCiz() {
  if (!durum.mailler) return;
  const { sayfa, sayfaSayisi, toplam, ara } = durum;
  const sayfaDugmesi = (ad, simge, hedef) => h("button.simge", {
    type: "button", "aria-label": ad, title: ad, disabled: hedef < 1 || hedef > sayfaSayisi, onclick: () => listeAc({ sayfa: hedef }),
  }, ikon(simge));
  listeEl.replaceChildren(
    h("header", h("h2", ara ? `“${ara}” için sonuçlar` : kutuAdi(durum.kutu)),
      h("span", toplam ? `${toplam} mail` : ""),
      sayfaSayisi > 1 && h("div.sayfalar", sayfaDugmesi("Daha yeni", "sol", sayfa - 1), sayfaDugmesi("Daha eski", "sag", sayfa + 1))),
    durum.mailler.length ? h("ul", durum.mailler.map((m) => h("li", h(`a.mail${m.okundu ? "" : ".okunmamis"}`, {
      href: `#posta/${m.uid}`, "aria-current": m.uid === durum.acik ? "true" : null,
    }, h("i.yuz", { stil: { "--ton": ton(m.adres || m.gonderen) }, "aria-hidden": "true" }, harf(m.gonderen || "?")),
      h("span.kim", m.gonderen || "(gönderen yok)"), h("time", { title: m.tarih }, kisaTarih(m.tarih)), h("span.konu", m.konu || "(konusuz)")))))
      : h("div.bosDurum", h("h3", ara ? "Sonuç yok" : "Bu klasör boş"), ara && h("p", "Konu, gönderen ve alıcıda arandı.")));
}

function okumaBos() {
  okumaEl.replaceChildren(h("div.bosDurum", ikon("posta"), h("h3", "Okumak için bir mail seç")));
}

async function mailAc(uid) {
  durum.acik = uid;
  const kutu = durum.kutu, satir = durum.mailler?.find((m) => m.uid === uid);
  listeCiz();
  okumaEl.replaceChildren(h("a.geri", { href: "#posta" }, ikon("sol"), "Listeye dön"), iskelet());
  try {
    const m = await oku(uid, kutu);
    if (durum.acik !== uid) return;
    if (satir) satir.okundu = true;
    listeCiz();
    for (const k of [m.kimden, ...m.kime, ...m.cc]) if (k) kisiEkle(k.ad, k.adres);
    const eylem = (ad, simge, tur) => h("button.ikincil", { type: "button", onclick: () => yazmaAc({ uid, kutu, tur }) }, ikon(simge), ad);
    const adlar = (l) => l.map((k) => k.ad || k.adres).join(", ");
    okumaEl.replaceChildren(...[
      h("a.geri", { href: "#posta" }, ikon("sol"), "Listeye dön"),
      h("h2", m.konu || satir?.konu || "(konusuz)"),
      h("div.kunye", h("i.yuz", { stil: { "--ton": ton(m.kimden?.adres || m.kimden?.ad || "") }, "aria-hidden": "true" }, harf(m.kimden?.ad ?? "?")),
        h("div", h("b", m.kimden?.ad ?? ""), m.kimden?.adres && m.kimden.adres !== m.kimden.ad && h("span", ` ${m.kimden.adres}`),
          h("p", `Kime: ${adlar(m.kime) || "(belirtilmemiş)"}`), m.cc.length > 0 && h("p", `CC: ${adlar(m.cc)}`)),
        h("time", m.tarih)),
      h("div.dugmeler", eylem("Yanıtla", "yanit", "yanit"), eylem("Tümünü yanıtla", "hepsi", "hepsi"), eylem("İlet", "ilet", "ilet")),
      m.ekler.length > 0 && h("div.ekler", m.ekler.map((e) => dis(e.url, ikon("ek"), h("span", e.ad), e.boyut && h("small", e.boyut)))),
      m.resimEngelli && h("p.uyari", "Gizliliğin için dış resimler yüklenmedi. ",
        dis(`${WEBMAIL}/?${new URLSearchParams({ _task: "mail", _action: "show", _uid: uid, _mbox: kutu })}`, "Webmail'de aç")),
      govdeCercevesi(m.govde)].filter(Boolean));
    okumaEl.scrollTop = 0;
  } catch (hata) {
    if (durum.acik === uid) hataGoster(okumaEl, hata, () => mailAc(uid));
  }
}

// Mail gövdesi yabancı HTML'dir: betik çalıştıramayan, dışarıdan bir şey yükleyemeyen bir çerçevede gösterilir.
function govdeCercevesi(govde) {
  const cerceve = h("iframe.govde", { title: "Mail içeriği", sandbox: "allow-same-origin allow-popups allow-popups-to-escape-sandbox" });
  cerceve.srcdoc = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: ${WEBMAIL}">
<base href="${WEBMAIL}/" target="_blank">
<style>html{color-scheme:light}body{margin:0;padding:20px;background:#fff;color:#1b1f1e;font:15px/1.6 "Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}pre,.pre{white-space:pre-wrap;font:inherit;margin:0}blockquote{margin:12px 0;padding-left:12px;border-left:2px solid #c9d2d0;color:#52605d}a{color:#0b6470}</style>${govde}`;
  cerceve.addEventListener("load", () => {
    const olc = () => (cerceve.style.height = `${cerceve.contentDocument.documentElement.scrollHeight + 2}px`);
    olc();
    new ResizeObserver(olc).observe(cerceve.contentDocument.body);
    baglantilariTut(cerceve.contentDocument);
  });
  return cerceve;
}

// ---- Yazma penceresi ----
const ADRES = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

// "Ad Soyad <a@b.c>, d@e.f" -> [{ad, adres}]
export function adresleriAyir(metin) {
  const parcalar = metin.match(/(?:"[^"]*"|<[^>]*>|[^,;\n"<])+/g) ?? [];
  return parcalar.map((p) => p.trim()).filter(Boolean).flatMap((p) => {
    const m = /^(.*?)<([^>]*)>$/.exec(p);
    if (m) return [{ ad: m[1].trim().replace(/^"|"$/g, ""), adres: m[2].trim() }];
    // Boşlukla ayrılmış çıplak adresler
    const kelimeler = p.split(/\s+/);
    return kelimeler.every((k) => k.includes("@")) ? kelimeler.map((adres) => ({ ad: "", adres })) : [{ ad: "", adres: p }];
  });
}

const sade = (t) => t.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/\p{M}/gu, "");
// Yazılan her kelime ad ya da adreste geçmeli; Türkçe harf farkı aranmaz.
function yazisilanlar(metin) {
  const kelimeler = sade(metin).split(/\s+/).filter(Boolean);
  return [...kisiler].filter(([adres, ad]) => { const t = sade(`${ad} ${adres}`); return kelimeler.every((k) => t.includes(k)); }).slice(0, 5).map(([adres, ad]) => ({ adres, ad }));
}

function kisiAlani(id, etiket, degisti) {
  let liste = [], oneriler = [], secili = -1, istek = 0, sayac;
  const girdi = h("input", { id, autocomplete: "off", role: "combobox", "aria-autocomplete": "list", "aria-expanded": "false", "aria-controls": `${id}Oneri` });
  const kutu = h("ul.oneriler", { id: `${id}Oneri`, role: "listbox", "aria-label": `${etiket} önerileri`, hidden: true });
  const oneriKapat = () => { istek++; clearTimeout(sayac); oneriler = []; secili = -1; kutu.hidden = true; girdi.setAttribute("aria-expanded", "false"); girdi.removeAttribute("aria-activedescendant"); };
  const isaretle = (n) => {
    secili = n;
    [...kutu.children].forEach((e, i) => e.setAttribute("aria-selected", String(i === n)));
    kutu.children[n]?.scrollIntoView({ block: "nearest" });
    if (n >= 0) girdi.setAttribute("aria-activedescendant", `${id}Oneri${n}`); else girdi.removeAttribute("aria-activedescendant");
  };
  const sec = (k) => { oneriKapat(); girdi.value = `${k.ad ? `"${k.ad.replace(/["\\]/g, "")}" ` : ""}<${k.adres}>`; isle(); girdi.focus(); };
  const goster = (kisi) => {
    const onceki = oneriler[secili]?.adres;
    oneriler = kisi.filter((k, i) => kisi.findIndex((x) => x.adres.toLowerCase() === k.adres.toLowerCase()) === i && !liste.some((x) => x.adres.toLowerCase() === k.adres.toLowerCase()));
    kutu.replaceChildren(...oneriler.map((k, i) => h("li", { id: `${id}Oneri${i}`, role: "option", onmousedown: (e) => { e.preventDefault(); sec(k); } }, h("b", k.ad || k.adres), k.ad && h("small", k.adres))));
    kutu.hidden = !oneriler.length;
    girdi.setAttribute("aria-expanded", String(!!oneriler.length));
    isaretle(oneriler.length ? Math.max(0, oneriler.findIndex((k) => k.adres === onceki)) : -1);
  };
  const oner = () => {
    const metin = girdi.value.trim(), benim = ++istek;
    clearTimeout(sayac);
    if (metin.length < 2) return oneriKapat();
    const bilinen = yazisilanlar(metin);
    goster(bilinen);
    if (metin.length < 3) return;
    sayac = setTimeout(async () => {
      // Rehbere ulaşılamazsa yazışılan kişiler önerilmeye devam eder.
      const rehber = await rehberAra(metin).catch(() => []);
      if (benim === istek && document.activeElement === girdi) goster([...bilinen, ...rehber]);
    }, 220);
  };
  const cipler = h("div.cipler", girdi);
  const el = h("div.alan", h("label", { for: id }, etiket), cipler, kutu);
  const ciz = () => {
    cipler.replaceChildren(...liste.map((k, i) => h(`span.kisi${ADRES.test(k.adres) ? "" : ".hatali"}`, { title: ADRES.test(k.adres) ? k.adres : "Geçerli bir adres değil" },
      k.ad || k.adres, h("button", { type: "button", "aria-label": `${k.adres} adresini kaldır`, onclick: () => { liste.splice(i, 1); ciz(); degisti(); girdi.focus(); } }, ikon("kapat")))), girdi);
  };
  const isle = () => {
    const yeni = adresleriAyir(girdi.value);
    girdi.value = "";
    if (!yeni.length) return;
    for (const k of yeni) if (!liste.some((x) => x.adres.toLowerCase() === k.adres.toLowerCase())) liste.push({ ...k, ad: k.ad || kisiler.get(k.adres.toLowerCase()) || "" });
    ciz();
    degisti();
  };
  girdi.addEventListener("keydown", (e) => {
    if (oneriler.length && !e.isComposing) {
      const yon = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (yon) { e.preventDefault(); return isaretle((secili + yon + oneriler.length) % oneriler.length); }
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return oneriKapat(); }
      // Tam adres yazıldıysa öneri onun yerine geçmez.
      if ((e.key === "Enter" || e.key === "Tab") && !e.ctrlKey && !e.shiftKey && secili >= 0 && !ADRES.test(girdi.value.trim())) { e.preventDefault(); return sec(oneriler[secili]); }
    }
    if ((e.key === "Enter" || e.key === "," || e.key === ";") && !e.ctrlKey) { e.preventDefault(); oneriKapat(); isle(); girdi.focus(); }
    else if (e.key === "Backspace" && !girdi.value && liste.length) { liste.pop(); ciz(); degisti(); girdi.focus(); }
  });
  girdi.addEventListener("input", (e) => {
    // Virgülle bitirilmiş ya da yapıştırılmış bir liste
    if (e.inputType === "insertReplacementText" || !e.inputType || /[,;\n]/.test(girdi.value)) { oneriKapat(); isle(); girdi.focus(); } else oner();
  });
  girdi.addEventListener("blur", () => { oneriKapat(); isle(); });
  cipler.addEventListener("click", (e) => e.target === cipler && girdi.focus());
  return {
    el, girdi, isle,
    yaz: (metin) => { liste = []; girdi.value = metin ?? ""; isle(); ciz(); },
    metin: () => liste.map((k) => (k.ad ? `"${k.ad.replace(/["\\]/g, "")}" <${k.adres}>` : k.adres)).join(", "),
    liste: () => liste,
  };
}

let pencere = null;
const BASLIK = { yanit: "Yanıtla", hepsi: "Tümünü yanıtla", ilet: "İlet" };

// alici: { kime, ad } ile açılırsa o kişiye hazır bir taslak kurulur; hiçbir şey kendiliğinden gönderilmez.
async function yazmaAc({ uid, kutu, tur, alici } = {}) {
  if (pencere) {
    pencere.el.classList.remove("kucuk");
    if (pencere.dolu() && !confirm("Yazdığın mail duruyor. Onu bırakıp yenisini açmak istiyor musun?")) return pencere.odak();
    pencere.kapat();
  }
  let { mailTaslak } = uid ? {} : await chrome.storage.local.get("mailTaslak"), selam = false;
  if (alici && !mailTaslak?.kime?.includes(alici.adres) && (!mailTaslak || confirm("Yarım kalan bir mail taslağın var. Onu silip bu kişiye yeni mail açılsın mı?"))) {
    selam = true;
    mailTaslak = { kime: alici.kime, konu: alici.konu, metin: `Sayın Hocam,\n\n\n\nSaygılarımla,\n${alici.ad}` };
  }
  let alanlar = null, taslakSure, bitti = false, degisti = false;

  const kaydet = () => {
    degisti = true;
    clearTimeout(taslakSure);
    // Yanıtlar webmail'deki maile bağlı olduğu için yalnız yeni mailler saklanır.
    if (!uid) taslakSure = setTimeout(() => !bitti && chrome.storage.local.set({ mailTaslak: { kime: kime.metin(), cc: cc.metin(), bcc: bcc.metin(), konu: konu.value, metin: metin.value } }), 500);
  };
  const kime = kisiAlani("kime", "Kime", kaydet), cc = kisiAlani("cc", "CC", kaydet), bcc = kisiAlani("bcc", "BCC", kaydet);
  const konu = h("input", { id: "konu", oninput: kaydet, autocomplete: "off" });
  const metin = h("textarea", { id: "metin", "aria-label": "Mesaj", oninput: kaydet, placeholder: "Mesajını yaz" });
  const bilgi = h("p.yazBilgi", { role: "status" }, "Hazırlanıyor…");
  const gonderDugme = h("button.ana", { disabled: true }, ikon("gonder"), "Gönder");
  // Ekler: { ad, no: webmail'deki numara, dosya, durum: "yukleniyor" | "tamam" | "hata" }
  let ekler = [], enBuyuk = Infinity, sira = Promise.resolve();
  const ekListe = h("ul.yazEkler", { "aria-label": "Ekler" });
  const mb = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${yazSayi(b / 1048576, 1)} MB`);
  const eklerCiz = () => {
    ekListe.replaceChildren(...ekler.map((e) => h(`li.${e.durum}`, ikon("dosya"), h("span", e.ad),
      h("small", { tamam: e.dosya ? mb(e.dosya.size) : "", yukleniyor: "Yükleniyor…", hata: e.hata }[e.durum]),
      e.durum === "hata" && e.dosya.size <= enBuyuk && h("button.metinDugme", { type: "button", onclick: () => tekrarYukle(e) }, "Tekrar dene"),
      h("button.simge", { type: "button", "aria-label": `${e.ad} dosyasını kaldır`, title: "Kaldır", onclick: () => ekKaldir(e) }, ikon("kapat")))));
    const toplam = ekler.reduce((t, e) => t + (e.durum === "hata" ? 0 : e.dosya?.size ?? 0), 0);
    // Ekler yolda üçte bir büyür: 18 MB'lık dosya 25 MB'lık mail olur.
    if (toplam > 18 * 1048576) ekListe.append(h("li.uyari", `Toplam ${mb(toplam)}. Gmail gibi servisler bu kadar büyük maili geri çevirebilir, Drive bağlantısı daha güvenli.`));
    ekListe.hidden = !ekler.length;
  };
  // Webmail aynı taslağa sırayla yüklenmesini ister.
  const yukle = (e) => {
    Object.assign(e, { durum: "yukleniyor", no: null, hata: "" });
    eklerCiz();
    return (sira = sira.then(async () => {
      if (bitti || !ekler.includes(e)) return;
      try {
        if (!alanlar) throw new OturumKapali();
        const form = alanlar, no = await ekYukle(form, e.dosya);
        // Yüklenirken kaldırıldıysa taslakta da kalmasın.
        if (!ekler.includes(e)) await ekSil(form, no);
        else Object.assign(e, { durum: "tamam", no });
      } catch (hata) {
        Object.assign(e, { durum: "hata", hata: hata instanceof OturumKapali ? "Webmail oturumu kapalı" : hata.message });
        if (hata instanceof OturumKapali) { alanlar = null; kapaliUyarisi(); }
      }
      eklerCiz();
    }));
  };
  // Oturum kapanmışsa yeni taslak açılır ve bütün dosyalar ona yüklenir.
  const tekrarYukle = async (e) => {
    if (alanlar) return yukle(e);
    try { await hazirla(false); bilgi.textContent = ""; } catch (hata) { hata instanceof OturumKapali ? kapaliUyarisi() : (bilgi.textContent = hata.message); }
  };
  const ekEkle = (dosyalar) => {
    for (const dosya of dosyalar) {
      const e = { ad: dosya.name, dosya, durum: "hata" };
      ekler.push(e);
      degisti = true;
      if (dosya.size > enBuyuk) e.hata = `En fazla ${mb(enBuyuk)} olabilir`;
      else if (alanlar) yukle(e);
      else e.durum = "yukleniyor"; // form hazır olunca yüklenir
    }
    eklerCiz();
  };
  async function ekKaldir(e) {
    try {
      if (e.no && alanlar) await ekSil(alanlar, e.no);
    } catch (hata) {
      if (!(hata instanceof OturumKapali)) return (bilgi.textContent = `${e.ad} kaldırılamadı: ${hata.message}`);
      alanlar = null; // yeni girişte yeni taslak açılır, bu ek ona eklenmez
      kapaliUyarisi();
    }
    ekler = ekler.filter((x) => x !== e);
    eklerCiz();
  }
  const ekGirdi = h("input", { type: "file", multiple: true, hidden: true, onchange: () => { ekEkle(ekGirdi.files); ekGirdi.value = ""; } });
  const acDugme = (ad, alan) => h("button.metinDugme", { type: "button", onclick: (e) => { alan.el.hidden = false; e.currentTarget.hidden = true; alan.girdi.focus(); } }, ad);
  const ccAc = acDugme("CC", cc), bccAc = acDugme("BCC", bcc);
  cc.el.hidden = bcc.el.hidden = true;
  kime.el.append(h("span.ccler", ccAc, bccAc));

  const kapat = () => { bitti = true; clearTimeout(taslakSure); el.remove(); pencere = null; };
  const form = h("form", { onsubmit: yolla }, kime.el, cc.el, bcc.el, h("div.alan", h("label", { for: "konu" }, "Konu"), konu), metin, ekListe,
    h("footer", gonderDugme, h("button.simge", { type: "button", title: "Dosya ekle", "aria-label": "Dosya ekle", onclick: () => ekGirdi.click() }, ikon("ek")), ekGirdi, bilgi,
      h("button.simge", { type: "button", title: "Sil ve kapat", "aria-label": "Yazdığını sil ve kapat", onclick: () => {
        if (degisti && !confirm("Yazdığın mail silinsin mi?")) return;
        if (!uid) chrome.storage.local.remove("mailTaslak");
        kapat();
      } }, ikon("cop"))));
  const el = h("section.yazma", { role: "dialog", "aria-label": uid ? BASLIK[tur] : "Yeni mail" },
    h("header", h("b", uid ? BASLIK[tur] : "Yeni mail"),
      h("button.simge", { type: "button", title: "Küçült", "aria-label": "Küçült", onclick: () => el.classList.toggle("kucuk") }, ikon("kucult")),
      h("button.simge", { type: "button", title: uid ? "Kapat" : "Kapat, taslak panelde kalır", "aria-label": "Kapat", onclick: () => {
        if (uid && degisti && !confirm("Yazdığın yanıt silinsin mi?")) return;
        if (!uid && degisti) { chrome.storage.local.set({ mailTaslak: { kime: kime.metin(), cc: cc.metin(), bcc: bcc.metin(), konu: konu.value, metin: metin.value } }); tost(ekler.length ? "Yazdıkların saklandı, dosyaları yeniden eklemen gerekecek." : "Taslak saklandı. Yeni mail'e basınca geri gelir."); }
        kapat();
      } }, ikon("kapat"))), form);
  el.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  el.addEventListener("dragover", (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); el.classList.add("birak"); } });
  el.addEventListener("dragleave", (e) => { if (!el.contains(e.relatedTarget)) el.classList.remove("birak"); });
  el.addEventListener("drop", (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); el.classList.remove("birak"); ekEkle(e.dataTransfer.files); } });
  el.addEventListener("paste", (e) => { if (e.clipboardData.files.length && !e.clipboardData.types.includes("text/plain")) { e.preventDefault(); ekEkle(e.clipboardData.files); } });
  eklerCiz();
  document.body.append(el);
  const kendim = { el, kapat, dolu: () => degisti, odak: () => (kime.liste().length ? metin : kime.girdi).focus() };
  pencere = kendim;

  const alanAc = (alan, dugme, deger) => { alan.yaz(deger); if (deger) { alan.el.hidden = false; dugme.hidden = true; } };
  async function hazirla(doldur) {
    const yeni = await formHazirla(uid, { kutu, tur });
    alanlar = yeni.alanlar;
    enBuyuk = yeni.enBuyuk;
    if (doldur) ekler.unshift(...yeni.ekler.map((e) => ({ ...e, durum: "tamam" })));
    else {
      // Yeni taslakta iletilen eklerin numarası değişir; kullanıcının kaldırdıkları geri gelmesin.
      const kalan = [...yeni.ekler];
      ekler = ekler.filter((e) => e.dosya || kalan.some((k) => k.ad === e.ad));
      for (const e of ekler.filter((x) => !x.dosya)) e.no = kalan.splice(kalan.findIndex((k) => k.ad === e.ad), 1)[0].no;
      for (const k of kalan) await ekSil(alanlar, k.no);
    }
    for (const e of ekler) if (e.dosya && e.dosya.size > enBuyuk) Object.assign(e, { durum: "hata", hata: `En fazla ${mb(enBuyuk)} olabilir` });
      else if (e.dosya) yukle(e);
    eklerCiz();
    if (doldur && pencere === kendim) {
      const t = uid ? { kime: alanlar._to, cc: alanlar._cc, bcc: alanlar._bcc, konu: alanlar._subject, metin: `\n\n${(alanlar._message ?? "").trimStart()}` }
        : { metin: alanlar._message, ...mailTaslak };
      // Webmail'de imzan varsa ad yerine o kullanılır.
      if (selam && alanlar._message?.trim()) t.metin = `Sayın Hocam,\n\n\n\n${alanlar._message.trimStart()}`;
      kime.yaz(t.kime);
      alanAc(cc, ccAc, t.cc);
      alanAc(bcc, bccAc, t.bcc);
      konu.value = t.konu ?? "";
      metin.value = t.metin ?? "";
      clearTimeout(taslakSure);
      degisti = !uid && !!mailTaslak;
      kendim.odak();
      const yer = selam ? "Sayın Hocam,\n\n".length : 0;
      metin.setSelectionRange(yer, yer);
    }
    gonderDugme.disabled = false;
  }
  const kapaliUyarisi = () => bilgi.replaceChildren(dis(GELEN_KUTUSU, "Webmail'e giriş yap"), ", sonra tekrar gönder. Yazdıkların duruyor.");

  async function yolla(e) {
    e.preventDefault();
    if (gonderDugme.disabled) return;
    [kime, cc, bcc].forEach((a) => a.isle());
    const hepsi = [kime, cc, bcc].flatMap((a) => a.liste());
    const kotu = hepsi.find((k) => !ADRES.test(k.adres));
    if (!hepsi.length) { bilgi.textContent = "En az bir alıcı ekle."; return kime.girdi.focus(); }
    if (kotu) return (bilgi.textContent = `"${kotu.adres}" geçerli bir adres değil.`);
    if (!konu.value.trim() && !confirm("Konu boş. Yine de gönderilsin mi?")) return konu.focus();
    gonderDugme.disabled = true;
    bilgi.textContent = "Gönderiliyor…";
    try {
      if (!alanlar) await hazirla(false);
      gonderDugme.disabled = true;
      if (ekler.some((e) => e.durum === "yukleniyor")) bilgi.textContent = "Dosyalar yükleniyor, bitince gönderilecek…";
      await sira;
      if (bitti) return;
      if (!alanlar) throw new OturumKapali();
      if (ekler.some((e) => e.durum !== "tamam")) throw new Error("Yüklenemeyen dosya var. Tekrar dene ya da kaldır.");
      bilgi.textContent = "Gönderiliyor…";
      await gonder({ ...alanlar, _to: kime.metin(), _cc: cc.metin(), _bcc: bcc.metin(), _subject: konu.value, _message: metin.value, _attachments: ekler.map((e) => e.no).join() });
      if (!uid) await chrome.storage.local.remove("mailTaslak");
      kapat();
      tost("Mail gönderildi.");
      if (durum.kutu === "Sent") listeAc({});
    } catch (hata) {
      gonderDugme.disabled = false;
      if (hata instanceof OturumKapali) { alanlar = null; kapaliUyarisi(); } // yeni girişte yeni form gerekir
      else bilgi.textContent = hata.message;
    }
  }

  try {
    await hazirla(true);
    bilgi.textContent = "";
  } catch (hata) {
    if (!uid && mailTaslak) { kime.yaz(mailTaslak.kime); konu.value = mailTaslak.konu ?? ""; metin.value = mailTaslak.metin ?? ""; alanAc(cc, ccAc, mailTaslak.cc); alanAc(bcc, bccAc, mailTaslak.bcc); }
    if (hata instanceof OturumKapali && !uid) { gonderDugme.disabled = false; kapaliUyarisi(); }
    else bilgi.textContent = hata instanceof OturumKapali ? "Webmail oturumu kapalı. Giriş yapıp yeniden aç." : hata.message;
  }
}
export { yazmaAc };
