import { cv, EN, dilde } from "./dil.js";
// Ders programı satırları, önşart ifadeleri ve denetimler. Ağ ve ekran burada yok.
const temiz = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
const GUNLER = [["Pazartesi", "Monday"], ["Salı", "Tuesday"], ["Çarşamba", "Wednesday"], ["Perşembe", "Thursday"], ["Cuma", "Friday"], ["Cumartesi", "Saturday"], ["Pazar", "Sunday"]];
export let GUN_ADI;
dilde(() => { GUN_ADI = GUNLER.map(([tr, en]) => (EN ? en : tr)); }); // ekranda görünen

// END 331E ile END 331 aynı dersin İngilizce ve Türkçesidir.
export const kok = (kod) => kod.replace(/\s+/g, " ").trim().replace(/E$/, "");

// Bir hücrede birden çok gün varsa <br> ile ayrılır; saat, bina ve derslik aynı sırayla gider.
function satirlar(hucre) {
  const kopya = hucre.cloneNode(true);
  kopya.querySelectorAll("br").forEach((x) => x.replaceWith("\n"));
  return kopya.textContent.split("\n").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
}
const dakika = (s) => { const m = /^(\d\d):(\d\d)$/.exec(s); return m ? m[1] * 60 + +m[2] : null; };
const bos = (s) => !s || /^-+$|^undeclared$/i.test(s);

export function programiAyikla(doc) {
  return [...doc.querySelectorAll("table tr")].flatMap((tr) => {
    const c = tr.cells;
    if (c.length < 15 || !/^\d+$/.test(temiz(c[0]))) return [];
    const [binalar, gunler, saatler, derslikler] = [5, 6, 7, 8].map((i) => satirlar(c[i]));
    const dilimler = gunler.flatMap((g, i) => {
      const gun = GUNLER.findIndex((ad) => ad.includes(g)), [bas, bit] = (saatler[i] ?? "").split("/").map(dakika);
      // Site 12:30 yerine 12:29 yazar.
      return gun < 0 || bas == null || bit == null ? [] : [{ gun, bas, bit: bit % 10 === 9 ? bit + 1 : bit, yer: [binalar[i], derslikler[i]].filter((x) => !bos(x)).join(" ") }];
    });
    const programlar = temiz(c[12]);
    return [{
      crn: temiz(c[0]), kod: temiz(c[1]), ad: temiz(c[2]), yontem: temiz(c[3]), hoca: temiz(c[4]).replace(/ ,/g, ",").replace(/^-+$/, ""), dilimler,
      kontenjan: Number(temiz(c[9])) || 0, yazilan: Number(temiz(c[10])) || 0,
      programlar: bos(programlar) ? [] : programlar.split(",").map((s) => s.trim()).filter(Boolean),
      onsartli: !bos(temiz(c[13])), kredili: !bos(temiz(c[14])),
    }];
  });
}

// Önşart sayfası: ders kodu -> { ifade, kredi }
export function onsartlariAyikla(doc) {
  const sonuc = new Map();
  for (const tr of doc.querySelectorAll("table tr")) {
    if (tr.cells.length < 4 || tr.cells[0].tagName !== "TD") continue;
    const kayit = { metin: temiz(tr.cells[2]), kredi: parseFloat(temiz(tr.cells[3]).replace(",", ".")) || 0 };
    for (const a of tr.cells[0].querySelectorAll("a")) sonuc.set(temiz(a), kayit);
  }
  return sonuc;
}

// "( END 232 MIN. DD Veya END 232E MIN. DD ) Veya IND 232E MIN. DD" -> { veya: [{ ders, min }, …] }
export function onsartCozumle(metin) {
  if (bos(metin) || metin === "Yok") return null;
  // Sitede birkaç ifade "Veya (…)" diye başlar, birkaç derste de en düşük not yazmaz: ikincisinde dersi geçmek yeter sayılır.
  metin = metin.replace(/^(?:Veya|Ve|Or|And)\b\s*/, "").replace(/\b([A-ZÇĞİÖŞÜ_]{2,6} \d{3}[A-Z]*)(?=\s*(?:\)|$|(?:Veya|Ve|Or|And)\b))/g, "$1 MIN. DD");
  const parca = metin.match(/\(|\)|\b(?:Veya|Ve|Or|And)\b|(?:(?!\b(?:Veya|Ve|Or|And)\b)[^()])+?MIN\. ?[A-Z]{2}\+?/g) ?? [];
  // Tanınmayan bir şey kaldıysa ifade yanlış okunmasın diye hiç yorumlanmaz.
  if (parca.join("").replace(/\s/g, "") !== metin.replace(/\s/g, "")) throw new Error(cv("Önşart okunamadı"));
  let i = 0;
  const birles = (ad, liste) => { const duz = liste.flatMap((x) => x[ad] ?? [x]); return duz.length > 1 ? { [ad]: duz } : duz[0]; };
  const terim = () => {
    const p = parca[i++];
    if (p === "(") { const ic = ifade(); if (parca[i++] !== ")") throw new Error(cv("Önşart okunamadı")); return ic; }
    const m = /^(.+?)\s*MIN\. ?([A-Z]{2}\+?)$/.exec(p?.trim() ?? "");
    if (!m) throw new Error(cv("Önşart okunamadı"));
    return { ders: m[1].trim(), min: m[2] };
  };
  const carpim = () => { const l = [terim()]; while (/^(Ve|And)$/.test(parca[i])) { i++; l.push(terim()); } return birles("ve", l); };
  const ifade = () => { const l = [carpim()]; while (/^(Veya|Or)$/.test(parca[i])) { i++; l.push(carpim()); } return birles("veya", l); };
  const sonuc = ifade();
  if (i !== parca.length) throw new Error(cv("Önşart okunamadı"));
  return sonuc;
}

const HARFLER = ["VF", "FF", "DD", "DD+", "DC", "DC+", "CC", "CC+", "CB", "CB+", "BB", "BB+", "BA", "BA+", "AA"];
const derece = (harf) => (harf === "BZ" ? 1 : harf === "BL" || /^MU?$/.test(harf) ? 99 : HARFLER.indexOf(harf));
export const gectiMi = (harf) => derece(harf) >= 2;
// Nota göre dizmek için: AA en büyük; BL, M gibi ortalamaya girmeyenler sonda.
export const harfSirasi = (harf) => { const n = HARFLER.indexOf(harf); return n < 0 ? -1 : n; };

// gecmis: [{ kod, harf, donem, suruyor }]. Aynı ders tekrar alındıysa son not geçerlidir.
export function gecmisKur(liste) {
  const m = new Map();
  for (const d of [...liste].sort((a, b) => a.donem - b.donem)) {
    const eski = m.get(kok(d.kod));
    if (d.harf || d.suruyor) m.set(kok(d.kod), d.harf ? d : { ...d, oncekiHarf: eski?.harf ?? eski?.oncekiHarf });
  }
  return m;
}

const SIRA = { yok: 0, belirsiz: 1, suruyor: 2, var: 3 };
function dersDurumu({ ders, min }, gecmis) {
  const d = gecmis.get(kok(ders));
  if (!d) return "yok";
  const esik = min === "BL" ? 2 : derece(min), yeter = (harf) => derece(harf) >= esik;
  if (d.harf) return derece(d.harf) < 0 || esik < 0 ? "belirsiz" : yeter(d.harf) ? "var" : "yok";
  return d.oncekiHarf && yeter(d.oncekiHarf) ? "var" : "suruyor";
}
export function degerlendir(dugum, gecmis) {
  if (!dugum) return "var";
  if (dugum.ders) return dersDurumu(dugum, gecmis);
  const l = (dugum.ve ?? dugum.veya).map((x) => degerlendir(x, gecmis));
  return l.reduce((a, b) => ((dugum.ve ? SIRA[b] < SIRA[a] : SIRA[b] > SIRA[a]) ? b : a));
}

export const yapraklar = (dugum) => (!dugum ? [] : dugum.ders ? [dugum] : (dugum.ve ?? dugum.veya).flatMap(yapraklar));
// Durumu istenen düzeyde olan dersleri söyler: "END 331 ya da IND 331 (en az DD), ayrıca MAT 210 (en az DD)"
export function gerekenler(dugum, gecmis, durum) {
  const yaz = (x) => {
    if (x.ders) return cv`${kok(x.ders)} (en az ${x.min})`;
    if (x.ve) return x.ve.filter((y) => SIRA[degerlendir(y, gecmis)] <= SIRA[durum]).map(yaz).join(cv(", ayrıca "));
    const uygun = durum === "yok" ? x.veya : x.veya.filter((y) => degerlendir(y, gecmis) === durum);
    if (uygun.every((y) => y.ders) && new Set(uygun.map((y) => y.min)).size === 1) {
      const kodlar = [...new Set(uygun.map((y) => kok(y.ders)))];
      return cv`${kodlar.join(cv(" ya da "))} (en az ${uygun[0].min})`;
    }
    return [...new Set(uygun.map((y) => (y.ve ? `(${yaz(y)})` : yaz(y))))].join(cv(" ya da "));
  };
  return dugum ? yaz(dugum) : "";
}

export const cakisanlar = (a, b) => a.dilimler.flatMap((x) => b.dilimler.filter((y) => x.gun === y.gun && x.bas < y.bit && y.bas < x.bit).map((y) => ({ gun: x.gun, bas: Math.max(x.bas, y.bas), bit: Math.min(x.bit, y.bit) })));
