// Bildirim kutusu: eklentinin yakaladığı yenilikler ve portal bildirimleri, sen silene kadar durur.
export const bildirimAnahtari = (o) => `${o.id}|${o.imza ?? ""}`;

// yeniler: zamanlı ya da zamansız öğeler. Silinenler geri gelmez; aynı öğe iki kez yazılmaz.
export function kutuBirlestir(kutu = [], silinen = [], yeniler = []) {
  const yok = new Set(silinen), m = new Map();
  for (const o of [...kutu, ...yeniler]) {
    const k = bildirimAnahtari(o), eski = m.get(k);
    if (yok.has(k)) continue;
    // İlk bilinen zaman korunur.
    m.set(k, { id: o.id, imza: o.imza, tur: o.tur, baslik: o.baslik, ayrinti: o.ayrinti, ders: o.ders, durum: o.durum, olcu: o.olcu, url: o.url, baglanti: o.baglanti ?? eski?.baglanti, zaman: o.olusma || eski?.zaman || o.zaman || 0 });
  }
  return [...m.values()].sort((a, b) => b.zaman - a.zaman).slice(0, 300);
}
