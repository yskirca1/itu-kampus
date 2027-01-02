// Kimlik göndermeden bakılan iki şey: Kepler yeni dönemin programını yayınladı mı, geliştiriciden mesaj var mı.
import { cv } from "./dil.js";
import { OBS, ACIK_ISTEK } from "./obs.js";

export const DUYURULAR = "https://raw.githubusercontent.com/yskirca1/itu-kampus/main/duyurular.json";

// duyurular.json: [{ "id", "baslik", "metin", "baglanti"? }]. Metin düz yazıdır, bağlantı yalnız https olabilir.
export function mesajlariAyikla(liste, simdi = Date.now()) {
  if (!Array.isArray(liste)) return [];
  const yazi = (s, n) => (typeof s === "string" ? s.trim().slice(0, n) : "");
  return liste.slice(-20).flatMap((m) => {
    const id = yazi(m?.id, 60), baslik = yazi(m?.baslik, 120);
    if (!id || !baslik) return [];
    const baglanti = /^https:\/\/[^\s"'<>]+$/.test(m.baglanti ?? "") ? m.baglanti : undefined;
    return [{ id: `mesaj:${id}`, tur: "gelistirici", baslik, ayrinti: yazi(m.metin, 600), baglanti, zaman: simdi }];
  });
}

// Dönem değiştiyse haber öğesi döner. İlk bakışta yalnız not edilir.
export function donemHaberi(onceki, simdiki) {
  if (!onceki || !simdiki || onceki === simdiki) return null;
  return { id: `donem:${simdiki}`, tur: "program", baslik: cv`${simdiki} ders programı yayınlandı`, ayrinti: cv("Program taslağında planını yapabilirsin."), url: "#takvim/taslak", zaman: Date.now() };
}

export async function yayinlariAl() {
  const [donem, mesajlar] = await Promise.allSettled([
    fetch(`${OBS}/public/DersProgram/GetAktifDonemByProgramSeviye?programSeviyeTipiAnahtari=LS`, ACIK_ISTEK).then((r) => r.json()),
    fetch(DUYURULAR, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" }).then((r) => (r.ok ? r.json() : [])),
  ]);
  const { programDonemi } = await chrome.storage.local.get("programDonemi"), simdiki = donem.value?.aktifDonem ?? "";
  if (simdiki) await chrome.storage.local.set({ programDonemi: simdiki });
  return { haber: donemHaberi(programDonemi, simdiki), mesajlar: mesajlariAyikla(mesajlar.value) };
}
