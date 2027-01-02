// Derslerin kredisi, AKTS'si ve haftalık saati. Kepler'in herkese açık ders bilgi sayfasından bir kez okunur, tarayıcıda saklanır.
import { cv, YEREL, dilDegisince } from "./dil.js";
import { h } from "./arac.js";
import { dersBilgiSayfasi } from "./obs.js";
import { kok } from "./onsart.js";

const OMUR = 120 * 864e5, KOD = /^[A-ZÇĞİÖŞÜ]{2,4} \d{3,4}[A-Z]*$/;
const sayi = (s) => { const n = parseFloat(String(s ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : null; };
const yaz = (n) => n.toLocaleString(YEREL, { maximumFractionDigits: 1 });
const sozler = new Map(), hazir = new Map();
dilDegisince(() => { sozler.clear(); hazir.clear(); });
let depo = chrome.storage.local.get("dersKredi").then((v) => v.dersKredi ?? {}, () => ({}));

// "Kredi | AKTS | Ders | Uygulama | Lab." tablosu; sütunlar sıraya değil başlığa göre bulunur.
export function krediAyikla(doc) {
  for (const t of doc.querySelectorAll("table")) {
    const bas = [...(t.rows[0]?.cells ?? [])].map((c) => c.textContent.trim()), al = (re) => { const i = bas.findIndex((b) => re.test(b)); return i < 0 ? null : sayi(t.rows[1]?.cells[i]?.textContent); };
    if (bas.length < 3 || !bas.some((b) => /^(AKTS|ECTS)/i.test(b))) continue;
    const b = { kredi: al(/^(Kredi|Credit|Local)/i), akts: al(/^(AKTS|ECTS)/i), ders: al(/^(Ders|Theor|Lecture|Course)/i), uyg: al(/^(Uyg|Tut|Recit|Pract)/i), lab: al(/^Lab/i) };
    if (b.kredi != null && b.akts != null) return b;
  }
  return null;
}
export function krediAl(dersKodu) {
  const kod = kok(dersKodu ?? "");
  if (!KOD.test(kod)) return Promise.resolve(null);
  if (!sozler.has(kod)) sozler.set(kod, (async () => {
    const eski = (await depo)[kod];
    let b = eski;
    if (!eski || Date.now() - eski.okundu > OMUR) {
      try {
        const yeni = krediAyikla(await dersBilgiSayfasi(kod));
        if (yeni) { b = { ...yeni, okundu: Date.now() }; const d = await depo; d[kod] = b; await chrome.storage.local.set({ dersKredi: d }); }
      } catch { if (!eski) sozler.delete(kod); } // okunamadıysa sonraki çizimde yeniden denenir
    }
    if (b) hazir.set(kod, b);
    return b ?? null;
  })());
  return sozler.get(kod);
}

const kisa = (b) => cv`${yaz(b.kredi)} kredi · ${yaz(b.akts)} AKTS`;
const uzun = (b) => {
  const saat = [[b.ders, "ders"], [b.uyg, cv("uygulama")], [b.lab, cv("laboratuvar")]].filter(([n]) => n > 0).map(([n, ad]) => cv`${yaz(n)} saat ${ad}`);
  return cv`${yaz(b.kredi)} kredi, ${yaz(b.akts)} AKTS${saat.length ? cv`, haftada ${saat.join(" + ")}` : ""}`;
};
// Bilgi gelince dolan yazı. Daha önce okunduysa hemen dolu gelir, liste yenilenirken yanıp sönmez.
export function krediYazi(kod, { ayrintili = false } = {}) {
  const e = h("span.kredi"), doldur = (b) => b && (e.textContent = (ayrintili ? uzun : kisa)(b)), var_ = hazir.get(kok(kod ?? ""));
  if (var_) doldur(var_); else krediAl(kod).then(doldur);
  return e;
}
export function krediToplami(kodlar) {
  const e = h("p.krediToplam"), tek = [...new Set(kodlar.map(kok))];
  const doldur = (l) => { if (l.length && l.every(Boolean)) e.textContent = cv`Bu dönem ${yaz(l.reduce((t, b) => t + b.kredi, 0))} kredi, ${yaz(l.reduce((t, b) => t + b.akts, 0))} AKTS`; };
  if (tek.every((k) => hazir.has(k))) doldur(tek.map((k) => hazir.get(k))); else Promise.all(tek.map(krediAl)).then(doldur);
  return e;
}
