import { cv } from "./dil.js";
import { gunBasi, gunEkle, gunFarki, haftaGunu } from "./arac.js";
// Ninova ders alt sayfalarını okur. DOM gerektirir (servis çalışanında çalışmaz).
import { NINOVA, girisSayfasiMi, dersleriAyikla } from "./ninova.js";
import { notAyrintisi } from "./not.js";

const temiz = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

function adres(href) {
  const u = new URL(href, NINOVA);
  return u.origin === NINOVA ? u.href : null;
}

export function duyurulariAyikla(doc) {
  return [...doc.querySelectorAll("div.duyuruGoruntule")].flatMap((kart) => {
    const a = kart.querySelector("h2 a[href]");
    const url = a && adres(a.getAttribute("href"));
    if (!url) return [];
    const [tarih, yazar] = [...kart.querySelectorAll("span.tarih")].map(temiz);
    return [{
      id: url, tur: "duyuru", baslik: temiz(a), ayrinti: tarih, imza: temiz(a), url,
      yazar, govde: metinAl(kart.querySelector("div.icerik")),
    }];
  });
}

// Liste sayfası metni yarıda keser; tamamı duyurunun kendi sayfasındadır.
export async function duyuruMetni(url) {
  const doc = await sayfaGetir(url);
  const metin = metinAl(doc.querySelector("div.duyuruGoruntule div.icerik"));
  if (!metin) throw new Error(cv("Duyuru metni bulunamadı."));
  return metin;
}

// Satır sonlarını koruyarak düz metin.
export function metinAl(e) {
  if (!e) return "";
  const kopya = e.cloneNode(true);
  kopya.querySelectorAll("script, style").forEach((x) => x.remove());
  kopya.querySelectorAll("a[href^='http']").forEach((x) => {
    if (!x.textContent.includes("http")) x.append(` (${x.href})`);
  });
  kopya.querySelectorAll("br").forEach((x) => x.replaceWith("\n"));
  kopya.querySelectorAll("p, div, li, tr").forEach((x) => x.append("\n"));
  return kopya.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 8000);
}

export function sinifBilgisiAyikla(doc) {
  const al = (etiket) => {
    for (const satir of doc.querySelectorAll("tr")) {
      if (satir.querySelector("table") || temiz(satir.cells[0]) !== etiket || !satir.cells[1]) continue;
      return metinAl(satir.cells[1]).split("\n").map((s) => s.trim()).filter(Boolean).join(", ");
    }
    return "";
  };
  return { hoca: al("Sınıf Eğitmenleri"), asistan: al("Sınıf Yardımcıları"), bitis: al("Bitiş Tarihi"), baslangic: al("Başlangıç Tarihi") };
}

export function dosyalariAyikla(doc) {
  const dosyalar = [], klasorler = [];
  for (const satir of doc.querySelector("table.data")?.rows ?? []) {
    const a = satir.cells[0]?.querySelector("a[href]");
    if (!a || satir.cells.length < 3) continue;
    const url = adres(a.getAttribute("href"));
    if (!url) continue;
    const simge = satir.cells[0].querySelector("img")?.getAttribute("src") ?? "";
    if (/folder|klasor/i.test(simge)) {
      klasorler.push(url);
      continue;
    }
    const boyut = temiz(satir.cells[1]), tarih = temiz(satir.cells[2]);
    dosyalar.push({ id: url, tur: "dosya", baslik: temiz(a), ayrinti: tarih, imza: `${boyut}|${tarih}`, url });
  }
  return { dosyalar, klasorler };
}

// Not adının hücresinde, üstüne gelince açılan kutuyu kuran bir <script> de var:
// ad ondan arındırılır, sınıf istatistikleri ondan okunur.
function notAdi(hucre) {
  const kopya = hucre.cloneNode(true);
  kopya.querySelectorAll("script, style").forEach((e) => e.remove());
  return temiz(kopya);
}

function istatistik(hucre) {
  const betik = [...hucre.querySelectorAll("script")].map((s) => s.textContent).join(" ");
  const al = (etiket) =>
    betik.match(new RegExp(`<strong>${etiket}\\s*</strong><span>([^<]*)</span>`))?.[1].trim();
  return {
    yuzde: al("Not Yüzdesi"), ortalama: al("Ortalama"), sapma: al("Standart Sapma"),
    sayi: al("Öğrenci Sayısı"), sira: al("Sıralamanız"),
  };
}

export function notlariAyikla(doc, sayfa) {
  const tablo = [...doc.querySelectorAll("table")].find((t) =>
    [...t.querySelectorAll("th")].some((th) => temiz(th) === "Not")
  );
  const notlar = [], sayac = new Map();
  for (const satir of tablo?.rows ?? []) {
    const [adHucre, puanHucre, aciklamaHucre] = satir.querySelectorAll(":scope > td");
    if (!puanHucre) continue;
    const ad = notAdi(adHucre), puan = temiz(puanHucre);
    // Henüz girilmemiş notlar "-" görünür. Ortalama her notla değiştiği için ayrıca bildirilmez.
    if (!ad || !puan || puan === "-" || /^Ağırlıklı ortalama/i.test(ad)) continue;
    const sira = (sayac.get(ad) ?? 0) + 1;
    sayac.set(ad, sira);
    const olcu = istatistik(adHucre);
    notlar.push({
      id: `${sayfa}#${ad}#${sira}`, tur: "not", baslik: ad, ayrinti: notAyrintisi(puan, olcu), olcu: { puan, ...olcu },
      imza: `${puan}|${temiz(aciklamaHucre)}`, url: sayfa,
    });
  }
  return notlar;
}

// Teslim tarihi ayrıntıda durur. Yükleme sayısı imzaya girmez: dosya yüklemek "ödev güncellendi" bildirimi üretmesin.
export function odevleriAyikla(doc) {
  return [...doc.querySelectorAll("table.data h2 a[href*='/Odev/']")].flatMap((a) => {
    const url = adres(a.getAttribute("href")), metin = temiz(a.closest("td"));
    if (!url) return [];
    const bitis = metin.match(/Teslim Bitişi\s*:\s*(\d{1,2} \p{L}+ \d{4}(?: \d{1,2}:\d{2})?)/u)?.[1] ?? "";
    const [, istenen, yuklenen] = metin.match(/toplam (\d+) adet dosyanın (\d+) adedini/) ?? [];
    return [{ id: url, tur: "odev", baslik: temiz(a), ayrinti: bitis, imza: bitis, url, istenen: Number(istenen ?? 0), yuklenen: Number(yuklenen ?? 0) }];
  });
}

// Mesaj panosu: her satırda başlık, son yazan ve tarihi.
export function basliklariAyikla(doc) {
  return [...doc.querySelectorAll('[id$="gvMesajPanosuBasliklari"] tr')].flatMap((tr) => {
    const a = tr.cells[0]?.querySelector("a[href*='/MesajPanosu/']"), url = a && adres(a.getAttribute("href"));
    if (!url) return [];
    const tarih = temiz(tr.cells[1]).match(/\d{1,2} \p{L}+ \d{4}(?: \d{1,2}:\d{2})?$/u)?.[0] ?? "";
    return [{ id: url, tur: "mesaj", baslik: temiz(a), ayrinti: tarih, imza: tarih, url, yazar: temiz(tr.cells[1]?.querySelector("strong")) }];
  });
}

// Ninova ana sayfasındaki "Günün Aktif Uzaktan Eğitim Oturumları". Dolu hali hiç görülmediği için sütun adlarına güvenilmez, satır olduğu gibi alınır.
export function uzaktanAyikla(doc) {
  return [...doc.querySelectorAll('[id$="gvAktifOturumlar"] tr')].flatMap((tr) => {
    const metin = [...tr.cells].filter((c) => c.tagName === "TD").map((c) => metinAl(c).replace(/\s+/g, " ").replace(/ \(https?:[^)]*\)/g, "")).filter(Boolean);
    if (!metin.length || /bulunmamaktadır/.test(metin.join(" "))) return [];
    const url = [...tr.querySelectorAll("a[href]")].map((a) => new URL(a.getAttribute("href"), NINOVA)).find((u) => u.protocol === "https:" && !/^\/Sinif\/[\d.]+\/?$/.test(u.pathname));
    return [{ metin: metin.slice(0, 5), url: url?.href ?? null }];
  });
}

// Sağ üstteki "Hoş Geldiniz, Ad Soyad". Karşılamada ve geri bildirimde yalnız ad kullanılır, mail imzasında tamamı.
export function tamAdAyikla(doc) {
  const sozcukler = temiz(doc.querySelector('[id$="tdLogout"]')?.closest("tr").querySelector("strong")).toLocaleLowerCase("tr").split(" ").filter(Boolean);
  return sozcukler.map((s) => s[0].toLocaleUpperCase("tr") + s.slice(1)).join(" ");
}
// Son sözcük soyadı sayılıp atılır.
export function adiAyikla(doc) {
  const sozcukler = tamAdAyikla(doc).split(" ").filter(Boolean);
  return (sozcukler.length > 1 ? sozcukler.slice(0, -1) : sozcukler).join(" ");
}

export class OturumKapali extends Error {}

export async function sayfaGetir(url, secenek) {
  const yanit = await fetch(url, { credentials: "include", ...secenek });
  const doc = new DOMParser().parseFromString(await yanit.text(), "text/html");
  if (girisSayfasiMi(yanit.url, doc)) throw new OturumKapali();
  if (!yanit.ok) throw new Error(cv`Ninova ${yanit.status}`);
  return doc;
}

// Haftalık yoklama tablosu: her günün sütununda ders saati başına 1 ya da 0 yazar.
export function yoklamaAyikla(doc) {
  const tablo = [...doc.querySelectorAll("table.data")].find((t) => /^(Hafta|Week)$/.test(temiz(t.rows[0]?.cells[0])));
  if (!tablo) return { gunler: [], haftalar: [] };
  const [bas, ...satirlar] = tablo.rows;
  return {
    gunler: [...bas.cells].slice(1).map(temiz),
    haftalar: satirlar.map((s) => ({ no: parseInt(temiz(s.cells[0])), saatler: [...s.cells].slice(1).map((c) => temiz(c).split(" ").filter((x) => /^[01]$/.test(x)).map(Number)) })).filter((x) => x.no),
  };
}
export const yoklamaGetir = async (dersUrl) => yoklamaAyikla(await sayfaGetir(`${dersUrl}/Yoklama`));

// Dönemin 1. haftasının pazartesisine göre tarihler. Sınıfın süresi tablodaki haftalardan uzunsa arada tatil vardır;
// hangi hafta olduğu bilinmediği için o kadar hafta geriden sayılır, girilmemiş ders erkenden "yok" görünmez.
const GUN_ADLARI = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
function haftaBasi({ bas, bit }, haftaSayisi) {
  const ilk = gunEkle(bas, -haftaGunu(bas));
  return gunEkle(ilk, Math.max(0, Math.floor(gunFarki(ilk, bit) / 7) + 1 - haftaSayisi) * 7);
}

// Ninova'nın haftalık tablosu ile Kepler'in yalnız girilmiş saatleri gösteren listesini birleştirir.
// Kepler bilgisi yoksa (hiç giriş yapılmamışsa) Ninova'nın tablosu olduğu gibi kalır, "girilen" yazılmaz.
const GUN_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const gunNo = (ad) => Math.max(GUN_ADLARI.indexOf(ad), GUN_EN.indexOf(ad));
export function yoklamaKur(ninova, kepler) {
  if (!kepler) return ninova ?? null;
  const gunler = [...(ninova?.gunler ?? [])], sutun = gunler.map(gunNo), haftalar = new Map();
  for (const x of ninova?.haftalar ?? []) haftalar.set(x.no, x.saatler.map((s) => [...s]));
  const girilen = {};
  for (const [anahtar, saatler] of Object.entries(kepler.saatler)) {
    const [no, gun] = anahtar.split("#").map(Number);
    if (!sutun.includes(gun)) { sutun.push(gun); gunler.push(GUN_ADLARI[gun]); }
    if (!haftalar.has(no)) haftalar.set(no, []);
    const hafta = haftalar.get(no), ayni = sutun.flatMap((g, i) => (g === gun ? [i] : []));
    for (const i of ayni) {
      const eski = hafta[i] ?? [];
      // İki kaynaktan biri eski kalmış olabilir: birinde "var" yazıyorsa vardır.
      if (ayni.length === 1) hafta[i] = saatler.map((s, k) => (s || eski[k] ? 1 : 0));
      girilen[`${no}#${i}`] = true;
    }
  }
  const liste = [...haftalar].sort(([a], [b]) => a - b).map(([no, saatler]) => ({ no, saatler: gunler.map((_, i) => saatler[i] ?? []) }));
  // Günü "Tanımsız" yazan boş sütunlar atılmaz, saatleri olmadığı için görünmezler.
  return { gunler, haftalar: liste, girilen, genel: kepler.genel };
}

// Kepler'deki kayıt varsa girilmemiş saatler kesin bellidir. Yoksa Ninova'ya kalınır:
// Ninova "yok" ile "henüz girilmedi"yi ayırmaz, ikisi de 0'dır. Günü geçmiş dersteki 0 yok, gelecektekiler belirsiz sayılır.
// Dönem tarihi verilmezse yalnız son "var"dan öncekiler yok sayılır. Hiç 1 yoksa ders için yoklama girilmemiş görünür.
export function yoklamaOzeti({ gunler, haftalar, girilen, genel }, donem, simdi = new Date()) {
  const dersler = haftalar.flatMap((x) => x.saatler.map((saatler, gun) => ({ no: x.no, gun, saatler, gelinen: saatler.filter(Boolean).length }))).filter((x) => x.saatler.length);
  const son = dersler.findLastIndex((x) => x.gelinen);
  if (son < 0 && !Object.keys(girilen ?? {}).length) return null;
  const ilk = donem?.bas && donem.bit && haftaBasi(donem, haftalar.length), bugun = gunBasi(simdi);
  const gecti = (x) => {
    const g = GUN_ADLARI.indexOf(gunler[x.gun]);
    return ilk && gunEkle(ilk, (x.no - 1) * 7 + (g < 0 ? 6 : g)) < bugun;
  };
  dersler.forEach((x, i) => (x.durum = x.gelinen === x.saatler.length ? "var" : x.gelinen ? "kismen" : (girilen ? girilen[`${x.no}#${x.gun}`] : i < son || gecti(x)) ? "yok" : "belirsiz"));
  const saat = (liste) => liste.reduce((t, x) => t + x.saatler.length, 0);
  const gelinen = dersler.reduce((t, x) => t + x.gelinen, 0), hepsi = saat(dersler);
  const belli = saat(dersler.filter((x) => x.durum !== "belirsiz")), yuzde = (n, t) => Math.round(n / t * 100);
  // Hafta sonunda sıradaki hafta gösterilir.
  const hafta = ilk ? Math.floor((gunFarki(ilk, bugun) + (haftaGunu(bugun) > 4 ? 2 : 0)) / 7) + 1 : null;
  return { gunler, dersler, kesin: !!girilen, genel, tarihli: !!ilk, hafta, varSaat: gelinen, yokSaat: belli - gelinen, belirsizSaat: hepsi - belli,
    oran: yuzde(gelinen, belli), enAz: yuzde(gelinen, hepsi), enCok: yuzde(gelinen + hepsi - belli, hepsi) };
}

// Bildirim için yalnız kesinleşen haftalar öğe olur. Tarihe bakılmaz: hoca girmeden "yok" bildirimi gitmesin.
export function yoklamaOgeleri(yoklama, sayfa) {
  const o = yoklamaOzeti(yoklama);
  return (o?.dersler ?? []).filter((x) => x.durum !== "belirsiz").map((x) => ({
    id: `${sayfa}#${x.gun}#${x.no}`, tur: "yoklama", imza: x.saatler.join(""), url: sayfa, ayrinti: "",
    baslik: `${x.no}. hafta${o.gunler.length > 1 ? `, ${o.gunler[x.gun]}` : ""}: ${x.durum === "var" ? "Var" : x.durum === "yok" ? "Yok" : `${x.gelinen} saat var, ${x.saatler.length - x.gelinen} saat yok`}`,
  }));
}

async function dosyaAgaci(kok) {
  const sira = [kok], gorulen = new Set(sira), sonuc = [];
  while (sira.length) {
    if (gorulen.size > 40) throw new Error(cv("Çok fazla klasör"));
    const { dosyalar, klasorler } = dosyalariAyikla(await sayfaGetir(sira.shift()));
    sonuc.push(...dosyalar);
    for (const k of klasorler) if (!gorulen.has(k)) { gorulen.add(k); sira.push(k); }
  }
  return sonuc;
}

const BOLUMLER = {
  Duyurular: async (url) => duyurulariAyikla(await sayfaGetir(url)),
  SinifDosyalari: dosyaAgaci,
  DersDosyalari: dosyaAgaci,
  Notlar: async (url) => notlariAyikla(await sayfaGetir(url), url),
  MesajPanosu: async (url) => basliklariAyikla(await sayfaGetir(url)),
  Odevler: async (url) => odevleriAyikla(await sayfaGetir(url)),
  Yoklama: async (url, yoklama, ders) => yoklamaOgeleri(yoklama[ders] = yoklamaAyikla(await sayfaGetir(url)), url),
};

// bilinen: önceden okunmuş sınıf bilgileri. Hoca adı her turda yeniden istenmez.
export async function tara(ilerleme = () => {}, bilinen = {}) {
  try {
    const ana = await sayfaGetir(`${NINOVA}/Kampus1`), dersler = dersleriAyikla(ana);
    const ogeler = [], okunan = [], hatali = [], bilgiler = {}, yoklama = {};
    for (const ders of dersler) {
      // Aynı anda en fazla yedi istek: Ninova'yı yormamak için dersler sırayla okunur.
      await Promise.all(Object.entries(BOLUMLER).map(async ([bolum, oku]) => {
        const sayfa = `${ders.url}/${bolum}`;
        try {
          for (const oge of await oku(sayfa, yoklama, ders.url)) ogeler.push({ ...oge, sayfa, ders: ders.url });
          okunan.push(sayfa);
        } catch (hata) {
          if (hata instanceof OturumKapali) throw hata;
          hatali.push(sayfa);
        }
        ilerleme();
      }));
      if (bilinen[ders.url]?.baslangic != null) bilgiler[ders.url] = bilinen[ders.url];
      else {
        try {
          bilgiler[ders.url] = sinifBilgisiAyikla(await sayfaGetir(`${ders.url}/SinifBilgileri`));
        } catch (hata) {
          if (hata instanceof OturumKapali) throw hata; // diğer hatalarda sonraki tur yeniden dener
        }
      }
    }
    return { giris: true, dersler, ogeler, okunan, hatali, bilgiler, yoklama, uzaktan: uzaktanAyikla(ana), ad: adiAyikla(ana), tamAd: tamAdAyikla(ana) };
  } catch (hata) {
    if (hata instanceof OturumKapali) return { giris: false };
    return { hata: hata.message };
  }
}
