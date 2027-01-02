import { cv } from "./dil.js";
import { sayi, yazSayi } from "./arac.js";

// Bildirim kutusu: eklentinin yakaladığı yenilikler ve portal bildirimleri, en yeni 2000 tanesi durur.
export const bildirimAnahtari = (o) => `${o.id}|${o.imza ?? ""}`;

// Kullanıcının sildiği bildirimler ve artık takvimde olmayan vizelerin hatırlatmaları listelenmez. Kayıt başka kaynaktan
// yeniden gelebildiği için silinenlerin anahtarı ayrıca tutulur ("bildirimSilinen"); öğe sonra güncellenirse yeni bildirim olarak çıkar.
export function silinmisleriAt(liste, silinen = [], sinavlar = []) {
  const yok = new Set(silinen), vize = new Set(sinavlar.map((k) => `sinav:vize-${k.id}-${k.gun}`));
  return liste.filter((o) => !yok.has(bildirimAnahtari(o)) && !(String(o.id).startsWith("sinav:vize-") && !vize.has(o.id)));
}

// yeniler: zamanlı ya da zamansız öğeler. Aynı öğe iki kez yazılmaz.
export function kutuBirlestir(kutu = [], yeniler = []) {
  const m = new Map();
  for (const o of [...kutu, ...yeniler]) {
    const k = bildirimAnahtari(o), eski = m.get(k);
    // İlk bilinen zaman korunur.
    m.set(k, { id: o.id, imza: o.imza, tur: o.tur, baslik: o.baslik, ayrinti: o.ayrinti, ders: o.ders, durum: o.durum, olcu: o.olcu, url: o.url, baglanti: o.baglanti ?? eski?.baglanti, zaman: o.olusma || eski?.zaman || o.zaman || 0 });
  }
  return [...m.values()].sort((a, b) => b.zaman - a.zaman).slice(0, 2000);
}

const GUNLUK = 864e5, duz = (s) => String(s ?? "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
// Aynı dersin bir gün içinde girilen notları tek bildirim olur: { tur: "not", ders, notlar: [{ ad, puan }], uyeler }.
// Aynı not hem Ninova'dan hem Kepler'den geldiyse (100,00 ve 100.00) bir kez yazılır. Liste yeniden eskiye sıralı olmalı.
export function notlariTopla(liste) {
  const sonuc = [], gruplar = new Map();
  for (const o of liste) {
    if (o.tur !== "not" || !o.ders) { sonuc.push(o); continue; }
    const ham = o.olcu?.puan ?? String(o.ayrinti ?? "").split(" · ")[0], n = sayi(ham), yeni = { ad: o.baslik, puan: n != null ? yazSayi(n, 1) : String(ham), zaman: o.zaman ?? 0, guncel: o.durum === "güncellendi", kaynaklar: [/^obs:|^https:\/\/obs\./.test(o.id) ? "Kepler" : "Ninova"] };
    let g = gruplar.get(o.ders);
    if (!g || (g.zaman ?? 0) - yeni.zaman > GUNLUK) {
      g = { ...o, id: `notlar:${o.ders}:${o.id}`, notlar: [], uyeler: [] };
      gruplar.set(o.ders, g); sonuc.push(g);
    }
    g.uyeler.push(o);
    // Aynı adlı iki quiz ayrı kalır: yalnız öbür siteden gelen kopya ve güncellenen notun eski hâli yazılmaz.
    const ayni = g.notlar.find((x) => duz(x.ad) === duz(yeni.ad) && (x.guncel || (x.puan === yeni.puan && !x.kaynaklar.includes(yeni.kaynaklar[0]))));
    if (ayni) ayni.kaynaklar.push(...yeni.kaynaklar); else g.notlar.push(yeni);
  }
  return sonuc;
}
export const notBasligi = (kod, g) => `${kod ? cv`${kod} dersinde not` : cv("Not")} ${g.notlar.every((x) => x.guncel) ? cv("güncellendi") : cv("girildi")}`;

// Portal, Ninova'ya eklenen her şeyi "Sınıfınıza Duyuru Eklendi" diye bir daha bildirir: "… END 449 dersine 'Başlık' başlıklı
// duyuru ekledi." Aynı dersin aynı başlıklı kaydı Ninova'da varsa portal kopyası listeden çıkar, yoksa kalır.
// ninova: [{ kod, baslik }]
export function portalKopyasiz(liste, ninova) {
  const tek = (s) => duz(s).replace(/[’‘`´]/g, "'"), basliklar = Map.groupBy(ninova.filter((x) => x.kod && x.baslik), (x) => tek(x.kod));
  return liste.filter((o) => {
    if (o.tur !== "portal" || !String(o.baslik).startsWith("Sınıf")) return true;
    const metin = tek(o.ayrinti), kirpik = /'([^']{12,}?)\s*(?:\.{3}|…)$/.exec(metin)?.[1]; // uzun başlık yarıda kesilmiş olabilir
    return ![...basliklar].some(([kod, l]) => metin.includes(`${kod} `) && l.some((x) => { const b = tek(x.baslik); return metin.includes(`'${b}'`) || (kirpik && b.startsWith(kirpik)); }));
  });
}
