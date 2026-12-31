// Sınav yeri Kepler'de boşsa hocanın yazdıklarında aranır. Yer tahmin edilmez: yazdığı cümle aynen gösterilir. Ağ burada yok.
const SINAV = /\b(final|sınav|sinav|exam)/i;
const YER = /(dersli[kğ]|sınıf(ta|ında|larda|larında)\b|salon|amfi|bina(sı|da|sında)|kampüs|yerleşke|online|çevrim ?içi|zoom|uzaktan|classroom|class ?room|\broom\b|\bhall\b|venue|building|amphi|on campus)/i;
const cumleler = (metin) => String(metin ?? "").split(/\n+|(?<=[.!?])\s+/).map((c) => c.replace(/\s+/g, " ").trim()).filter(Boolean);
const duz = (s) => String(s ?? "").replace(/İ/g, "i");
export const finalIle = (metin) => /\bfinal|(dönem|yarıyıl) ?sonu sınav/i.test(duz(metin));
// Ara sınav ve mazeret sınavı başlıkları bu finalle ilgili değildir.
export const baskaSinav = (baslik) => /mazeret|make-?up|vize|ara ?sınav|midterm/i.test(duz(baslik)) && !finalIle(baslik);

// Final anlatan metinde yer bildiren cümleler; yoksa boş. Başlık zaten yeri söylüyorsa metnin başı gösterilir.
export function yerCumleleri(baslik, metin) {
  if (baskaSinav(baslik) || !finalIle(`${baslik}\n${metin ?? ""}`)) return [];
  const hepsi = cumleler(metin), yerli = hepsi.filter((c) => YER.test(duz(c)));
  const secilen = finalIle(baslik) && YER.test(duz(baslik)) ? hepsi.slice(0, 8) : yerli.slice(0, 3);
  return secilen.map((c) => (c.length > 240 ? `${c.slice(0, 237)}…` : c));
}
export const sinavBasligi = (baslik) => SINAV.test(duz(baslik)) && !baskaSinav(baslik);
