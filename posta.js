// Panel içi mail ortamı: klasörler, liste, okuma ve sağ altta açılan yazma penceresi.
import { cv, dilde, dilDegisince } from "./dil.js";
import { h, ikon, dis, tost, yakinlik, yazSayi, hataliAlanlar } from "./arac.js";
import { kutulariAl, listele, oku, rehberAra, mailIsaretle, mailHepsiOkundu, mailTasi, klasorAc, OturumKapali, GELEN_KUTUSU, WEBMAIL } from "./mail.js";
import { pencere as pencereAc } from "./kampus.js";
import { menuAc, menuKapat } from "./sagtik.js";
import { formHazirla, gonder, ekYukle, ekSil } from "./gonder.js";
import { baglantilariTut } from "./ortam.js";

let ADLAR;
dilde(() => { ADLAR = { INBOX: [cv("Gelen kutusu"), "gelen"], Drafts: [cv("Taslaklar"), "yaz"], Sent: [cv("Gönderilenler"), "gonder"], Trash: [cv("Çöp kutusu"), "cop"] }; });
const kutuAdi = (id) => ADLAR[id]?.[0] ?? durum.kutular.find((k) => k.id === id)?.ad ?? id;
const durum = { kutu: "INBOX", sayfa: 1, ara: "", mailler: null, toplam: 0, sayfaSayisi: 1, kutular: [], acik: null, istek: 0 };
const kisiler = new Map(); // adres -> ad, alıcı önerileri için
let kok, listeEl, okumaEl, rayEl;

// Webmail'in dili İngilizce olabilir: "Today 10:12", "Mon 17:28", "2026-12-18 14:56"
let GUN;
dilde(() => { GUN = { Today: cv("Bugün"), Mon: cv("Pzt"), Tue: cv("Sal"), Wed: cv("Çar"), Thu: cv("Per"), Fri: cv("Cum"), Sat: cv("Cmt"), Sun: cv("Paz") }; });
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

dilDegisince(() => { kok = null; durum.acik = null; });
export function postaGorunumu(uid) {
  if (!kok) {
    rayEl = h("nav.klasorler", { "aria-label": cv("Mail klasörleri") });
    listeEl = h("section.mailListe", { "aria-label": cv("Mailler"), onkeydown: listeTusu });
    okumaEl = h("article.okuma", { "aria-live": "polite" });
    const arama = h("form.mailAra", { role: "search", onsubmit: (e) => { e.preventDefault(); listeAc({ ara: girdi.value.trim() }); } });
    const girdi = h("input", { type: "search", id: "mailArama", placeholder: cv("Maillerde ara"), "aria-label": cv("Maillerde ara"),
      oninput: (e) => { if (!e.target.value && durum.ara) listeAc({ ara: "" }); } });
    arama.append(ikon("ara"), girdi);
    kok = h("div.posta",
      h("div.mailYan", h("button.ana", { type: "button", onclick: () => yazmaAc() }, ikon("yaz"), cv("Yeni mail")), rayEl),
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
  if (durum.mailler) { listeCiz(); if (uid) mailAc(uid); return; } // dil değişti: liste elde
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

let digerAcik = false;
// mailler verilirse klasör açılınca oraya taşınır.
function klasorPenceresi(kaynak, mailler = null) {
  const girdi = h("input", { type: "text", maxlength: 60, required: true, placeholder: cv("Örneğin: Staj"), "aria-label": cv("Klasör adı") }), hata = h("p.odevHata", { role: "alert" });
  const dugme = h("button.ana", { type: "submit" }, mailler ? cv("Aç ve taşı") : cv("Klasörü aç"));
  const gonder = async (e) => {
    e.preventDefault();
    const ad = girdi.value.trim();
    if (!ad) return girdi.focus();
    if (durum.kutular.some((k) => kutuAdi(k.id).toLocaleLowerCase("tr") === ad.toLocaleLowerCase("tr"))) return void (hata.textContent = cv("Bu adda bir klasör zaten var."));
    hata.textContent = ""; dugme.disabled = girdi.disabled = true;
    try {
      const { yeni, kutular } = await klasorAc(ad);
      durum.kutular = kutular; digerAcik = true; rayCiz();
      document.getElementById("ayrinti").close();
      if (mailler) await tasi(mailler, yeni.id); else tost(cv`"${kutuAdi(yeni.id)}" klasörü açıldı.`);
    } catch (h_) {
      hata.textContent = h_ instanceof OturumKapali ? cv("Webmail oturumun kapalı. Giriş yapıp yeniden dene.") : h_.message;
      dugme.disabled = girdi.disabled = false; girdi.focus();
    }
  };
  pencereAc(kaynak, "klasor", cv("Yeni klasör"), h("form.formAlan.klasorForm", { onsubmit: gonder }, girdi, mailler && h("small", mailler.length > 1 ? cv`Seçtiğin ${mailler.length} mail bu klasöre taşınır.` : cv("Mail bu klasöre taşınır.")), hata, h("div.dugmeler", dugme)));
  girdi.focus();
}

function rayCiz() {
  const bilinen = ["INBOX", "Sent", "Drafts", "Trash"];
  const digerleri = durum.kutular.filter((k) => !bilinen.includes(k.id));
  const dugme = (id, simge) => h("button", {
    type: "button", "aria-current": id === durum.kutu ? "true" : null,
    onclick: () => { location.hash = "#posta"; listeAc({ kutu: id, ara: "" }); },
  }, ikon(simge), h("span", kutuAdi(id)));
  rayEl.replaceChildren(...bilinen.map((id) => dugme(id, ADLAR[id][1])),
    ...(digerleri.length ? [h("details", { open: digerAcik || digerleri.some((k) => k.id === durum.kutu), ontoggle: (e) => { digerAcik = e.target.open; } }, h("summary", cv("Diğer klasörler")), digerleri.map((k) => dugme(k.id, "klasor")))] : []),
    ...(durum.kutular.length ? [h("button.yeniKlasor", { type: "button", onclick: (e) => klasorPenceresi(e.currentTarget) }, ikon("arti"), h("span", cv("Yeni klasör")))] : []));
}

const iskelet = () => h("div.iskelet", { "aria-label": cv("Yükleniyor") }, Array.from({ length: 9 }, () => h("i")));

function hataGoster(yer, hata, tekrar) {
  const kapali = hata instanceof OturumKapali;
  yer.replaceChildren(h("div.bosDurum",
    h("h3", kapali ? cv("Webmail oturumu kapalı") : cv("Mailler okunamadı")),
    h("p", kapali ? cv("Webmail ayrı giriş istiyor. Yeni sekmede giriş yap, sonra buraya dön.") : hata.message),
    h("div.dugmeler", kapali && h("a.ana", { href: GELEN_KUTUSU, target: "_blank" }, cv("Webmail'e giriş yap")),
      h("button.ikincil", { type: "button", onclick: tekrar }, cv("Tekrar dene")))));
}

async function listeAc(yeni) {
  Object.assign(durum, { sayfa: 1 }, yeni);
  if ("kutu" in yeni) { durum.acik = null; okumaBos(); document.getElementById("mailArama").value = ""; }
  rayCiz();
  const istek = ++durum.istek;
  secimiBirak(); menuKapat();
  listeEl.replaceChildren(iskelet());
  try {
    await bekleyen?.bitir(); // geri alınabilir taşıma kesinleşmeden liste okunmaz
    if (istek !== durum.istek) return;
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
  // Yeniden çizince klavye odağı kaybolmasın.
  const odak = listeEl.contains(document.activeElement) ? document.activeElement.dataset.odak : null;
  const m_ = durum.mailler, secim = seciliMailler(), hepsi = m_.length > 0 && secim.length === m_.length;
  const arac = (ad, simge, is, sinif = "") => h(`button.simge${sinif}`, { type: "button", title: ad, "aria-label": ad, "data-odak": `arac:${simge}`, onclick: is }, ikon(simge));
  listeEl.replaceChildren(
    h("div.mailUst",
      h("header", h("h2", ara ? cv`“${ara}” için sonuçlar` : kutuAdi(durum.kutu)),
        h("span", toplam ? cv`${toplam} mail` : ""),
        sayfaSayisi > 1 && h("div.sayfalar", sayfaDugmesi(cv("Daha yeni"), "sol", sayfa - 1), sayfaDugmesi(cv("Daha eski"), "sag", sayfa + 1))),
      m_.length > 0 && h("div.mailAraclar", { role: "toolbar", "aria-label": cv("Mail işlemleri") },
        h("button.kutucuk", { type: "button", role: "checkbox", "aria-checked": hepsi ? "true" : secim.length ? "mixed" : "false", title: secim.length ? cv("Seçimi kaldır") : cv("Bu sayfadakilerin hepsini seç"), "aria-label": cv("Bu sayfadakilerin hepsini seç"), "data-odak": "hepsi",
          onclick: () => { if (secim.length) secili.clear(); else for (const m of m_) secili.add(m.uid); listeCiz(); } }, h("i", ikon("onay"))),
        ...(secim.length ? [h("b", { role: "status" }, cv`${secim.length} seçili`),
          secim.some((m) => !m.okundu) ? arac(cv("Okundu yap"), "zarfAcik", () => isaretle(secim, "read")) : arac(cv("Okunmadı yap"), "posta", () => isaretle(secim, "unread")),
          secim.some((m) => !m.yildizli) ? arac(cv("Yıldızla"), "yildiz", () => isaretle(secim, "flagged")) : arac(cv("Yıldızı kaldır"), "yildiz", () => isaretle(secim, "unflagged"), ".dolu"),
          arac(cv("Klasöre taşı"), "klasor", (e) => { const k = e.currentTarget.getBoundingClientRect(); menuAc(k.left, k.bottom + 4, klasorler(secim), e.currentTarget); }),
          durum.kutu !== "Trash" && arac(cv("Çöpe taşı"), "cop", () => tasi(secim, "Trash")), arac(cv("Seçimi kaldır"), "kapat", () => { secili.clear(); listeCiz(); }, ".sonda")]
          : [!ara && h("button.metinli", { type: "button", "data-odak": "hepsiOkundu", onclick: hepsiniOkunduYap }, ikon("zarfAcik"), cv("Tümünü okundu yap"))]))),
    m_.length ? h("ul", m_.map(satirCiz))
      : h("div.bosDurum", h("h3", ara ? cv("Sonuç yok") : cv("Bu klasör boş")), ara && h("p", cv("Konu, gönderen ve alıcıda arandı."))));
  if (odak) listeEl.querySelector(`[data-odak="${CSS.escape(odak)}"]`)?.focus({ preventScroll: true });
}

// ---- Seçme ve toplu işlemler ----
const secili = new Set();
let sonSecilen = null, bekleyen = null;
const seciliMailler = () => (durum.mailler ?? []).filter((m) => secili.has(m.uid));
function secimiBirak() { secili.clear(); sonSecilen = null; }

// aralik: Shift ile tıklanınca son seçilenden buraya kadar hepsi.
function sec(m, aralik) {
  const l = durum.mailler, a = l.findIndex((x) => x.uid === sonSecilen), b = l.indexOf(m);
  if (aralik && a >= 0) for (const x of l.slice(Math.min(a, b), Math.max(a, b) + 1)) secili.add(x.uid);
  else if (!secili.delete(m.uid)) secili.add(m.uid);
  sonSecilen = m.uid;
  listeCiz();
}

function satirCiz(m) {
  const sec_ = secili.has(m.uid), cop = durum.kutu === "Trash", dugme = (rol, ad, simge, is, sinif = "") => h(`button${sinif}`, { type: "button", title: ad, "aria-label": `${ad}: ${m.konu || "konusuz"}`, "data-odak": `${m.uid}:${rol}`, onclick: is }, ikon(simge));
  return h(`li.satir${sec_ ? ".secili" : ""}`, { oncontextmenu: (e) => { e.preventDefault(); mailMenusu(e, m); } },
    h(`a.mail${m.okundu ? "" : ".okunmamis"}`, {
      href: `#posta/${m.uid}`, "aria-current": m.uid === durum.acik ? "true" : null, "data-odak": `${m.uid}:ac`, draggable: "false",
      onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) { e.preventDefault(); sec(m, e.shiftKey); } },
    }, h("i.yuzYeri"), h("span.kim", m.gonderen || cv("(gönderen yok)")), h("time", { title: m.tarih }, kisaTarih(m.tarih)), h("span.konu", m.konu || "(konusuz)")),
    h("button.secDugme", { type: "button", role: "checkbox", "aria-checked": String(sec_), title: sec_ ? cv("Seçimi kaldır") : cv("Seç"), "aria-label": cv`Seç: ${m.konu || "konusuz"}`, "data-odak": `${m.uid}:sec`, onclick: (e) => sec(m, e.shiftKey) },
      h("i.yuz", { stil: { "--ton": ton(m.adres || m.gonderen) } }, harf(m.gonderen || "?")), h("i.secOnay", ikon("onay"))),
    dugme("yildiz", m.yildizli ? cv("Yıldızı kaldır") : cv("Yıldızla"), "yildiz", () => isaretle([m], m.yildizli ? "unflagged" : "flagged"), `.yildizDugme${m.yildizli ? ".dolu" : ""}`),
    h("div.satirEylem", dugme("okundu", m.okundu ? cv("Okunmadı yap") : cv("Okundu yap"), m.okundu ? "posta" : "zarfAcik", () => isaretle([m], m.okundu ? "unread" : "read")), !cop && dugme("sil", cv("Çöpe taşı"), "cop", () => tasi([m], "Trash"))));
}

function listeTusu(e) {
  if (!durum.mailler?.length) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); for (const m of durum.mailler) secili.add(m.uid); listeCiz(); }
  else if (e.key === "Escape" && secili.size) { secimiBirak(); listeCiz(); }
  else if (e.key === "Delete" && durum.kutu !== "Trash") {
    const odakta = durum.mailler.find((m) => String(m.uid) === document.activeElement?.dataset.odak?.split(":")[0]), l = secili.size ? seciliMailler() : odakta ? [odakta] : [];
    if (l.length) { e.preventDefault(); tasi(l, "Trash"); }
  }
}

const klasorler = (l) => [["INBOX", "gelen"], ...durum.kutular.filter((k) => !["INBOX", "Sent", "Drafts", "Trash"].includes(k.id)).map((k) => [k.id, "klasor"]), ["Trash", "cop"]]
  .filter(([id]) => id !== durum.kutu).map(([id, simge]) => ({ ad: kutuAdi(id), simge, is: () => tasi(l, id) })).concat(["-", { ad: cv("Yeni klasör"), simge: "arti", is: () => klasorPenceresi(null, l) }]);

function mailMenusu(e, m) {
  // Seçimin içinden bir maile sağ tıklanınca işlem bütün seçime uygulanır.
  const toplu = secili.has(m.uid) && secili.size > 1, l = toplu ? seciliMailler() : [m], kutu = durum.kutu, okunmamis = l.some((x) => !x.okundu), yildizsiz = l.some((x) => !x.yildizli);
  const kaynak = e.currentTarget.querySelector("a"), k = kaynak.getBoundingClientRect(), yaz = (tur) => () => yazmaAc({ uid: m.uid, kutu, tur });
  menuAc(e.clientX || k.left + 40, e.clientY || k.top + 20, [
    ...(toplu ? [] : [{ ad: cv("Aç"), simge: "posta", is: () => (location.hash = `#posta/${m.uid}`) }, kutu !== "Drafts" && { ad: cv("Yanıtla"), simge: "yanit", is: yaz("yanit") }, kutu !== "Drafts" && { ad: cv("Tümünü yanıtla"), simge: "hepsi", is: yaz("hepsi") }, { ad: cv("İlet"), simge: "ilet", is: yaz("ilet") }, "-"]),
    { ad: okunmamis ? cv("Okundu yap") : cv("Okunmadı yap"), simge: okunmamis ? "zarfAcik" : "posta", is: () => isaretle(l, okunmamis ? "read" : "unread") },
    { ad: yildizsiz ? cv("Yıldızla") : cv("Yıldızı kaldır"), simge: "yildiz", is: () => isaretle(l, yildizsiz ? "flagged" : "unflagged") },
    !toplu && { ad: secili.has(m.uid) ? cv("Seçimi kaldır") : cv("Seç"), simge: "tik", is: () => sec(m) },
    "-", { ad: cv("Klasöre taşı"), simge: "klasor", alt: klasorler(l) },
    kutu !== "Trash" && { ad: toplu ? cv`${l.length} maili çöpe taşı` : cv("Çöpe taşı"), simge: "cop", tehlike: true, is: () => tasi(l, "Trash") },
  ], kaynak);
}

const islemHatasi = (hata) => tost(hata instanceof OturumKapali ? cv("Webmail oturumun kapalı, değişiklik yapılmadı. Giriş yapıp yeniden dene.") : cv`Yapılamadı: ${hata.message}`);

// Ana sayfa ve sol menü gelen kutusunu depodan okur; değişiklik onlara da yansısın.
async function depoyaYaz(okunmamis, degis) {
  const { mail } = await chrome.storage.local.get("mail");
  if (!mail) return;
  const mailler = degis ? degis(mail.mailler ?? []) : mail.mailler;
  await chrome.storage.local.set({ mail: { ...mail, mailler, okunmamis: Math.max(0, okunmamis ?? mail.okunmamis ?? 0) } });
}

// Ekranda hemen değişir; webmail kabul etmezse eski hâline döner.
async function isaretle(liste, bayrak) {
  const [alan, deger] = { read: ["okundu", true], unread: ["okundu", false], flagged: ["yildizli", true], unflagged: ["yildizli", false] }[bayrak];
  const hedef = liste.filter((m) => m[alan] !== deger), kutu = durum.kutu, uidler = hedef.map((m) => m.uid);
  if (!hedef.length) return;
  for (const m of hedef) m[alan] = deger;
  listeCiz();
  try {
    const { okunmamis } = await mailIsaretle(kutu, uidler, bayrak);
    if (kutu !== "INBOX" || alan !== "okundu") return;
    const { mail } = await chrome.storage.local.get("mail");
    await depoyaYaz(okunmamis ?? (mail?.okunmamis ?? 0) + (deger ? -hedef.length : hedef.length), (l) => l.map((m) => (uidler.includes(m.uid) ? { ...m, okundu: deger } : m)));
  } catch (hata) {
    for (const m of hedef) m[alan] = !deger;
    listeCiz();
    islemHatasi(hata);
  }
}

async function hepsiniOkunduYap() {
  const kutu = durum.kutu;
  if (!confirm(cv`“${kutuAdi(kutu)}” klasöründeki bütün mailler okundu olacak. Bu geri alınamaz. Devam edilsin mi?`)) return;
  try {
    const { okunmamis } = await mailHepsiOkundu(kutu);
    if (kutu === "INBOX") await depoyaYaz(okunmamis ?? 0, (l) => l.map((m) => ({ ...m, okundu: true })));
    if (durum.kutu === kutu) await listeAc({ sayfa: durum.sayfa });
    // Sonuç sunucudan yeniden okunan listeye bakılarak söylenir.
    tost(durum.kutu === kutu && durum.mailler?.some((m) => !m.okundu) ? cv("Webmail bazı mailleri okundu yapmadı.") : cv("Bütün mailler okundu yapıldı."));
  } catch (hata) { islemHatasi(hata); }
}

// Taşıma birkaç saniye bekletilir: "Geri al" denirse webmail'e hiç gitmez.
async function tasi(liste, hedef) {
  await bekleyen?.bitir();
  const kutu = durum.kutu, istek = durum.istek, uidler = liste.map((m) => m.uid), onceki = durum.mailler, oncekiToplam = durum.toplam;
  if (!uidler.length || hedef === kutu) return;
  durum.mailler = onceki.filter((m) => !uidler.includes(m.uid));
  durum.toplam = Math.max(0, oncekiToplam - uidler.length);
  secimiBirak();
  if (uidler.includes(durum.acik)) location.hash = "#posta";
  listeCiz();
  const geriKoy = () => { if (durum.istek === istek) { durum.mailler = onceki; durum.toplam = oncekiToplam; listeCiz(); } };
  const kutucuk = h("div.geriAl", { role: "status" }, h("span", cv`${uidler.length > 1 ? cv`${uidler.length} mail` : "Mail"} taşındı: ${kutuAdi(hedef)}`),
    h("button", { type: "button", onclick: () => { birak(); geriKoy(); } }, cv("Geri al")));
  const birak = () => { clearTimeout(sure); kutucuk.remove(); bekleyen = null; };
  const bitir = async () => {
    birak();
    try {
      const { okunmamis } = await mailTasi(kutu, uidler, hedef), okunmadi = liste.filter((m) => !m.okundu).length;
      if (kutu === "INBOX") { const { mail } = await chrome.storage.local.get("mail"); await depoyaYaz(okunmamis ?? (mail?.okunmamis ?? 0) - okunmadi, (l) => l.filter((m) => !uidler.includes(m.uid))); }
      if (durum.istek === istek && !durum.mailler.length && durum.toplam) listeAc({ sayfa: Math.max(1, Math.min(durum.sayfa, durum.sayfaSayisi - 1)) });
    } catch (hata) { geriKoy(); islemHatasi(hata); }
  };
  const sure = setTimeout(bitir, 6000);
  bekleyen = { bitir };
  document.getElementById("tost").className = ""; // aynı yerde eski bildirim kalmasın
  document.body.append(kutucuk);
}

addEventListener("pagehide", () => bekleyen?.bitir()); // sekme kapanırsa taşıma yarım kalmasın

function okumaBos() {
  okumaEl.replaceChildren(h("div.bosDurum", ikon("posta"), h("h3", cv("Okumak için bir mail seç"))));
}

async function mailAc(uid) {
  durum.acik = uid;
  const kutu = durum.kutu, satir = durum.mailler?.find((m) => m.uid === uid);
  listeCiz();
  okumaEl.replaceChildren(h("a.geri", { href: "#posta" }, ikon("sol"), cv("Listeye dön")), iskelet());
  try {
    const m = await oku(uid, kutu);
    if (durum.acik !== uid) return;
    if (satir && !satir.okundu) {
      satir.okundu = true;
      if (kutu === "INBOX") chrome.storage.local.get("mail").then(({ mail }) => depoyaYaz((mail?.okunmamis ?? 1) - 1, (l) => l.map((x) => (x.uid === uid ? { ...x, okundu: true } : x))));
    }
    listeCiz();
    for (const k of [m.kimden, ...m.kime, ...m.cc]) if (k) kisiEkle(k.ad, k.adres);
    const eylem = (ad, simge, tur) => h("button.ikincil", { type: "button", onclick: () => yazmaAc({ uid, kutu, tur }) }, ikon(simge), ad);
    const adlar = (l) => l.map((k) => k.ad || k.adres).join(", ");
    okumaEl.replaceChildren(...[
      h("a.geri", { href: "#posta" }, ikon("sol"), cv("Listeye dön")),
      h("h2", m.konu || satir?.konu || "(konusuz)"),
      h("div.kunye", h("i.yuz", { stil: { "--ton": ton(m.kimden?.adres || m.kimden?.ad || "") }, "aria-hidden": "true" }, harf(m.kimden?.ad ?? "?")),
        h("div", h("b", m.kimden?.ad ?? ""), m.kimden?.adres && m.kimden.adres !== m.kimden.ad && h("span", ` ${m.kimden.adres}`),
          h("p", cv`Kime: ${adlar(m.kime) || cv("(belirtilmemiş)")}`), m.cc.length > 0 && h("p", `CC: ${adlar(m.cc)}`)),
        h("time", m.tarih)),
      h("div.dugmeler", eylem(cv("Yanıtla"), "yanit", "yanit"), eylem(cv("Tümünü yanıtla"), "hepsi", "hepsi"), eylem(cv("İlet"), "ilet", "ilet"), satir && h("span.okumaEylem",
        h("button.simge", { type: "button", title: cv("Okunmadı yap"), "aria-label": cv("Okunmadı yap"), onclick: () => { location.hash = "#posta"; isaretle([satir], "unread"); } }, ikon("posta")),
        h(`button.simge${satir.yildizli ? ".dolu" : ""}`, { type: "button", title: cv("Yıldız"), "aria-label": cv("Yıldız"), "aria-pressed": String(satir.yildizli), onclick: (e) => { const b = e.currentTarget, yeni = !satir.yildizli; b.classList.toggle("dolu", yeni); b.setAttribute("aria-pressed", String(yeni)); isaretle([satir], yeni ? "flagged" : "unflagged").then(() => b.classList.toggle("dolu", satir.yildizli)); } }, ikon("yildiz")),
        h("button.simge", { type: "button", title: cv("Klasöre taşı"), "aria-label": cv("Klasöre taşı"), onclick: (e) => { const k = e.currentTarget.getBoundingClientRect(); menuAc(k.left, k.bottom + 4, klasorler([satir]), e.currentTarget); } }, ikon("klasor")),
        kutu !== "Trash" && h("button.simge", { type: "button", title: cv("Çöpe taşı"), "aria-label": cv("Çöpe taşı"), onclick: () => tasi([satir], "Trash") }, ikon("cop")))),
      m.ekler.length > 0 && h("div.ekler", m.ekler.map((e) => dis(e.url, ikon("ek"), h("span", e.ad), e.boyut && h("small", e.boyut)))),
      m.resimEngelli && h("p.uyari", cv("Gizliliğin için dış resimler yüklenmedi. "),
        dis(`${WEBMAIL}/?${new URLSearchParams({ _task: "mail", _action: "show", _uid: uid, _mbox: kutu })}`, cv("Webmail'de aç"))),
      govdeCercevesi(m.govde)].filter(Boolean));
    okumaEl.scrollTop = 0;
  } catch (hata) {
    if (durum.acik === uid) hataGoster(okumaEl, hata, () => mailAc(uid));
  }
}

// Mail gövdesi yabancı HTML'dir: betik çalıştıramayan, dışarıdan bir şey yükleyemeyen bir çerçevede gösterilir.
function govdeCercevesi(govde) {
  const cerceve = h("iframe.govde", { title: cv("Mail içeriği"), sandbox: "allow-same-origin allow-popups allow-popups-to-escape-sandbox" });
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
  const kutu = h("ul.oneriler", { id: `${id}Oneri`, role: "listbox", "aria-label": cv`${etiket} önerileri`, hidden: true });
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
    cipler.replaceChildren(...liste.map((k, i) => h(`span.kisi${ADRES.test(k.adres) ? "" : ".hatali"}`, { title: ADRES.test(k.adres) ? k.adres : cv("Geçerli bir adres değil") },
      k.ad || k.adres, h("button", { type: "button", "aria-label": cv`${k.adres} adresini kaldır`, onclick: () => { liste.splice(i, 1); ciz(); degisti(); girdi.focus(); } }, ikon("kapat")))), girdi);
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
let BASLIK;
dilde(() => { BASLIK = { yanit: cv("Yanıtla"), hepsi: cv("Tümünü yanıtla"), ilet: cv("İlet") }; });

// alici: { kime, ad } ile açılırsa o kişiye hazır bir taslak kurulur; hiçbir şey kendiliğinden gönderilmez.
async function yazmaAc({ uid, kutu, tur, alici } = {}) {
  if (pencere) {
    pencere.el.classList.remove("kucuk");
    if (pencere.dolu() && !confirm(cv("Yazdığın mail duruyor. Onu bırakıp yenisini açmak istiyor musun?"))) return pencere.odak();
    pencere.kapat();
  }
  let { mailTaslak } = uid ? {} : await chrome.storage.local.get("mailTaslak"), selam = false;
  if (alici && !mailTaslak?.kime?.includes(alici.adres) && (!mailTaslak || confirm(cv("Yarım kalan bir mail taslağın var. Onu silip bu kişiye yeni mail açılsın mı?")))) {
    selam = true;
    mailTaslak = { kime: alici.kime, konu: alici.konu, metin: cv`Sayın Hocam,\n\n\n\nSaygılarımla,\n${alici.ad}` };
  }
  let alanlar = null, taslakSure, bitti = false, degisti = false;

  const kaydet = () => {
    degisti = true;
    clearTimeout(taslakSure);
    // Yanıtlar webmail'deki maile bağlı olduğu için yalnız yeni mailler saklanır.
    if (!uid) taslakSure = setTimeout(() => !bitti && chrome.storage.local.set({ mailTaslak: { kime: kime.metin(), cc: cc.metin(), bcc: bcc.metin(), konu: konu.value, metin: metin.value } }), 500);
  };
  const kime = kisiAlani("kime", cv("Kime"), kaydet), cc = kisiAlani("cc", "CC", kaydet), bcc = kisiAlani("bcc", "BCC", kaydet);
  const konu = h("input", { id: "konu", oninput: kaydet, autocomplete: "off" });
  const metin = h("textarea", { id: "metin", "aria-label": cv("Mesaj"), oninput: kaydet, placeholder: cv("Mesajını yaz") });
  const bilgi = h("p.yazBilgi", { role: "status" }, cv("Hazırlanıyor…"));
  const gonderDugme = h("button.ana", { disabled: true }, ikon("gonder"), cv("Gönder"));
  // Ekler: { ad, no: webmail'deki numara, dosya, durum: "yukleniyor" | "tamam" | "hata" }
  let ekler = [], enBuyuk = Infinity, sira = Promise.resolve();
  const ekListe = h("ul.yazEkler", { "aria-label": cv("Ekler") });
  const mb = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${yazSayi(b / 1048576, 1)} MB`);
  const eklerCiz = () => {
    ekListe.replaceChildren(...ekler.map((e) => h(`li.${e.durum}`, ikon("dosya"), h("span", e.ad),
      h("small", { tamam: e.dosya ? mb(e.dosya.size) : "", yukleniyor: cv("Yükleniyor…"), hata: e.hata }[e.durum]),
      e.durum === "hata" && e.dosya.size <= enBuyuk && h("button.metinDugme", { type: "button", onclick: () => tekrarYukle(e) }, cv("Tekrar dene")),
      h("button.simge", { type: "button", "aria-label": cv`${e.ad} dosyasını kaldır`, title: cv("Kaldır"), onclick: () => ekKaldir(e) }, ikon("kapat")))));
    const toplam = ekler.reduce((t, e) => t + (e.durum === "hata" ? 0 : e.dosya?.size ?? 0), 0);
    // Ekler yolda üçte bir büyür: 18 MB'lık dosya 25 MB'lık mail olur.
    if (toplam > 18 * 1048576) ekListe.append(h("li.uyari", cv`Toplam ${mb(toplam)}. Gmail gibi servisler bu kadar büyük maili geri çevirebilir, Drive bağlantısı daha güvenli.`));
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
        Object.assign(e, { durum: "hata", hata: hata instanceof OturumKapali ? cv("Webmail oturumu kapalı") : hata.message });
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
      if (dosya.size > enBuyuk) e.hata = cv`En fazla ${mb(enBuyuk)} olabilir`;
      else if (alanlar) yukle(e);
      else e.durum = "yukleniyor"; // form hazır olunca yüklenir
    }
    eklerCiz();
  };
  async function ekKaldir(e) {
    try {
      if (e.no && alanlar) await ekSil(alanlar, e.no);
    } catch (hata) {
      if (!(hata instanceof OturumKapali)) return (bilgi.textContent = cv`${e.ad} kaldırılamadı: ${hata.message}`);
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
  const form = h("form", { onsubmit: yolla }, kime.el, cc.el, bcc.el, h("div.alan", h("label", { for: "konu" }, cv("Konu")), konu), metin, ekListe,
    h("footer", gonderDugme, h("button.simge", { type: "button", title: cv("Dosya ekle"), "aria-label": cv("Dosya ekle"), onclick: () => ekGirdi.click() }, ikon("ek")), ekGirdi, bilgi,
      h("button.simge", { type: "button", title: cv("Sil ve kapat"), "aria-label": cv("Yazdığını sil ve kapat"), onclick: () => {
        if (degisti && !confirm(cv("Yazdığın mail silinsin mi?"))) return;
        if (!uid) chrome.storage.local.remove("mailTaslak");
        kapat();
      } }, ikon("cop"))));
  const el = h("section.yazma", { role: "dialog", "aria-label": uid ? BASLIK[tur] : cv("Yeni mail") },
    h("header", h("b", uid ? BASLIK[tur] : cv("Yeni mail")),
      h("button.simge", { type: "button", title: cv("Küçült"), "aria-label": cv("Küçült"), onclick: () => el.classList.toggle("kucuk") }, ikon("kucult")),
      h("button.simge", { type: "button", title: uid ? cv("Kapat") : cv("Kapat, taslak panelde kalır"), "aria-label": cv("Kapat"), onclick: () => {
        if (uid && degisti && !confirm(cv("Yazdığın yanıt silinsin mi?"))) return;
        if (!uid && degisti) { chrome.storage.local.set({ mailTaslak: { kime: kime.metin(), cc: cc.metin(), bcc: bcc.metin(), konu: konu.value, metin: metin.value } }); tost(ekler.length ? cv("Yazdıkların saklandı, dosyaları yeniden eklemen gerekecek.") : cv("Taslak saklandı. Yeni mail'e basınca geri gelir.")); }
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
    for (const e of ekler) if (e.dosya && e.dosya.size > enBuyuk) Object.assign(e, { durum: "hata", hata: cv`En fazla ${mb(enBuyuk)} olabilir` });
      else if (e.dosya) yukle(e);
    eklerCiz();
    if (doldur && pencere === kendim) {
      const t = uid ? { kime: alanlar._to, cc: alanlar._cc, bcc: alanlar._bcc, konu: alanlar._subject, metin: `\n\n${(alanlar._message ?? "").trimStart()}` }
        : { metin: alanlar._message, ...mailTaslak };
      // Webmail'de imzan varsa ad yerine o kullanılır.
      if (selam && alanlar._message?.trim()) t.metin = cv`Sayın Hocam,\n\n\n\n${alanlar._message.trimStart()}`;
      kime.yaz(t.kime);
      alanAc(cc, ccAc, t.cc);
      alanAc(bcc, bccAc, t.bcc);
      konu.value = t.konu ?? "";
      metin.value = t.metin ?? "";
      clearTimeout(taslakSure);
      degisti = !uid && !!mailTaslak;
      kendim.odak();
      const yer = selam ? cv("Sayın Hocam,\n\n").length : 0;
      metin.setSelectionRange(yer, yer);
    }
    gonderDugme.disabled = false;
  }
  const kapaliUyarisi = () => bilgi.replaceChildren(dis(GELEN_KUTUSU, cv("Webmail'e giriş yap")), cv(", sonra tekrar gönder. Yazdıkların duruyor."));

  async function yolla(e) {
    e.preventDefault();
    if (gonderDugme.disabled) return;
    [kime, cc, bcc].forEach((a) => a.isle());
    const hepsi = [kime, cc, bcc].flatMap((a) => a.liste());
    const kotu = hepsi.find((k) => !ADRES.test(k.adres));
    if (!hepsi.length) { bilgi.textContent = cv("En az bir alıcı ekle."); return hataliAlanlar([kime.girdi]); }
    if (kotu) { bilgi.textContent = cv`"${kotu.adres}" geçerli bir adres değil.`; return hataliAlanlar([kime, cc, bcc].filter((a) => a.liste().some((k) => k.adres === kotu.adres)).map((a) => a.girdi)); }
    if (!konu.value.trim() && !confirm(cv("Konu boş. Yine de gönderilsin mi?"))) return konu.focus();
    gonderDugme.disabled = true;
    gonderDugme.setAttribute("aria-busy", "true");
    bilgi.textContent = cv("Gönderiliyor…");
    try {
      if (!alanlar) await hazirla(false);
      gonderDugme.disabled = true;
      if (ekler.some((e) => e.durum === "yukleniyor")) bilgi.textContent = cv("Dosyalar yükleniyor, bitince gönderilecek…");
      await sira;
      if (bitti) return;
      if (!alanlar) throw new OturumKapali();
      if (ekler.some((e) => e.durum !== "tamam")) throw new Error(cv("Yüklenemeyen dosya var. Tekrar dene ya da kaldır."));
      bilgi.textContent = cv("Gönderiliyor…");
      await gonder({ ...alanlar, _to: kime.metin(), _cc: cc.metin(), _bcc: bcc.metin(), _subject: konu.value, _message: metin.value, _attachments: ekler.map((e) => e.no).join() });
      if (!uid) await chrome.storage.local.remove("mailTaslak");
      kapat();
      tost(cv("Mail gönderildi."));
      if (durum.kutu === "Sent") listeAc({});
    } catch (hata) {
      gonderDugme.disabled = false;
      gonderDugme.removeAttribute("aria-busy");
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
    else bilgi.textContent = hata instanceof OturumKapali ? cv("Webmail oturumu kapalı. Giriş yapıp yeniden aç.") : hata.message;
  }
}
export { yazmaAc };
