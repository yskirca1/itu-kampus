import { cv, dilYukle, cvKayit } from "./dil.js";
import { kutuBirlestir, notlariTopla, notBasligi } from "./bildirim.js";
import { yayinlariAl } from "./yayin.js";
import { karsilastir } from "./fark.js";
import { obsTara, obsYenile, keplerGorunuyorMu } from "./obs.js";
import { birlestir } from "./birlestir.js";
import { portalTara, portalGorunuyorMu, PORTAL_SAYFA } from "./portal.js";
import { mailTara } from "./mail.js";
import { tara as ninovaTara, yoklamaKur, yoklamaOgeleri } from "./oku.js";
import { modelKur } from "./veri.js";
import { sinavListesi, gectiMi, asama, donemHaftasi, vizesizDersler } from "./vize.js";
import { yananOdevler, kalanSure, teslimMetni } from "./odev.js";
import { NINOVA } from "./ninova.js";
import { bicim, saat, gunFarki } from "./arac.js";
import { SAFARI } from "./ortam.js";

const ARALIK_DK = 15;
// Webmail oturumu 10 dakika işlem olmazsa kapanıyor; daha sık bakmak onu açık tutar.
const MAIL_DK = 5;
const SURUM = 2; // kayıtlı not kimliklerinin biçimi
const PANEL = chrome.runtime.getURL("panel.html");
const odevAdresi = (id) => `${PANEL}#odevler/${encodeURIComponent(id)}`;
const turAdi = (t) => ({ duyuru: cv("duyuru"), dosya: cv("dosya"), not: cv("not"), odev: cv("ödev"), mesaj: cv("mesaj panosu") })[t]; // dil sonradan okunur
const durumAdi = (d) => (d === "yeni" ? cv("yeni") : cv("güncellendi"));
const mesajAdresi = (id) => `${PANEL}#dersler/mesajlar/${encodeURIComponent(id)}`;

let suren = null;
export let taramaBasi = 0; // son taramanın başladığı an
export const tara = () => (suren ??= calistir().finally(() => (suren = null)));

async function offscreenAc() {
  if (await chrome.offscreen.hasDocument()) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["DOM_PARSER"],
    justification: "Ninova sayfalarını ayrıştırmak",
  });
}

async function ninovaOku(bilgiler, canli) {
  // Safari ve Firefox'ta okuyan zaten bir sayfa (DOMParser var, offscreen yok). Mesajla gelen sonuçla aynı olsun diye JSON'dan geçirilir.
  if (SAFARI || !chrome.offscreen) return JSON.parse(JSON.stringify(await ninovaTara(canli, bilgiler)));
  await offscreenAc();
  return chrome.runtime.sendMessage({ hedef: "offscreen", bilgiler });
}

// Tıklanınca açılacak adres kimliğin içinde durur; anahtar aynı adresli bildirimleri ayırır.
const AYIRAC = "¦";
// Aynı kimlikle ikinci kez atılan bildirimi Windows yeni saymayıp sessizce güncelleyebilir; kimlik her seferinde farklıdır.
function bildir(hedef, baslik, metin, anahtar = "") {
  if (!chrome.notifications) return; // Safari: yenilik sayısı yalnız simgede görünür
  return chrome.notifications.create([hedef, anahtar, crypto.randomUUID()].join(AYIRAC), { type: "basic", iconUrl: chrome.runtime.getURL("icon.png"), title: baslik, message: metin });
}

// Birlikte kapanan oturumlar tek bildirimde söylenir.
const kapananlar = new Set();
let kapananSayaci;
function kapandi(ad) {
  kapananlar.add(ad);
  clearTimeout(kapananSayaci);
  kapananSayaci = setTimeout(() => {
    const adlar = [...kapananlar];
    kapananlar.clear();
    const liste = adlar.length > 1 ? cv`${adlar.slice(0, -1).join(", ")} ve ${adlar.at(-1)}` : adlar[0];
    bildir(PANEL, cv`${liste} oturumu kapandı`, cv("Bildirimlerin sürmesi için panelden tekrar giriş yap."), "oturum");
  }, 3000);
}

// Yanıt vermeyen bir site bütün taramayı sonsuza dek bekletmesin.
const sureler = {}; // her sitenin son okunma süresi, saniye
const sureli = (is, ad) => {
  let sayac;
  const bas = Date.now();
  return Promise.race([is, new Promise((r) => (sayac = setTimeout(() => r({ hata: cv`${ad} yanıt vermedi.` }), 150000)))]).finally(() => { clearTimeout(sayac); sureler[ad] = Math.round((Date.now() - bas) / 1000); });
};

// Yeni dönem programı masaüstünde de bildirilir; geliştirici mesajı yalnız zil kutusuna düşer.
async function yayinlariIsle() {
  const { haber, mesajlar } = await yayinlariAl();
  const { bildirimKutusu } = await chrome.storage.local.get("bildirimKutusu");
  await chrome.storage.local.set({ bildirimKutusu: kutuBirlestir(bildirimKutusu, [...(haber ? [haber] : []), ...mesajlar]) });
  if (haber) bildir(`${PANEL}#takvim/taslak`, haber.baslik, haber.ayrinti, haber.id);
}

async function calistir() {
  const basi = taramaBasi = Date.now();
  await dilYukle();
  let bitti = false;
  // Uzun taramada servis çalışanı kapanmasın diye her adımda bir uzantı çağrısı yapılır. Panel de taramanın sürdüğünü bundan anlar.
  const canli = () => bitti || chrome.storage.local.set({ taraniyor: Date.now() });
  const nabiz = setInterval(canli, 5000);
  try {
    await canli();
    // İlk okumada açılış ekranı hangi sitenin bittiğini buradan izler.
    const ilk = !(await chrome.storage.local.get("sonKontrol")).sonKontrol, asama = {};
    if (ilk) await chrome.storage.local.set({ okumaAsama: asama });
    const okundu = (ad) => async (s) => {
      asama[ad] = s.hata ? "hata" : s.giris === true ? "tamam" : s.giris === false ? "giris" : "hata";
      if (ilk) await chrome.storage.local.set({ okumaAsama: { ...asama } });
      return s;
    };
    // Kepler'in oturumu aşağıda erken kaydedilir; "kapandı" bildirimi taramadan önceki duruma bakar.
    const { bilgiler = {}, ...onceki } = await chrome.storage.local.get(["bilgiler", "oturumNinova", "oturumKepler", "oturumPortal"]);
    const [ninova, kepler, portal] = await Promise.all([
      sureli(ninovaOku(bilgiler, canli), "Ninova").then(okundu("Ninova")),
      sureli(obsYenile().catch(() => {}).then(() => obsTara(canli)), "Kepler").then((k) => keplerErken(k, basi)).then(okundu("Kepler")),
      sureli(portalTara(canli), "Portal").then(okundu("Portal")),
    ]);
    if (SAFARI) await chrome.storage.local.set({ sureler });
    await isle(ninova, await keplerGuncel(kepler, basi), portal, onceki);
    await yayinlariIsle().catch(() => {}); // okunamazsa sonraki taramada bakılır
    await sinavlariHatirlat().catch(() => {});
  } catch (hata) {
    await chrome.storage.local.set({ hata: hata.message });
  } finally {
    bitti = true;
    clearInterval(nabiz);
    await chrome.storage.local.remove("taraniyor");
  }
}

// Safari: tarama sürerken Kepler'den çıkıldıysa ya da girildiyse taramanın bildiği eskidir (keplerOlay).
async function keplerGuncel(kepler, basi) {
  const { keplerOlay } = await chrome.storage.local.get("keplerOlay");
  if (!(keplerOlay?.zaman > basi)) return kepler;
  if (!keplerOlay.acik) return { giris: false };
  return kepler.giris === false ? {} : kepler; // giriş yeni yapıldı: bu tarama bir şey söylemez, arkasından yenisi gelir
}
// Ninova yavaş olabilir; Kepler'in durumu onu beklemeden görünsün.
async function keplerErken(kepler, basi) {
  const k = await keplerGuncel(kepler, basi);
  if (typeof k.giris === "boolean" && !k.hata) await chrome.storage.local.set({ oturumKepler: k.giris });
  await keplerYaz(k); // ders programı da Ninova'yı beklemez
  return k;
}

async function keplerYaz(k) {
  if (k.giris !== true || !k.ekler || !k.dersler.length) return;
  const { kepler: eski } = await chrome.storage.local.get("kepler");
  // Final sayfası bu sefer okunamadıysa bilinen finaller silinmez; yoksa takvim ders programına geri döner.
  const finalOkunamadi = k.hatali?.some((x) => x.startsWith("obs:final:"));
  await chrome.storage.local.set({ kepler: { ...k.ekler, program: k.ekler.program ?? eski?.program ?? [], finaller: finalOkunamadi ? eski?.finaller ?? [] : k.ekler.finaller } });
}

// Başka sekmede giriş yapılıp panele dönülünce: yalnız kapalı görünen sitelere birer küçük istekle bakılır, açılan varsa hepsi okunur.
const BAKILAN = { oturumNinova: ninovaGorunuyorMu, oturumKepler: keplerGorunuyorMu, oturumPortal: portalGorunuyorMu };
const kapalilar = async () => { const v = await chrome.storage.local.get(Object.keys(BAKILAN)); return Object.keys(BAKILAN).filter((k) => v[k] !== true); };
let surenBakis = null;
const girisBak = () => (surenBakis ??= girisBakIsle().finally(() => (surenBakis = null)));
async function girisBakIsle() {
  const postaKapali = (await chrome.storage.local.get("oturumMail")).oturumMail !== true;
  const acildi = async () => {
    const liste = await kapalilar(), acik = await Promise.all(liste.map((k) => BAKILAN[k]().catch(() => false)));
    return liste.filter((_, i) => acik[i]);
  };
  const [acilan] = await Promise.all([acildi(), postaKapali && mail()]);
  if (!acilan.length) return;
  // Girişten önce başlamış tarama onu görmemiş olabilir: bitince hâlâ kapalı görünen varsa yeniden okunur.
  if (suren) { await suren; const hala = await kapalilar(); if (!acilan.some((k) => hala.includes(k))) return; }
  await tara();
}

const KAYNAKLAR = [["Ninova", "oturumNinova"], ["Kepler", "oturumKepler"], ["Portal", "oturumPortal"]];

async function isle(ninova, kepler, portal, onceki) {
  const eski = { ...await chrome.storage.local.get(["ogeler", "sayfalar", "dersler", "keplerDersleri", "degisiklikler", "portal", "surum"]), ...onceki };
  // Eski sürüm Ninova not adlarını betik metniyle kaydetmişti: not sayfaları sessizce baştan okunur.
  if (eski.surum !== SURUM) {
    const notSayfasi = (s) => s?.endsWith("/Notlar");
    eski.sayfalar = eski.sayfalar?.filter((s) => !notSayfasi(s));
    eski.ogeler = eski.ogeler && Object.fromEntries(Object.entries(eski.ogeler).filter(([, o]) => !notSayfasi(o.sayfa)));
    eski.degisiklikler = eski.degisiklikler?.filter((d) => !notSayfasi(d.sayfa));
  }
  const oturum = {}, hatalar = [];
  for (const [i, sonuc] of [ninova, kepler, portal].entries()) {
    const [ad, anahtar] = KAYNAKLAR[i];
    if (sonuc.hata) hatalar.push(sonuc.hata);
    else if (sonuc.giris !== undefined) oturum[anahtar] = sonuc.giris;
    // Hiç giriş yapılmamışsa kapanan bir oturum da yoktur.
    if (sonuc.giris === false && eski[anahtar] === true) {
      kapandi(ad);
    }
    if (sonuc.hatali?.length) hatalar.push(cv`${ad}: ${sonuc.hatali.length} sayfa okunamadı.`);
  }
  if (portal.eksik) hatalar.push(cv("Portalın bir kısmı okunamadı."));
  await chrome.storage.local.set({ ...oturum, hata: hatalar.join(" · ") });
  if ([ninova, kepler, portal].every((k) => k.giris !== true)) return chrome.action.setBadgeText({ text: "!" });

  await yoklamalariBirlestir(ninova, kepler, eski);
  const tarama = birlestir(ninova, kepler, eski);
  if (portal.giris === true && portal.bildirimler) {
    tarama.ogeler.push(...portal.bildirimler);
    tarama.okunan.push(PORTAL_SAYFA);
  } else {
    tarama.hatali.push(PORTAL_SAYFA);
  }
  if (portal.giris === true) {
    // Okunamayan parça eski değeriyle kalır.
    await chrome.storage.local.set({ portal: {
      bakiye: portal.bakiye ?? eski.portal?.bakiye,
      yemek: portal.yemek,
      bildirimler: portal.bildirimler ?? eski.portal?.bildirimler ?? [],
    } });
  }
  await keplerYaz(kepler);
  if (ninova.giris === true) {
    const { yoklama } = await chrome.storage.local.get("yoklama");
    await chrome.storage.local.set({ bilgiler: ninova.bilgiler, yoklama: { ...yoklama, ...ninova.yoklama } });
  }
  const { ogeler, sayfalar, degisen: hepsi } = karsilastir(
    eski.ogeler && { ogeler: eski.ogeler, sayfalar: eski.sayfalar }, tarama);
  // Ders duyuruları Ninova'dan zaten bildiriliyor; portal kopyaları ikinci kez bildirilmez.
  const degisen = hepsi.filter((d) => !(d.tur === "portal" && ninova.giris === true && d.baslik.startsWith("Sınıf")));
  const zaman = Date.now();
  const degisiklikler = [...degisen.map((d) => ({ ...d, zaman })), ...(eski.degisiklikler ?? [])].slice(0, 100);
  const { bildirimKutusu } = await chrome.storage.local.get("bildirimKutusu");
  await chrome.storage.local.set({ bildirimKutusu: kutuBirlestir(bildirimKutusu, [...degisen.map((d) => ({ ...d, zaman })), ...(portal.gecmis ?? []), ...(portal.bildirimler ?? [])]) });

  await chrome.storage.local.set({
    ogeler, sayfalar, degisiklikler, sonKontrol: zaman,
    // Ninova okunamadıysa eski notlar hâlâ kayıtlı; taşıma bir sonraki başarılı okumaya kalır.
    surum: ninova.giris === true ? SURUM : eski.surum ?? 1,
    dersler: tarama.dersler, keplerDersleri: tarama.keplerDersleri,
  });

  const adlar = new Map(tarama.dersler.map((d) => [d.url, d.kod || d.ad]));
  const bildirilecek = notlariTopla(degisen);
  if (bildirilecek.length > 4) bildir(PANEL, "İTÜ Kampüs", cv`${bildirilecek.length} yeni değişiklik var.`);
  else for (const d of bildirilecek) {
    if (d.notlar) {
      bildir(`${PANEL}#ders/${encodeURIComponent(d.ders)}/notlar`, notBasligi(adlar.get(d.ders), d), d.notlar.map((n) => `${n.ad}: ${n.puan}`).join(", "), d.id);
      continue;
    }
    if (d.tur === "portal") {
      bildir(d.url, cv`Portal: ${d.baslik}`, cvKayit(d.ayrinti), d.id);
      continue;
    }
    if (d.tur === "harf" || d.tur === "final") {
      bildir(d.id, `${d.tur === "harf" ? cv("Harf notu") : cv("Final")} ${durumAdi(d.durum)}: ${d.baslik}`, cvKayit(d.ayrinti), d.id);
      continue;
    }
    if (d.tur === "yoklama") {
      bildir(`${PANEL}#ders/${encodeURIComponent(d.ders)}/yoklama`, `${adlar.get(d.ders)}: ${d.durum === "yeni" ? cv("yoklama girildi") : cv("yoklama güncellendi")}`, d.baslik, d.id);
      continue;
    }
    bildir(d.tur === "odev" ? odevAdresi(d.id) : d.tur === "mesaj" ? mesajAdresi(d.id) : d.url, `${adlar.get(d.ders)}: ${turAdi(d.tur)} ${durumAdi(d.durum)}`,
      d.tur === "not" ? `${d.baslik}: ${cvKayit(d.ayrinti)}` : d.tur === "odev" && d.ayrinti ? cv`${d.baslik}, teslim ${d.ayrinti}` : d.tur === "mesaj" && d.yazar ? `${d.baslik}, ${d.yazar}` : d.baslik, d.id);
  }
  if (ninova.giris === true) {
    await sonGunUyar(ogeler, adlar);
    await uzaktanUyar(ninova.uzaktan ?? []);
    if (ninova.ad) await chrome.storage.local.set({ ad: ninova.ad, tamAd: ninova.tamAd });
  }
  const { gorulme = 0 } = await chrome.storage.local.get("gorulme");
  const okunmamis = notlariTopla(degisiklikler).filter((d) => d.zaman > gorulme).length;
  const kapali = Object.values(oturum).includes(false);
  await chrome.action.setBadgeText({ text: kapali ? "!" : okunmamis ? String(okunmamis) : "" });
}

// Yoklama bildirimleri Kepler'deki girilmiş haftalardan çıkar. Kepler kapalıysa son bilineni kullanılır.
async function yoklamalariBirlestir(ninova, kepler, eski) {
  const { keplerYoklama: onceki = {} } = await chrome.storage.local.get("keplerYoklama");
  let simdi = onceki;
  if (kepler.giris === true && kepler.yoklama) {
    const okunamayan = new Set(kepler.hatali ?? []);
    simdi = { ...Object.fromEntries(Object.entries(onceki).filter(([, x]) => okunamayan.has(`obs:yoklama:${x.no}`))), ...kepler.yoklama };
    if (Object.keys(simdi).length) await chrome.storage.local.set({ keplerYoklama: simdi });
  }
  if (ninova.giris !== true) return;
  for (const ders of ninova.dersler) {
    const crn = ders.sube?.match(/CRN:\s*(\d+)/)?.[1], y = ninova.yoklama[ders.url], sayfa = `${ders.url}/Yoklama`;
    if (!y || !simdi[crn]) continue;
    ninova.ogeler = [...ninova.ogeler.filter((o) => o.sayfa !== sayfa), ...yoklamaOgeleri(yoklamaKur(y, simdi[crn]), sayfa).map((o) => ({ ...o, sayfa, ders: ders.url }))];
    // Kepler'e ilk geçişte eskiden girilmiş haftalar yeni sayılmaz.
    if (!onceki[crn]) eski.sayfalar = eski.sayfalar?.filter((s) => s !== sayfa);
  }
}

// Açılan uzaktan ders oturumu bir kez bildirilir, sürdükçe ana ekranda durur.
async function uzaktanUyar(liste) {
  const { uzaktan } = await chrome.storage.local.get("uzaktan");
  const eskiler = new Set(uzaktan?.liste.map((o) => o.metin.join()));
  for (const o of liste) if (!eskiler.has(o.metin.join())) bildir(PANEL, cv("Aktif uzaktan ders var"), o.metin.join(", "), "uzaktan");
  await chrome.storage.local.set({ uzaktan: { zaman: Date.now(), liste } });
}

// Son gününe giren ödev bir kez bildirilir; paneldeki kırmızı uyarı halledilene kadar kalır.
async function sonGunUyar(ogeler, adlar) {
  const { halledilen, odevIlk = Date.now(), odevUyarilan = {} } = await chrome.storage.local.get(["halledilen", "odevIlk", "odevUyarilan"]);
  const uyarilan = {};
  for (const o of yananOdevler({ ogeler, halledilen, odevIlk })) {
    if (o.acil !== "kirmizi") continue;
    uyarilan[o.id] = o.ayrinti;
    if (odevUyarilan[o.id] !== o.ayrinti && o.bitis > Date.now()) bildir(odevAdresi(o.id), cv`Ödevin son günü: ${o.baslik}`, [adlar.get(o.ders), teslimMetni(o.bitis), kalanSure(o.bitis)].filter(Boolean).join(", "), o.id);
  }
  await chrome.storage.local.set({ odevIlk, odevUyarilan: uyarilan });
}

// Sınavdan 7, 3 ve 1 gün önce bildirilir; aynı anda panelin sağ altındaki uyarı açılır ("sinavUyari"). "Gizle" o uyarıyı
// kapatır, sıradaki bildirim yine açar. Oturumlar kapalıyken de saklanan bilgiyle çalışır. Gece bildirilmez.
const HATIRLATMA_SAATI = [9, 22];
export async function sinavlariHatirlat(simdi = new Date()) {
  if (simdi.getHours() < HATIRLATMA_SAATI[0] || simdi.getHours() >= HATIRLATMA_SAATI[1]) return;
  const v = await chrome.storage.local.get(["kepler", "keplerDersleri", "dersler", "bilgiler", "sinavlar", "sinavUyari", "vizeSor", "vizeSoruldu", "akademik15", "bildirimKutusu"]);
  if (!v.kepler?.program?.length) return;
  const model = modelKur(v), uyari = {}, yeni = [];
  for (const s of sinavListesi(model)) {
    if (gectiMi(s, simdi)) continue;
    const eski = v.sinavUyari?.[s.anahtar], a = asama(s, simdi);
    if (a && !(eski?.asama <= a)) { uyari[s.anahtar] = { asama: a, gizli: false }; yeni.push(s); } else if (eski) uyari[s.anahtar] = eski;
  }
  await chrome.storage.local.set({ sinavUyari: uyari });
  const ogeler = yeni.map((s) => {
    const k = gunFarki(simdi, s.gun), ad = s.tur === "final" ? cv`${s.ders.kod} finali` : cv`${s.ders.kod} vizesi`;
    return { id: `sinav:${s.anahtar}`, imza: String(uyari[s.anahtar].asama), tur: "sinav", ders: s.ders.url, zaman: +simdi,
      baslik: k <= 0 ? cv`Bugün ${ad}` : k === 1 ? cv`Yarın ${ad}` : cv`${k} gün sonra ${ad}`,
      ayrinti: [bicim(s.gun, { weekday: "long", day: "numeric", month: "long" }), s.bas == null ? cv("saati belli değil") : saat(s.bas), cvKayit(s.yer)].filter(Boolean).join(", ") };
  });
  if (ogeler.length) await chrome.storage.local.set({ bildirimKutusu: kutuBirlestir((await chrome.storage.local.get("bildirimKutusu")).bildirimKutusu, ogeler) });
  if (ogeler.length > 3) bildir(PANEL, cv`${ogeler.length} sınavın yaklaşıyor`, ogeler.map((o) => o.baslik).join(", "), "sinav");
  else for (const o of ogeler) bildir(`${PANEL}#takvim/sinav/${encodeURIComponent(o.id.slice(6))}`, o.baslik, o.ayrinti, o.id);
  await vizeSor(v, model, simdi);
}
// 3. haftadan dönem sonuna kadar haftada bir; vizesi girilmemiş ders kaldıkça ve kullanıcı kapatmadıkça.
async function vizeSor(v, model, simdi) {
  const hafta = v.vizeSor !== false && donemHaftasi(v, model, simdi);
  if (!hafta || hafta.no < 3 || !vizesizDersler(model).length) return;
  const no = `${hafta.bas}|${hafta.no}`;
  if (v.vizeSoruldu === no) return;
  await chrome.storage.local.set({ vizeSoruldu: no });
  bildir(`${PANEL}#takvim/vize`, cv("Vize tarihlerin belli oldu mu?"), cv("Tarihi açıklanan vizelerini gir, sana hatırlatayım. Saati ve yeri belli değilse yalnız günü yeter."), "vize");
}

let surenMail = null;
export const mail = () => (surenMail ??= mailIsle().finally(() => (surenMail = null)));

async function mailIsle() {
  await dilYukle();
  const sonuc = await mailTara();
  const eski = await chrome.storage.local.get(["mail", "oturumMail", "oturumNinova"]);
  if (sonuc.hata) return chrome.storage.local.set({ mailHata: sonuc.hata });
  if (!sonuc.giris) {
    if (eski.oturumMail === true) {
      await suren; // siteler de okunuyorsa hepsi tek bildirimde toplanır
      kapandi("İTÜ Mail");
    }
    return chrome.storage.local.set({ oturumMail: false, mailHata: "" });
  }
  const sonUid = eski.mail?.sonUid;
  // Ninova'nın gönderdiği mailler Ninova'dan zaten bildiriliyor.
  const yeni = sonUid === undefined ? [] : sonuc.mailler.filter((m) =>
    m.uid > sonUid && !m.okundu && !(eski.oturumNinova === true && /ninova/i.test(`${m.gonderen} ${m.adres}`)));
  await chrome.storage.local.set({
    oturumMail: true, mailHata: "",
    mail: {
      sonUid: Math.max(sonUid ?? 0, ...sonuc.mailler.map((m) => m.uid)),
      okunmamis: sonuc.okunmamis ?? eski.mail?.okunmamis,
      mailler: sonuc.mailler.slice(0, 15),
    },
  });
  if (yeni.length > 3) bildir(`${PANEL}#posta`, "İTÜ Mail", cv`${yeni.length} yeni mail var.`);
  else for (const m of yeni) bildir(`${PANEL}#posta/${m.uid}`, m.gonderen || cv("Yeni mail"), m.konu);
}

export async function alarmKur() {
  if (!(await chrome.alarms.get("tara"))) chrome.alarms.create("tara", { periodInMinutes: ARALIK_DK });
  if (!(await chrome.alarms.get("mail"))) chrome.alarms.create("mail", { periodInMinutes: MAIL_DK });
}

// Safari'de arka plan, panel az önce okuduysa ya da oturumları göremiyorsa hiç bakmaz.
export async function zamanli(is) {
  if (!SAFARI) return is();
  const { arkaGorur, sonKontrol = 0 } = await chrome.storage.local.get(["arkaGorur", "sonKontrol"]);
  if (arkaGorur === true && Date.now() - sonKontrol > 9 * 60000) return is();
}
export async function ninovaGorunuyorMu() {
  const yanit = await fetch(`${NINOVA}/Kampus1`, { credentials: "include", cache: "no-store" });
  const son = new URL(yanit.url);
  return yanit.ok && son.origin === NINOVA && !/login/i.test(son.pathname);
}

function dinle() {
  chrome.runtime.onInstalled.addListener(async () => {
    alarmKur(); tara(); mail();
    // Panel yeni sürüm için eklentiyi yeniden başlattıysa kapanan sekmesi geri açılır.
    const { yenidenAc } = await chrome.storage.local.get("yenidenAc");
    if (Date.now() - yenidenAc < 60000) chrome.tabs.create({ url: PANEL });
  });
  chrome.runtime.onStartup.addListener(() => { alarmKur(); tara(); mail(); });
  chrome.alarms.onAlarm.addListener((alarm) => (alarm.name === "mail" ? mail() : tara()));
  chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: PANEL }));
  chrome.notifications.onClicked.addListener((id) => {
    chrome.tabs.create({ url: id.split(AYIRAC)[0] });
    chrome.notifications.clear(id);
  });
  chrome.runtime.onMessage.addListener((mesaj, _gonderen, yanitla) => {
    if (mesaj.hedef !== "arka") return;
    if (mesaj.tip === "dene") {
      (async () => {
        await dilYukle();
        if (chrome.notifications.getPermissionLevel && await chrome.notifications.getPermissionLevel() !== "granted") throw new Error(cv("Bildirim izni kapalı."));
        await bildir(PANEL, cv("Deneme bildirimi"), cv("Bunu görüyorsan bildirimler çalışıyor."));
      })().then(() => yanitla({ tamam: true }), (hata) => yanitla({ hata: hata.message }));
      return true;
    }
    if (mesaj.tip === "girisBak") { girisBak().finally(() => yanitla(true)); return true; }
    Promise.all([tara(), mail()]).then(() => yanitla(true));
    return true;
  });
  alarmKur();
}
// Safari'de bu dosyayı panel de yükler; olayları orada belgeler/safari/safari-arka.js dinler.
if (!SAFARI) dinle();
