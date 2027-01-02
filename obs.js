// Kepler (ÖBS) dönem içi notları. Sayfanın kendi kullandığı JSON adreslerini okur.
import { cv, YEREL, dilde } from "./dil.js";
import { notAyrintisi } from "./not.js";
import { OturumKapali } from "./mail.js";
import { SAFARI } from "./ortam.js";
import { mezuniyetKur } from "./mezuniyet.js";
import { kok as dersKoku } from "./onsart.js";

export const OBS = "https://obs.itu.edu.tr";
// Giriş bağlantısı: oturum kapalı ya da süresi dolmuşsa İTÜ girişi açılır, açıksa Kepler'in ana sayfası. Notlar sayfası
// süresi dolmuş oturumda girişe yönlenmeyip boş kalabiliyor; "giriş yap" bağlantıları bu yüzden oraya gitmez.
export const OBS_GIRIS = `${OBS}/login/auth/login?ReturnUrl=%2Fogrenci%2F`;
export const OBS_NOTLAR = `${OBS}/ogrenci/NotBilgileri/DonemIciNotlari`;

export const OBS_HARF = `${OBS}/ogrenci/NotBilgileri/DonemSonuNotlari`;
export const OBS_FINAL = `${OBS}/ogrenci/Takvim/FinalTakvimi`;

export const tarihSaat = (t) => new Date(t).toLocaleString(YEREL, {
  day: "numeric", month: "long", weekday: "short", hour: "2-digit", minute: "2-digit",
});

const GUNLER = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

// Kepler'in oturumu girişten 6 saat sonra biter, sayfa okumak onu uzatmaz. İTÜ'nün ortak girişi açıksa bu adres
// şifre sormadan yeni 6 saat verir. Şifre gerekiyorsa yalnız giriş sayfası döner, bir şey değişmez.
const YENILE_MS = 30 * 60000;
export async function obsYenile(hemen = false) {
  if (SAFARI) return; // oturumu Kepler sekmesi kendisi yeniler
  const { keplerYenileme = 0 } = await chrome.storage.local.get("keplerYenileme");
  if (!hemen && Date.now() - keplerYenileme < YENILE_MS) return;
  const yanit = await fetch(OBS_GIRIS, { credentials: "include" });
  if (yanit.ok && new URL(yanit.url).origin === OBS) await chrome.storage.local.set({ keplerYenileme: Date.now() });
}

// Süre dolmuşsa ilk istek oturumu yeniler ama jeton yerine ana sayfaya düşer; jeton ikinci istekte gelir.
const jeton = async () => (SAFARI ? sekmeJetonu() : (await jetonIste()) ?? jetonIste());

export const keplerGorunuyorMu = async () => !!(await jeton());

// Safari: anahtarı açık bir Kepler sekmesi verir (safari/sekme.js). Yalnız tarayıcının belleğinde durur, diske yazılmaz.
const bitis = (a) => { try { return JSON.parse(atob(a.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000; } catch { return 0; } };
// Kepler sekmesinin içinde çalışır; dışarıdan hiçbir şey kullanamaz. Süresi dolan oturum ilk istekte yenilenir, anahtar ikincide gelir.
async function sekmedeAnahtar() {
  try {
    for (let i = 0; i < 2; i++) {
      const y = await fetch("/ogrenci/auth/jwt", { credentials: "include", cache: "no-store" });
      const metin = (await y.text()).trim().replace(/^"|"$/g, "");
      if (y.ok && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(metin)) return metin;
    }
  } catch { /* giriş sayfasına yönlendirildi */ }
  return null;
}
// Kepler'e girildiği ya da çıkıldığı an yazılır: o sırada süren tarama eski bilgisiyle bunun üstüne yazmasın.
export const keplerOlayi = (acik, zaman = Date.now()) => chrome.storage.local.set({ keplerOlay: { acik, zaman }, oturumKepler: acik, keplerSekme: acik ? "" : "kapali" });
export async function keplerCikis(zaman) {
  await keplerOlayi(false, zaman);
  await chrome.storage.session.remove("keplerAnahtar");
}
export async function sekmeJetonu() {
  const basi = Date.now();
  const { keplerAnahtar } = await chrome.storage.session.get("keplerAnahtar");
  if (keplerAnahtar && bitis(keplerAnahtar) - Date.now() > 60000) return keplerAnahtar;
  // Betik sekme eklentiden önce açılmışsa da çalışır; olmazsa sekmedeki dinleyiciye sorulur.
  const betikle = async (s) => (await chrome.scripting.executeScript({ target: { tabId: s.id }, func: sekmedeAnahtar }))[0]?.result;
  const mesajla = async (s) => (await chrome.tabs.sendMessage(s.id, { tip: "anahtar" }))?.anahtar;
  const sekmeler = await chrome.tabs.query({ url: `${OBS}/*` });
  let yanitVar = false;
  const sor = async (yol, s) => { const a = await yol(s); if (a !== undefined) yanitVar = true; return a || Promise.reject(); };
  // Uyuyan sekme hiç yanıt vermeyebilir: hepsine birden sorulur, en çok 6 saniye beklenir.
  const anahtar = await Promise.race([
    Promise.any(sekmeler.flatMap((s) => [sor(betikle, s), sor(mesajla, s)])).catch(() => null), new Promise((r) => setTimeout(() => r(null), 6000)),
  ]);
  if (anahtar) await chrome.storage.session.set({ keplerAnahtar: anahtar });
  const { keplerOlay } = await chrome.storage.local.get("keplerOlay");
  const cikildi = keplerOlay?.acik === false;
  if (cikildi && keplerOlay.zaman > basi) { await chrome.storage.session.remove("keplerAnahtar"); return null; } // sorulurken çıkış yapıldı
  await chrome.storage.local.set({ keplerSekme: anahtar ? "" : !sekmeler.length ? (cikildi ? "kapali" : "yok") : yanitVar ? "kapali" : "sessiz" });
  return anahtar;
}

async function jetonIste() {
  const yanit = await fetch(`${OBS}/ogrenci/auth/jwt`, { credentials: "include" });
  const metin = (await yanit.text()).trim().replace(/^"|"$/g, "");
  if (yanit.ok && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(metin)) return metin;
  if (yanit.status >= 500) throw new Error(cv`Kepler ${yanit.status}`);
  return null; // giriş sayfasına yönlendirildi: oturum kapalı
}

async function getir(anahtar, yol) {
  const yanit = await fetch(`${OBS}/api/ogrenci/${yol}`, { credentials: SAFARI ? "omit" : "include", headers: { Authorization: `Bearer ${anahtar}` } });
  if (SAFARI && yanit.status === 401) { await chrome.storage.session.remove("keplerAnahtar"); throw new OturumKapali(); }
  if (!yanit.ok) throw Object.assign(new Error(cv`Kepler ${yanit.status}`), { kod: yanit.status });
  return yanit.json();
}

// ---- Karne: panel açıkken istenir ----
async function oturumlu() {
  const anahtar = await jeton();
  if (!anahtar) throw new OturumKapali();
  return (yol) => getir(anahtar, yol);
}

// Kayıtlı ders olan dönemler, en yenisi başta.
export async function donemleriAl() {
  const al = await oturumlu();
  const { ogrenciDonemListesi: hepsi } = await al("DonemListesi/");
  const listeler = await Promise.all(hepsi.map((d) => al(`sinif/KayitliSinifListesi/${d.akademikDonemId}`)));
  return hepsi.map((d, i) => ({
    id: d.akademikDonemId, ad: d.akademikDonemAdi.replace(" - ", " ").replace(" Dönemi", ""),
    dersler: (listeler[i].kayitSinifResultList ?? []).map((s) => ({ no: s.sinifId, crn: String(s.crn), kod: `${s.bransKodu} ${s.dersKodu}`, ad: s.dersAdiTR })),
  })).filter((d) => d.dersler.length).sort((a, b) => b.id - a.id);
}

// Önşart denetimi için bütün dönemlerin dersleri ve harfleri. Yalnız en son kayıtlı dönemde harfi olmayan ders sürüyor sayılır.
export async function gecmisAl() {
  const al = await oturumlu();
  const [{ ogrenciDonemListesi: donemler }, programlar] = await Promise.all([al("DonemListesi/"), al("OgrenciProgamListesi/").catch(() => null)]);
  const hepsi = await Promise.all(donemler.map(async ({ akademikDonemId: donem }) => {
    const [harf, kayit] = await Promise.all([al(`Sinif/SinifHarfNotuListesi/${donem}`), al(`sinif/KayitliSinifListesi/${donem}`)]);
    const harfler = new Map((harf.sinifHarfNotuResultList ?? []).filter((x) => x.harfNotu).map((x) => [`${x.bransKodu} ${x.dersNo}`, x.harfNotu.trim()]));
    return { donem, harfler, kayitli: (kayit.kayitSinifResultList ?? []).map((s) => `${s.bransKodu} ${s.dersKodu}`) };
  }));
  const son = Math.max(...hepsi.filter((x) => x.kayitli.length).map((x) => x.donem));
  const dersler = hepsi.flatMap(({ donem, harfler, kayitli }) => [...[...harfler].map(([kod, harf]) => ({ kod, harf, donem })), ...(donem === son ? kayitli.filter((k) => !harfler.has(k)).map((kod) => ({ kod, harf: "", donem, suruyor: true })) : [])]);
  // Bu dönemki ders seçmeli grubunda denk koduyla yazılı olabilir.
  await Promise.all(dersler.filter((d) => d.suruyor).map(async (d) => { d.denk = await denkDersler(dersKoku(d.kod)).catch(() => []); }));
  return {
    sonDonem: donemler.find((d) => d.akademikDonemId === son)?.akademikDonemAdi ?? "",
    program: programlar?.ogrenciProgramBilgiListesi?.[0]?.programAdi?.replace(/\s+/g, " ").trim() ?? "",
    dersler,
  };
}

// Kepler'in kendi mezuniyet hesabı. Çift anadal ve yandalda birden çok program olur; biri okunamazsa diğeri yine gösterilir.
const tamamMi = (c) => { if (c?.statusCode) throw new Error(c.resultMessage || cv("Kepler bu bilgiyi vermedi.")); return c; };
// Herkese açık sayfalar çerezsiz ve Türkçe istenir: Kepler'in ya da tarayıcının dili İngilizceyse bile bölüm, dönem ve başlık adları tutar.
export const ACIK_ISTEK = { credentials: "omit", headers: { "Accept-Language": "tr-TR,tr;q=0.9" } };
export async function dersBilgiSayfasi(kod) {
  const [brans, no] = kod.split(" "), yanit = await fetch(`${OBS}/public/DersBilgi/DersBilgiSearch?bransKodu=${encodeURIComponent(brans)}&dersNo=${encodeURIComponent(no)}`, ACIK_ISTEK);
  if (!yanit.ok) throw new Error(cv`Kepler ${yanit.status}`);
  return new DOMParser().parseFromString(await yanit.text(), "text/html");
}
// Ders bilgisi sayfasındaki "Ders Denklikleri".
export async function denkDersler(kod) {
  const doc = await dersBilgiSayfasi(kod);
  const tablo = [...doc.querySelectorAll("table")].find((t) => /^Ders Denklikleri$|Equivalen/i.test(t.rows[0]?.textContent.trim() ?? "") && t.rows.length > 1);
  return [...new Set([...(tablo?.rows[1].textContent.matchAll(/\b[A-ZÇĞİÖŞÜ]{2,4} \d{3,4}[A-Z]*/g) ?? [])].map((m) => dersKoku(m[0])))];
}
export async function mezuniyetAl() {
  const al = await oturumlu();
  const programlar = tamamMi(await al("OgrenciProgamListesi/")).ogrenciProgramBilgiListesi ?? [];
  const sonuc = await Promise.allSettled(programlar.map(async (p) => ({ id: p.ogrenciProgramId, ad: (p.programAdi ?? "").replace(/\s+/g, " ").trim(), ...mezuniyetKur(tamamMi(await al(`MezuniyetimeNeKaldi/${p.ogrenciProgramId}`)).mezuniyetimeNeKaldiBilgi) })));
  const okunan = sonuc.filter((s) => s.status === "fulfilled").map((s) => s.value).filter((p) => p.satirlar.length);
  // Eksik seçmeli grupların dersleri: bu dönem alınan seçmeliler kalan sayılmasın diye.
  const eksikGrup = okunan.flatMap((p) => p.satirlar).filter((r) => !r.tamam && r.grup != null), grupKodlari = new Map(await Promise.all([...new Set(eksikGrup.map((r) => r.grup))].map(async (g) => [g, await grupDersleriAl(g).then((l) => l.map((d) => d.kod), () => [])])));
  for (const r of eksikGrup) r.grupKodlar = grupKodlari.get(r.grup);
  // Denkliği okunamayan ders yalnız kendi koduyla değerlendirilir.
  await Promise.all(okunan.flatMap((p) => p.satirlar).filter((r) => !r.tamam && r.kodlar.length).map(async (r) => { r.denk = await denkDersler(dersKoku(r.kodlar[0])).catch(() => []); }));
  if (!okunan.length) throw sonuc.find((s) => s.status === "rejected")?.reason ?? new Error(cv("Kepler'de mezuniyet bilgin görünmüyor."));
  return okunan;
}
// Aynı anda birçok istek hata verirse oturum yalnız bir kez tazelenir.
let tazeleme = { zaman: 0, is: null };
const tazele = () => { if (Date.now() - tazeleme.zaman > 6e4) tazeleme = { zaman: Date.now(), is: obsYenile(true).catch(() => {}) }; return tazeleme.is; };
// Oturum açık görünürken Kepler 500 verebiliyor: oturum tazelenip bir kez daha sorulur.
export async function grupDersleriAl(grup, yeniden = true) {
  const al = await oturumlu();
  if (yeniden) {
    try { return await grupOku(al, grup); } catch (hata) {
      if (!(hata.kod >= 500)) throw hata;
      await tazele();
      return grupDersleriAl(grup, false);
    }
  }
  return grupOku(al, grup);
}
async function grupOku(al, grup) {
  return (tamamMi(await al(`GrupDersBilgi/${grup}`)).grupDersBilgiList ?? []).map((d) => ({ kod: String(d.dersKodu ?? "").replace(/\s+/g, " ").trim(), ad: d.dersAdi ?? "", kredi: d.kredisi }));
}
export async function stajAl() {
  const al = await oturumlu();
  return (tamamMi(await al("StajBilgi")).ogrenciStajBilgiList ?? []).map((s) => ({ tur: s.stajTipi ?? "", gun: s.tamamlananGunSayisi, gerek: s.gerekliGunSayisi, bas: +new Date(s.baslangicTarihi), bit: +new Date(s.bitisTarihi), yer: s.stajYeri ?? "" }));
}
export async function danismanAl() {
  const al = await oturumlu();
  return (tamamMi(await al("DanismanBilgi")).ogrenciDanismanBilgiList ?? []).map((d) => ({ ad: `${d.adi ?? ""} ${d.soyadi ?? ""}`.replace(/\s+/g, " ").trim(), tur: d.danismanTipiTR ?? "", birim: d.akademikBirimAdiTR ?? "" }));
}

// Bütün dönemlerin dersleri ve harf notları, en yeni dönem önce.
export async function alinanlarAl() {
  const al = await oturumlu(), donemler = await donemleriAl();
  return Promise.all(donemler.map(async (d) => {
    const harfler = new Map(((await al(`Sinif/SinifHarfNotuListesi/${d.id}`)).sinifHarfNotuResultList ?? []).map((x) => [String(x.crn), String(x.harfNotu ?? "").trim()]));
    return { id: d.id, ad: d.ad.replace(/^(\d{4}) (\d{4})/, "$1-$2"), dersler: d.dersler.map((x) => ({ kod: x.kod, ad: x.ad, crn: String(x.crn), harf: harfler.get(String(x.crn)) ?? "" })) };
  }));
}

export async function donemNotlari(donem) {
  const al = await oturumlu();
  const [harf, ...notlar] = await Promise.all([
    al(`Sinif/SinifHarfNotuListesi/${donem.id}`), ...donem.dersler.map((d) => al(`Sinif/SinifDonemIciNotListesi/${d.no}`)),
  ]);
  const harfler = new Map((harf.sinifHarfNotuResultList ?? []).map((x) => [String(x.crn), x.harfNotu]));
  // Sınıfın harf dağılımı yalnız harf notu açıklanan derslerde vardır; okunamazsa karne yine gösterilir.
  const dagilimlar = await Promise.all(donem.dersler.map(async (d) => {
    if (!harfler.get(d.crn)) return null;
    try {
      const { sinifNotDagilimList: l } = await al(`Sinif/SinifNotDagilimi/${donem.id}/${d.crn}`);
      return l?.some((x) => x.sayi) ? l.map((x) => ({ harf: x.harfNotu, sayi: x.sayi })) : null;
    } catch { return null; }
  }));
  return donem.dersler.map((d, i) => ({
    ...d, harf: harfler.get(d.crn) || "", dagilim: dagilimlar[i],
    notlar: (notlar[i].sinifDonemIciNotListesi ?? []).filter((n) => n.not != null && n.not !== "").map((n) => ({
      ad: n.degerlendirmeOlcutuAdi.trim(), puan: n.not, yuzde: n.degerlendirmeKatkisi, ortalama: n.ortalama,
      sapma: n.standartSapma, sira: n.sinifSirasi, sayi: n.ogrenciSayisi,
    })),
  }));
}

// Kepler yalnız hocanın girdiği haftaları listeler. saatler: "hafta#gün" -> [1, 0, …], gün 0 pazartesidir.
function yoklamaCevir({ sinifOgrenciYoklama: y }) {
  const saatler = {};
  for (const x of y?.yoklamaHaftaListe ?? []) for (const z of x.yoklamaSinifZamanListe ?? []) {
    const liste = [...(z.yoklamaSaatListesi ?? [])].sort((a, b) => a.saat - b.saat).map((s) => (s.katildiMi ? 1 : 0));
    if (liste.length) saatler[`${x.hafta}#${(z.gunId + 6) % 7}`] = liste;
  }
  return { saatler, genel: parseFloat(String(y?.genelKatilim ?? "").replace("%", "")) || null };
}
export async function keplerYoklamaAl(no) {
  const al = await oturumlu();
  return { no, ...yoklamaCevir(await al(`Sinif/SinifOgrenciYoklama/${no}`)) };
}

export async function obsTara(ilerleme = () => {}) {
  try {
    const anahtar = await jeton();
    if (!anahtar) return { giris: false };
    const al = (yol) => getir(anahtar, yol);

    const { ogrenciDonemListesi: donemler } = await al("DonemListesi/");
    // En yeni iki dolu dönem: yeni dönemin kaydı açıldığında eskisinin notları hâlâ giriliyor olabilir.
    const siniflar = [], dolular = [];
    for (const d of [...donemler].sort((a, b) => b.akademikDonemId - a.akademikDonemId)) {
      const { kayitSinifResultList: liste } = await al(`sinif/KayitliSinifListesi/${d.akademikDonemId}`);
      ilerleme();
      if (!liste?.length) continue;
      siniflar.push(...liste);
      dolular.push({ id: d.akademikDonemId, liste });
      if (dolular.length === 2) break;
    }

    const ogeler = [], okunan = [], hatali = [];
    for (const s of siniflar) {
      const sayfa = `obs:${s.sinifId}`;
      try {
        const { sinifDonemIciNotListesi: notlar } = await al(`Sinif/SinifDonemIciNotListesi/${s.sinifId}`);
        for (const n of notlar ?? []) {
          if (n.not == null || n.not === "") continue;
          const olcu = {
            yuzde: n.degerlendirmeKatkisi, ortalama: n.ortalama, sapma: n.standartSapma,
            sira: n.sinifSirasi, sayi: n.ogrenciSayisi,
          };
          ogeler.push({
            id: `${OBS_NOTLAR}#${s.sinifId}#${n.sinifBasariDegerlendirmeOlcutuId}`,
            tur: "not", kaynak: "Kepler", baslik: n.degerlendirmeOlcutuAdi,
            ayrinti: notAyrintisi(n.not, olcu), olcu: { puan: n.not, ...olcu },
            imza: String(n.not), url: OBS_NOTLAR, sayfa, ders: sayfa,
          });
        }
        okunan.push(sayfa);
      } catch {
        hatali.push(sayfa);
      }
      ilerleme();
    }
    // Okunamayan ders burada yer almaz, eski yoklaması kalır.
    const yoklama = {};
    await Promise.all((dolular[0]?.liste ?? []).map(async (s) => {
      try { yoklama[s.crn] = { no: s.sinifId, ...yoklamaCevir(await al(`Sinif/SinifOgrenciYoklama/${s.sinifId}`)) }; } catch { hatali.push(`obs:yoklama:${s.sinifId}`); }
      ilerleme();
    }));
    // Harf notları ve final takvimi: bildirim için öğe, panel için liste.
    const harfler = [], finaller = [];
    const bolum = async (sayfa, yol, ekle) => {
      try {
        ekle(await al(yol));
        okunan.push(sayfa);
      } catch {
        hatali.push(sayfa);
      }
      ilerleme();
    };
    for (const { id } of dolular) {
      const sayfa = `obs:harf:${id}`;
      await bolum(sayfa, `Sinif/SinifHarfNotuListesi/${id}`, (v) => {
        for (const h of v.sinifHarfNotuResultList ?? []) {
          if (!h.harfNotu) continue;
          const satir = { crn: h.crn, kod: h.dersKodu, ad: h.dersAdiTR, harf: h.harfNotu };
          harfler.push(satir);
          ogeler.push({
            id: `${OBS_HARF}#${id}#${h.crn}`, tur: "harf", kaynak: "Kepler", baslik: `${satir.kod} ${satir.ad}`,
            ayrinti: satir.harf, imza: satir.harf, url: OBS_HARF, sayfa, ders: sayfa,
          });
        }
      });
    }
    if (dolular.length) {
      const { id } = dolular[0];
      const sayfa = `obs:final:${id}`;
      await bolum(sayfa, `Takvim/FinalTakvimi?donemId=${id}`, (v) => {
        for (const f of v.finalBilgiList ?? []) {
          const yer = [...new Set((f.finalMekanList ?? []).map((m) =>
            m.binaAdi === m.derslikKodu ? m.binaAdi : `${m.binaAdi} ${m.derslikKodu}`))].join(", ");
          const satir = { crn: f.crn, kod: f.dersKodu, ad: f.dersAdiTR, baslangic: f.baslangicTarihi, bitis: f.bitisTarihi, yer };
          finaller.push(satir);
          ogeler.push({
            id: `${OBS_FINAL}#${id}#${f.crn}`, tur: "final", kaynak: "Kepler", baslik: `${satir.kod} ${satir.ad}`,
            ayrinti: `${tarihSaat(satir.baslangic)} · ${yer}`, imza: `${satir.baslangic}|${yer}`,
            url: OBS_FINAL, sayfa, ders: sayfa,
          });
        }
      });
    }
    let program;
    if (dolular.length) {
      try {
        const { kayitSinifResultList: takvim } = await al(`Takvim/DersTakvimi/${dolular[0].id}`);
        program = (takvim ?? []).map((s) => ({
          url: `obs:${s.id}`, crn: s.crn, kod: `${s.bransKodu} ${s.dersKodu}`, ad: s.dersAdiTR,
          donemBitis: s.donemBitisTarihi,
          dilimler: (s.sinifYerZaman ?? []).map((z) => ({
            gun: GUNLER.indexOf(z.gunAdiTR), bas: z.baslangicSaati, bit: z.bitisSaati,
            yer: [z.binaAdi, z.mekanKapiTabelasi].filter(Boolean).join(" "), kampus: z.kampusAdi || "",
          })).filter((z) => z.gun >= 0 && z.bit > z.bas),
        }));
      } catch { /* program eski hâliyle kalır */ }
      ilerleme();
    }

    const dersler = siniflar.map((s) => ({
      url: `obs:${s.sinifId}`, crn: s.crn, ad: s.dersAdiTR,
      kod: `${s.bransKodu} ${s.dersKodu}`, sube: `CRN: ${s.crn}`, donem: s.akademikDonemAdi,
    }));
    return { giris: true, dersler, ogeler, okunan, hatali, yoklama, ekler: { program, finaller, harfler } };
  } catch (hata) {
    if (hata instanceof OturumKapali) return { giris: false };
    return { hata: hata.message };
  }
}

// Dönem dönem kredi ve ortalamalar. Program adı ile ders kaydı durumunu ayrı bir uç verir.
export async function akademikDurumAl() {
  const al = await oturumlu(), duz = (s) => String(s ?? "").replace(/\s+/g, " ").trim(), sayi = (n) => (n == null || n === "" || !Number.isFinite(Number(n)) ? null : Number(n));
  const [durum, kayit] = await Promise.all([al("KayitDurumu").then(tamamMi), al("DersKayitDurumu").then(tamamMi).catch(() => null)]);
  const kayitlar = kayit?.dersKayitDurumuList ?? [];
  const l = (durum.kayitDurumuList ?? []).map((p, i, hepsi) => {
    const k = kayitlar.find((x) => duz(x.akademikProgramAdi) && duz(x.akademikProgramAdi) === duz(p.akademikProgramAdi)) ?? (hepsi.length === kayitlar.length ? kayitlar[i] : null);
    const donemler = new Map();
    for (const d of p.kayitDurumuDonemList ?? []) donemler.set(d.akademikDonemKodu, { kod: d.akademikDonemKodu, ad: duz(d.akademikDonemAdi), sinif: duz(d.sinifSeviye), kredi: sayi(d.verilenKredi), ort: sayi(d.donemlikNotOrtalamasi), genel: sayi(d.genelNotOrtalamasi), kayit: "" });
    for (const d of k?.dersKayitDurumuDonemList ?? []) donemler.set(d.akademikDonemKodu, { kod: d.akademikDonemKodu, ad: duz(d.akademikDonemAdi), sinif: "", kredi: null, ort: null, genel: null, ...donemler.get(d.akademikDonemKodu), kayit: duz(d.dersKayitDurumu) });
    return { ad: duz(p.akademikProgramAdi) || duz(k?.akademikProgramAdi), birim: duz(p.fakulteAdi) || duz(k?.fakulteAdi), durum: duz(p.durum) || duz(k?.durum), donemler: [...donemler.values()].sort((a, b) => Number(b.kod) - Number(a.kod)) };
  });
  if (!l.length) throw new Error(cv("Kepler'de akademik durum bilgin görünmüyor."));
  return l;
}
// Borç ve belgeler yalnız pencerede gösterilir, saklanmaz.
export async function borcAl() {
  const al = await oturumlu();
  const donemler = ((await al("DonemListesi/")).ogrenciDonemListesi ?? []).filter((d) => d.donemKodu);
  const l = await Promise.all(donemler.map(async (d) => (tamamMi(await al(`BorcBilgisi/${d.donemKodu}`)).ogrenciBorcList ?? []).map((b) => ({ donem: d.akademikDonemAdi ?? "", tur: b.borcTipi ?? "", tutar: b.borcMiktari, son: +new Date(b.sonOdemeTarihi) || 0, odendi: b.odendiMi === true, odeme: +new Date(b.odemeTarihi) || 0, durum: b.borcDurumu ?? "" }))));
  return l.flat();
}
// ad: TranskriptOnizleme, TranskriptIngilizceOnizleme ya da MikroKrediOnizleme
export async function belgeAl(ad) {
  const al = await oturumlu(), { belgeAsByteArray: b } = tamamMi(await al(`Belgeler/${ad}`));
  if (!b) throw new Error(cv("Kepler bu belgeyi vermedi."));
  return new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: "application/pdf" });
}
// Kepler'in verdiği kayıt aralığı; tarih henüz belli değilse null.
export async function kayitZamaniAl() {
  const al = await oturumlu(), k = (await al("Takvim/KayitZamaniKontrolu")).kayitZamanKontrolResult;
  const bas = Date.parse(k?.baslangicTarihi ?? ""), bit = Date.parse(k?.bitisTarihi ?? "");
  return bas ? { bas, bit: bit || 0, acik: k.ogrenciSinifaKayitOlabilir === true } : null;
}

// Ders kayıt denemelerinin sonucu. İstekteki kimlik numarası alınmaz.
let KAYIT_SONUCU;
dilde(() => { KAYIT_SONUCU = { VAL01: cv("Öğrencilik engelin var"), VAL02: cv("Kayıt zamanın değildi"), VAL03: cv("Bu dersi bu dönem zaten alıyorsun"), VAL04: cv("Ders planında yok"), VAL05: cv("Kredi sınırını aşıyor"), VAL06: cv("Kontenjan dolu"), VAL07: cv("Bu dersten AA ile geçmişsin"), VAL08: cv("Ders bölümüne açık değil"), VAL09: cv("Saati başka dersinle çakışıyor"), VAL10: cv("Bu CRN'e kayıtlı değildin"), VAL11: cv("Önşartı sağlamıyorsun"), VAL12: cv("Ders bu dönem açık değil"), VAL14: cv("Sistem geçici olarak kapalıydı"), VAL16: cv("Süren başka bir işlem vardı"), VAL17: cv("Sistem bakımdaydı"), VAL18: cv("Özellik engeli var"), VAL19: cv("Lisans dersi olduğu için alınamadı"), VAL21: cv("Çok sık denedin, bir saat beklemen istendi"), VAL22: cv("CC ve üstü aldığın ders yükseltmeye alınamaz"), VAL23: cv("Bu ders grubundan alınabilecek sayı doldu") }; });
export async function kayitGecmisiAl() {
  const al = await oturumlu();
  const [istekler, donemler] = await Promise.all([al("Sinif/DersKayitIstekleri"), al("DonemListesi/")]);
  // CRN'in ders kodu yalnız kayıtlı olduğun derslerden bilinir.
  const siniflar = await Promise.all((donemler.ogrenciDonemListesi ?? []).slice(0, 4).map((d) => al(`sinif/KayitliSinifListesi/${d.akademikDonemId}`).then((x) => x.kayitSinifResultList ?? [], () => [])));
  const dersler = new Map(siniflar.flat().map((s) => [String(s.crn), `${s.bransKodu} ${s.dersKodu}`]));
  return (istekler.dersKayitIstekListesi ?? []).map((i) => ({
    zaman: +new Date(i.timeStamp) || 0,
    sonuclar: [["ecrnResultList", cv("Ekleme")], ["scrnResultList", cv("Bırakma")]].flatMap(([alan, islem]) => (i.responseBody?.[alan] ?? []).map((r) => ({ islem, crn: String(r.crn), ders: dersler.get(String(r.crn)) ?? String(r.resultData?.doAlinanDers ?? "").trim(), oldu: r.statusCode === 0, neden: r.statusCode === 0 ? "" : KAYIT_SONUCU[r.resultCode] ?? r.resultCode ?? cv("Yapılamadı") }))),
  })).filter((i) => i.sonuclar.length).sort((a, b) => b.zaman - a.zaman);
}
