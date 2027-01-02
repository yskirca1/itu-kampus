// Kepler'in "Mezuniyetime Ne Kaldı" cevabı ve ders önerisi kuralları. Ağ ve ekran burada yok.
import { cv, dilde } from "./dil.js";
import { kok, gectiMi } from "./onsart.js";

const KOD = /^[A-ZÇĞİÖŞÜ]{2,4} ?\d{3,4}[A-Z]*$/;
const duz = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const no = (s) => { const n = parseFloat(String(s ?? "").replace(",", ".")); return Number.isFinite(n) ? n : null; };

// Kepler sayfasının kendi gösterdiği satırlar: aynı dersin Türkçesi ve İngilizcesi tek satırdır.
export function mezuniyetKur(b) {
  const plan = b?.dersPlaniVM ?? {}, ham = b?.checkMetMezuniyetList ?? [], gorulen = new Set(), satirlar = [];
  for (const x of ham) {
    if (x.dersId != null) { if (gorulen.has(x.dersId)) continue; gorulen.add(x.dersId); }
    const ayni = x.dersId != null ? ham.filter((y) => y.dersId === x.dersId) : [x], tamam = ayni.some((y) => y.isMet === true), asil = ayni.find((y) => y.isMet === true) ?? x;
    satirlar.push({
      donem: Number(x.donemNo) || 0, sira: x.siraNo ?? 0, ad: duz(asil.dersAdi), kredi: no(asil.kredisi), harf: duz(asil.harfNotu), tamam,
      kodlar: [...new Set(ayni.map((y) => duz(y.bransKodu)).filter((k) => KOD.test(k)))], grup: x.grupId ?? null, grupAdi: duz(asil.grupName),
    });
  }
  satirlar.sort((p, q) => p.donem - q.donem || p.sira - q.sira);
  const olcut = [
    ["Kredi", no(b?.metKrediTotal), no(plan.gerekliMezuniyetKredisi)], ["Ders", no(b?.tamamlananDersSayisi), no(b?.toplamDersSayisi)],
    ["İngilizce kredisi", no(b?.metIngKrediTotal), no(plan.gerekliIngilizceKredi)], ["Ortalama", no(b?.gpa), no(plan.gerekliMinGPA)], ["Staj günü", no(b?.ogrenciTamamlananStaj), no(plan.gerekliStajGunu)],
  ].filter(([, var_, gerek]) => var_ != null && gerek > 0).map(([ad, var_, gerek]) => ({ ad, var: var_, gerek }));
  return { plan: duz(plan.dersPlaniBaslik), olcut, satirlar };
}

// Kepler, dil ayarına göre "2026-2027 Güz Dönemi" ya da "2026-2027 Fall Semester" yazar.
const MEVSIM = [/güz|fall|autumn/i, /bahar|spring/i, /yaz|summer/i];
export function donemNo(ad) {
  const yil = /(\d{4})(?:\s*-\s*|\s)\d{4}/.exec(duz(ad))?.[1], sira = MEVSIM.findIndex((m) => m.test(duz(ad)));
  return yil && sira >= 0 ? Number(yil) * 3 + sira : null;
}
// Program, öğrencinin son kayıtlı döneminden yeni değilse öneri yapılmaz: o dersler bu dönemin dersleridir.
export function programYeniMi(programDonemi, sonDonem) {
  const p = donemNo(programDonemi), s = donemNo(sonDonem);
  return p == null || s == null ? null : p > s;
}

// denk: Kepler'in denk saydığı dersler (IND 305 yerine END 305 gibi).
export const butunKodlar = (r) => [...r.kodlar, ...(r.denk ?? [])];
const suren = (r, gecmis) => butunKodlar(r).map((k) => gecmis?.get(kok(k))).find((g) => g?.suruyor);
// Plandaki derslerinin yarısından çoğu bitmiş ya da sürüyor olan son yarıyıl.
export function yariyil(satirlar, gecmis) {
  let son = 0;
  for (const [d, l] of Map.groupBy(satirlar.filter((r) => r.donem > 0), (r) => r.donem)) {
    if (l.filter((r) => r.tamam || suren(r, gecmis)).length * 2 > l.length) son = Math.max(son, d);
  }
  return son;
}

// Bu dönem alınan dersler eksik seçmelilere dağıtılır; bir ders yalnız bir yere sayılır. Az seçeneği kalan grup önce seçer.
function secmeliEsle(satirlar, gecmis) {
  const alinan = [...(gecmis ?? [])].filter(([, d]) => d.suruyor);
  const eksik = satirlar.filter((r) => !r.tamam), dolu = new Set(eksik.filter((r) => r.grup == null).map((r) => suren(r, gecmis)).filter(Boolean).map((g) => kok(g.kod)));
  const aday = eksik.filter((r) => r.grup != null).map((r) => { const g = new Set((r.grupKodlar ?? []).map(kok)); return [r, alinan.filter(([k, d]) => !dolu.has(k) && [k, ...(d.denk ?? [])].some((x) => g.has(x))).map(([k]) => k)]; }).sort((a, b) => a[1].length - b[1].length);
  const sonuc = new Map();
  for (const [r, l] of aday) { const k = l.find((x) => !dolu.has(x)); if (k) { dolu.add(k); sonuc.set(r, gecmis.get(k)); } }
  return sonuc;
}

// Bu dönem aldıklarının hepsini geçersen kartlara eklenecekler. Ortalama ve staj tahmin edilmez.
// İngilizce dersin kodu E ile biter.
export function donemKazanci(kalan) {
  const l = kalan.filter((r) => r.suruyor), topla = (x) => x.reduce((t, r) => t + (r.kredi ?? 0), 0);
  return { "Kredi": topla(l), "Ders": l.length, "İngilizce kredisi": topla(l.filter((r) => /\d[A-Z]*E$/.test(r.alinanKod))) };
}

// Kalanlar, önem sırasıyla. oncelik: 0 kalınan ders, 1 geride kalan zorunlu, 2 sıradaki yarıyıl, 3 daha sonrası.
export function kalanlar(satirlar, gecmis) {
  const simdi = yariyil(satirlar, gecmis), secilen = secmeliEsle(satirlar, gecmis);
  return satirlar.filter((r) => !r.tamam).map((r) => {
    const s = r.grup == null ? suren(r, gecmis) : secilen.get(r), kayit = r.kodlar.map((k) => gecmis?.get(kok(k))).find(Boolean), harf = r.harf || kayit?.harf || kayit?.oncekiHarf || "";
    const secmeli = r.grup != null, kaldi = !secmeli && !!harf && !gectiMi(harf);
    const oncelik = kaldi ? 0 : r.donem <= simdi ? 1 : r.donem === simdi + 1 ? 2 : 3;
    return { ...r, secmeli, suruyor: !!s, alinanKod: s?.kod ?? "", surenKod: s && !r.kodlar.some((k) => kok(k) === kok(s.kod)) ? s.kod : "", kaldi, harf, oncelik,
      neden: kaldi ? cv`${harf} ile kalmıştın` : secmeli ? cv`${r.donem}. yarıyıl seçmelin eksik` : cv`${r.donem}. yarıyıl zorunlusu` };
  }).sort((a, b) => a.oncelik - b.oncelik || a.donem - b.donem || a.sira - b.sira);
}

// Seçmeli grubun anlaşılır adı: "5th Semester Elective Course (Functional-MT)" → { tur: "Fonksiyonel seçmeli", alt: "5. yarıyıldan eksiğin" }
let SECMELI_TUR;
dilde(() => { SECMELI_TUR = [[/functional|fonksiyonel/i, cv("Fonksiyonel seçmeli")], [/analyti[ck]|analitik/i, cv("Analitik seçmeli")], [/\bITB\b|social|sosyal|humanit/i, cv("Sosyal seçmeli (ITB)")]]; });
export function secmeliAdi(ad, yariyili) {
  const tur = SECMELI_TUR.find(([k]) => k.test(ad))?.[1];
  const sade = duz(ad).replace(/^\d+(st|nd|rd|th)\s+Semester\s+/i, "").replace(/^\d+\.\s*Yarıyıl\s+/i, "").replace(/Elective Courses?/i, cv("Seçmeli ders"));
  return { tur: tur ?? sade, alt: yariyili > 0 ? cv`${yariyili}. yarıyıldan eksiğin` : "" };
}
