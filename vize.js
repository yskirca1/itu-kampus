// Sınavların ekransız kısmı: elle eklenen vizeler, hangi haftada olunduğu ve kaç gün kaldığı. Arka plan da kullanır.
// Kayıt (depoda "sinavlar"): { id, crn, url, kod, gun: "2027-03-15", bas: dakika | null, yer }. Saati ve yeri belli olmayabilir.
import { gunBasi, gunFarki, haftaGunu, gunEkle } from "./arac.js";

const iki = (n) => String(n).padStart(2, "0");
export const gunOku = (s) => { const [y, a, g] = String(s).split("-").map(Number); return new Date(y, a - 1, g); };
export const gunYaz = (t) => `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
// "13:30", "13.30", "1330", "9" → dakika; boşsa null, anlaşılmazsa NaN.
export function saatOku(metin) {
  const s = String(metin ?? "").trim();
  if (!s) return null;
  const m = /^(\d{1,2})(?:[:.]?(\d{2}))?$/.exec(s);
  return m && m[1] < 24 && (m[2] ?? 0) < 60 ? m[1] * 60 + Number(m[2] ?? 0) : NaN;
}

const SURE = 120; // bitiş saati sorulmaz; takvimde iki saatlik yer kaplar
export const vizeKur = (kayitlar, dersler) => (kayitlar ?? []).flatMap((k) => {
  const ders = dersler.find((d) => !d.eski && ((k.crn && d.crn === k.crn) || d.url === k.url));
  return ders ? [{ tur: "vize", ders, gun: gunOku(k.gun), bas: k.bas ?? null, bit: k.bas == null ? null : Math.min(k.bas + SURE, 1439), yer: k.yer ?? "", kayit: k }] : [];
}).sort((a, b) => a.gun - b.gun || (a.bas ?? 0) - (b.bas ?? 0));

const dk = (t) => t.getHours() * 60 + t.getMinutes();
// Vizeler ve finaller birlikte. anahtar tarihi de içerir: sınav başka güne alınırsa hatırlatma baştan başlar.
export const sinavListesi = (model) => [
  ...model.vizeler.map((v) => ({ ...v, anahtar: `vize-${v.kayit.id}-${v.kayit.gun}` })),
  ...model.finaller.map((d) => ({ tur: "final", ders: d, gun: gunBasi(d.final.bas), bas: dk(d.final.bas), bit: dk(d.final.bit), yer: d.final.yer, anahtar: `final-${d.crn}-${gunYaz(d.final.bas)}` })),
].sort((a, b) => a.gun - b.gun || (a.bas ?? 0) - (b.bas ?? 0));
export const gectiMi = (s, simdi = new Date()) => gunFarki(simdi, s.gun) < 0 || (gunFarki(simdi, s.gun) === 0 && s.bit != null && s.bit < dk(simdi));

// Bir hafta, üç gün ve bir gün kala. Tarayıcı o gün kapalıysa açılınca sıradaki söylenir.
export const asama = (s, simdi = new Date()) => { const k = gunFarki(simdi, s.gun); return k <= 1 ? 1 : k <= 3 ? 3 : k <= 7 ? 7 : null; };

// Programda gösterilen hafta. Hafta sonu gelecek hafta gösterilir; o hafta sonu sınav kaldıysa bu hafta kalır.
// Sınavı olan haftada cumartesi ve pazar da görünür.
export function programHaftasi(model, simdi = new Date()) {
  const bugun = gunBasi(simdi), hg = haftaGunu(bugun), liste = sinavListesi(model), icinde = (p) => (s) => s.gun >= p && s.gun < gunEkle(p, 7);
  let ilk = gunEkle(bugun, -hg);
  // Dönem bitince sıradaki sınavın haftası; sınav kalmadıysa hafta çizilmez.
  if (model.donemBitti) {
    const s = liste.find((x) => !gectiMi(x, simdi));
    return s ? { ilk: gunEkle(s.gun, -haftaGunu(s.gun)), gunSayisi: 7 } : { ilk, gunSayisi: 0 };
  }
  if (hg > 4 && !liste.some((s) => icinde(ilk)(s) && !gectiMi(s, simdi))) ilk = gunEkle(ilk, 7);
  return { ilk, gunSayisi: liste.some(icinde(ilk)) ? 7 : 5 };
}

// Programdaki dönemin dersleri bitti mi? Kepler'deki dönem adı ("2026-2027 Güz Dönemi") İTÜ takvimindeki "Güz Yarıyılı Sonu" ile
// eşlenir; yeni dönemin programı gelince ad değişir, dersler geri gelir. Takvim okunmadıysa son dersin bittiği güne bakılır.
export function donemBittiMi(v, simdiki, finaller, donem, simdi = new Date()) {
  const dersler = simdiki.filter((d) => d.dilimler.length), bugun = gunBasi(simdi);
  if (!dersler.length || dersler.some((d) => d.dersBasi > bugun)) return false;
  const m = /(\d{4})\s*-\s*(\d{4}).*?(Güz|Bahar)/.exec(donem ?? "");
  const son = m && (v[`akademik${v.akademikTur ?? 15}`] ?? []).find((x) => x.ad === `${m[3]} Yarıyılı Sonu` && x.bit > +new Date(m[1], 7, 1) && x.bit < +new Date(m[2], 7, 1));
  if (son) return +bugun > son.bit;
  const bitisler = dersler.map((d) => d.dersSonu ?? (finaller[0] ? gunEkle(finaller[0].final.bas, -1) : d.donemBitis));
  return bitisler.every((t) => t && bugun > gunBasi(t));
}

// Dönemin kaçıncı haftası: önce İTÜ takvimindeki "… Yarıyılı Başlangıcı" ve "… Yarıyılı Sonu", yoksa Ninova'daki sınıf tarihleri.
export function donemHaftasi(v, model, simdi = new Date()) {
  const liste = v.akademik15 ?? [], bugun = +gunBasi(simdi);
  let bas = Math.max(...liste.filter((x) => /Yarıyılı Başlangıcı$/.test(x.ad) && x.bas <= bugun).map((x) => x.bas));
  let bit = bas > 0 ? Math.min(...liste.filter((x) => /Yarıyılı Sonu$/.test(x.ad) && x.bit > bas).map((x) => x.bit)) : 0;
  if (!(bas > 0) || !Number.isFinite(bit)) {
    const l = model.simdiki.filter((d) => d.dersBasi && d.dersSonu);
    if (!l.length) return null;
    bas = Math.min(...l.map((d) => +d.dersBasi)); bit = Math.max(...l.map((d) => +d.dersSonu));
  }
  if (bugun < bas || bugun > bit) return null;
  const ilk = new Date(bas), pazartesi = gunEkle(ilk, -haftaGunu(ilk));
  return { no: Math.floor(gunFarki(pazartesi, simdi) / 7) + 1, bas: gunYaz(ilk) };
}
// Vizesi girilmemiş dersler; hepsi girildiyse haftalık soru sorulmaz.
export const vizesizDersler = (model) => model.simdiki.filter((d) => d.programda && !model.vizeler.some((x) => x.ders === d));
