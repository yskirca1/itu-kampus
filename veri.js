// Depodaki ham kayıtlardan arayüzün kullandığı tek modeli kurar.
import { trTarih, sayi, gunEkle, haftaGunu, gunBasi } from "./arac.js";
import { yoklamaOzeti, yoklamaKur } from "./oku.js";
import { vizeKur, donemBittiMi } from "./vize.js";

const TONLAR = [255, 30, 155, 310, 75, 200, 350, 115, 280, 50, 175, 330];
// Ders rengi koduna bağlıdır: takvim, ödev, not, duyuru ve taslakta aynı ders hep aynı renktir.
// Türkçe ve İngilizce kodu (END 305, END 305E) aynı ders sayılır.
const tonlar = new Map(), tonKok = (kod) => String(kod ?? "").replace(/\s+/g, " ").trim().replace(/E$/, "");
const tonSirasi = (kod) => { let n = 0; for (const c of tonKok(kod)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return n % TONLAR.length; };
// dolu: aynı listede kullanılan renkler. Boş renk varsa iki ders aynı renge düşmez.
export function dersTonu(kod, dolu = new Set()) {
  const bilinen = tonlar.get(tonKok(kod));
  if (bilinen != null && !dolu.has(bilinen)) return bilinen;
  const ilk = tonSirasi(kod), bos = TONLAR.map((_, i) => TONLAR[(ilk + i * 5) % TONLAR.length]).filter((t) => !dolu.has(t));
  const uzak = (t) => [...dolu].every((u) => { const f = Math.abs(t - u); return Math.min(f, 360 - f) >= 35; });
  return bos.find(uzak) ?? bos[0] ?? TONLAR[ilk];
}
// Siteler CRN'yi kimi yerde sayı, kimi yerde metin verir; hep metin olarak karşılaştırılır.
const crnAl = (d) => String(d.crn ?? d.sube?.match(/CRN:\s*(\d+)/)?.[1] ?? "") || null;

// ENDÜSTRİ MÜHENDİSLİĞİ TASARIMI I -> Endüstri Mühendisliği Tasarımı I
function duzgunAd(ad) {
  if (ad !== ad.toLocaleUpperCase("tr") || ad.length < 6) return ad;
  return ad.split(" ").map((k) => (/^[IVX]+$/.test(k) ? k : k.charAt(0) + k.slice(1).toLocaleLowerCase("tr"))).join(" ");
}

export function modelKur(v) {
  const program = (v.kepler?.program ?? []).filter((p) => p.dilimler);
  const bilgiler = v.bilgiler ?? {};
  const kepDonem = new Map((v.keplerDersleri ?? []).map((d) => [crnAl(d), d.donem]));
  const simdikiDonem = program.length ? kepDonem.get(crnAl(program[0])) : v.keplerDersleri?.[0]?.donem;
  // Kepler okunduysa bu dönemin dersleri kayıtlı olunanlardır; Ninova'da kalan eski sınıflar ayrılır.
  const kayitli = new Set([...program.map(crnAl), ...[...kepDonem].filter(([, donem]) => donem && donem === simdikiDonem).map(([crn]) => crn)]);
  const crnProgram = new Map(program.map((p) => [crnAl(p), p]));
  const crnFinal = new Map((v.kepler?.finaller ?? []).filter((f) => f.crn).map((f) => [crnAl(f), f]));
  const crnHarf = new Map((v.kepler?.harfler ?? []).filter((x) => x.crn).map((x) => [crnAl(x), x.harf]));

  const ham = [...(v.dersler ?? [])];
  const varOlan = new Set(ham.map(crnAl));
  for (const p of program) if (!varOlan.has(crnAl(p))) ham.push({ url: p.url, crn: p.crn, kod: p.kod, ad: p.ad, donem: simdikiDonem });

  const dersler = ham.map((d) => {
    const crn = crnAl(d), p = crnProgram.get(crn), b = bilgiler[d.url] ?? {}, f = crnFinal.get(crn);
    return {
      url: d.url, kod: d.kod, ad: duzgunAd(d.ad), crn, sube: d.sube,
      eski: kayitli.size > 0 && !kayitli.has(crn), donem: d.donem,
      hoca: b.hoca ?? "", asistan: b.asistan ?? "", dersBasi: trTarih(b.baslangic), dersSonu: trTarih(b.bitis),
      programda: !!p, dilimler: (p?.dilimler ?? []).map((z) => ({ ...z, bit: z.bit % 10 === 9 ? z.bit + 1 : z.bit })), // Kepler 12:30 yerine 12:29 yazar
      donemBitis: p?.donemBitis ? new Date(p.donemBitis) : null,
      final: f && { bas: new Date(f.baslangic), bit: new Date(f.bitis), yer: f.yer },
      harf: crnHarf.get(crn), duyurular: [], dosyalar: [], notlar: [], mesajlar: [], yoklama: null,
    };
  });
  dersler.sort((a, b) => a.eski - b.eski || a.kod.localeCompare(b.kod, "tr"));
  tonlar.clear();
  const dolu = new Set();
  for (const d of dersler) { d.ton = dersTonu(d.kod, dolu); dolu.add(d.ton); if (!tonlar.has(tonKok(d.kod))) tonlar.set(tonKok(d.kod), d.ton); }
  const bul = new Map(dersler.map((d) => [d.url, d]));

  for (const o of Object.values(v.ogeler ?? {})) {
    const ders = bul.get(o.ders);
    const liste = ders && { duyuru: ders.duyurular, dosya: ders.dosyalar, not: ders.notlar, mesaj: ders.mesajlar }[o.tur];
    liste?.push({ ...o, tarih: trTarih(o.ayrinti), dersi: ders });
  }
  const yeni = (a, b) => (b.tarih ?? 0) - (a.tarih ?? 0);
  for (const d of dersler) {
    d.duyurular.sort(yeni);
    d.dosyalar.sort(yeni);
    d.mesajlar.sort(yeni);
    d.notlar = notlariBirlestir(d.notlar);
    d.ortalama = notOrtalamasi(d.notlar);
    const yoklama = yoklamaKur(v.yoklama?.[d.url], v.keplerYoklama?.[d.crn]);
    d.yoklama = yoklama ? yoklamaOzeti(yoklama, { bas: d.dersBasi, bit: d.dersSonu }) : null;
    d.sonHareket = [d.duyurular[0], d.dosyalar[0]].filter((x) => x?.tarih).sort(yeni)[0];
  }

  const finaller = dersler.filter((d) => d.final).sort((a, b) => a.final.bas - b.final.bas);
  const simdiki = dersler.filter((d) => !d.eski);
  return { hazir: program.length > 0, dersler, bul, finaller, vizeler: vizeKur(v.sinavlar, dersler), simdiki, donemBitti: donemBittiMi(v, simdiki, finaller, simdikiDonem), eskiler: dersler.filter((d) => d.eski), v };
}

// Ağırlığı yazan notlar varsa ağırlıklı, hiçbirinde yoksa düz ortalama.
export function notOrtalamasi(notlar) {
  const puanli = notlar.filter((n) => n.puan != null), agirlikli = puanli.filter((n) => n.yuzde);
  if (!puanli.length) return null;
  const liste = agirlikli.length ? agirlikli : puanli, pay = (n) => (agirlikli.length ? n.yuzde : 1);
  return { deger: liste.reduce((t, n) => t + n.puan * pay(n), 0) / liste.reduce((t, n) => t + pay(n), 0), agirlikli: agirlikli.length > 0, disarida: puanli.length - liste.length };
}

// Aynı sınav hem Ninova'ya hem Kepler'e girilmişse tek satır olur.
export function notlariBirlestir(notlar) {
  const sonuc = [];
  for (const n of notlar) {
    const olcu = n.olcu ?? { puan: String(n.ayrinti ?? "").split(" · ")[0] };
    const oge = {
      ad: n.baslik, url: n.url, kaynaklar: [n.kaynak ?? "Ninova"], metin: olcu.puan,
      puan: sayi(olcu.puan), yuzde: sayi(olcu.yuzde), ortalama: sayi(olcu.ortalama), sapma: sayi(olcu.sapma),
      sira: sayi(olcu.sira), sayi: sayi(olcu.sayi),
    };
    const ayni = sonuc.find((s) => s.ad.toLocaleLowerCase("tr").trim() === oge.ad.toLocaleLowerCase("tr").trim()
      && s.puan === oge.puan && !s.kaynaklar.includes(oge.kaynaklar[0]));
    if (!ayni) sonuc.push(oge);
    else {
      ayni.kaynaklar.push(...oge.kaynaklar);
      for (const k of ["yuzde", "ortalama", "sapma", "sira", "sayi"]) ayni[k] ??= oge[k];
    }
  }
  return sonuc;
}

// [ilk, ilk + gunSayisi) aralığındaki dersler ve finaller, zaman sırasıyla.
export function olaylar(model, ilk, gunSayisi) {
  const sonuc = [], ilkFinal = model.finaller[0]?.final.bas;
  for (let i = 0; i < gunSayisi; i++) {
    const gun = gunEkle(ilk, i);
    if (!model.donemBitti) for (const ders of model.simdiki) {
      // Ders sonu Ninova'da yazmıyorsa derslerin ilk finalle bittiği varsayılır.
      const son = ders.dersSonu ?? (ilkFinal ? gunEkle(ilkFinal, -1) : ders.donemBitis);
      if (son && gun > gunBasi(son)) continue;
      for (const z of ders.dilimler) if (z.gun === haftaGunu(gun)) sonuc.push({ ...z, tur: "ders", ders, gun });
    }
    for (const ders of model.finaller) {
      if (+gunBasi(ders.final.bas) === +gun) sonuc.push(finalOlayi(ders));
    }
    // Saati belli olmayan vize ızgaraya giremez; saatsizVizeler ile ayrıca gösterilir.
    for (const v of model.vizeler) if (v.bas != null && +v.gun === +gun) sonuc.push({ ...v });
  }
  return sonuc.sort((a, b) => a.gun - b.gun || a.bas - b.bas);
}
const dk = (t) => t.getHours() * 60 + t.getMinutes();
export const saatsizVizeler = (model, ilk, gunSayisi) => model.vizeler.filter((v) => v.bas == null && v.gun >= ilk && v.gun < gunEkle(ilk, gunSayisi));
export const finalOlayi = (ders) => ({
  tur: "final", ders, gun: gunBasi(ders.final.bas), bas: dk(ders.final.bas), bit: dk(ders.final.bit), yer: ders.final.yer,
});
