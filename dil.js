// Panelin dili. Metinler kodda Türkçe yazılır; cv("...") ya da cv`...` İngilizce seçiliyse ceviri.js'teki karşılığını verir.
// Dil değişince sayfa yeniden yüklenmez: dilde(...) içindeki sabitler yeniden kurulur, panel yerinde baştan çizilir. Hocaların ve okulun yazdıkları çevrilmez.
import { CEVIRI } from "./ceviri.js";

const oku = () => { try { return localStorage.getItem("dil"); } catch { return null; } }; // arka planda localStorage yoktur
export let EN = oku() === "en";
export let YEREL = EN ? "en-GB" : "tr-TR";
const kur = (d) => { EN = d === "en"; YEREL = EN ? "en-GB" : "tr-TR"; };
// Masaüstü bildirimleri arka plandan gider; oradaki dil depodan okunur.
export const dilYukle = async () => kur((await chrome.storage.local.get("dil")).dil);
// Dosyanın başında duran metin listeleri: şimdi ve her dil değişiminde kurulur.
const kurulacak = [];
export const dilde = (is) => { kurulacak.push(is); is(); };
// Saklanan eski ekranları bırakmak için: yalnız dil değişince çalışır.
export const dilDegisince = (is) => kurulacak.push(is);
export const dilUygula = (d) => { kur(d); for (const is of kurulacak) is(); };
export async function dilSec(d) {
  localStorage.setItem("dil", d);
  await chrome.storage.local.set({ dil: d });
}

export function cv(metin, ...d) {
  const sablon = Array.isArray(metin);
  const karsilik = EN ? CEVIRI[sablon ? metin.join("{}") : metin] : undefined;
  if (karsilik === undefined) return sablon ? metin.reduce((t, p, i) => t + d[i - 1] + p) : metin;
  if (!sablon) return karsilik;
  let i = 0, son;
  return karsilik.replace(/\{(\d?)\}|\{([^{}|]+)\|([^{}|]+)\}/g, (_, n, tek, cok) => (tek ? (String(son) === "1" ? tek : cok) : cvKayit((son = d[n === "" ? i++ : Number(n)]))));
}

// Türkçede %85, İngilizcede 85%.
export const yuzdeYaz = (n) => (EN ? `${n}%` : `%${n}`);

// Saklanan kayıtlarda Türkçe duran parçalar: "16 Aralık 2026 21:37", "3. hafta: Var", "2026-2027 Güz Dönemi".
const AY = { Ocak: "January", Şubat: "February", Mart: "March", Nisan: "April", Mayıs: "May", Haziran: "June", Temmuz: "July", Ağustos: "August", Eylül: "September", Ekim: "October", Kasım: "November", Aralık: "December" };
const GUN = { Pazartesi: "Monday", Salı: "Tuesday", Çarşamba: "Wednesday", Perşembe: "Thursday", Cuma: "Friday", Cumartesi: "Saturday", Pazar: "Sunday" };
export const cvGun = (g) => (EN ? GUN[g] ?? g : g);
const DONEM = { Güz: "Fall", Bahar: "Spring", Yaz: "Summer" };
export const cvKayit = (s) => (!EN || typeof s !== "string" ? s : s
  .replace(/(\d{4}\s*-?\s*\d{4}) (Güz|Bahar|Yaz)(?: Dönemi)?(?! \p{L})/gu, (_, y, a) => `${y} ${DONEM[a]}`)
  .replace(/^(\d)\. Sınıf$/, "Year $1").replace(/^Hazırlık$/, "Prep").replace(/İlgili Bölümce Açıklanacak/i, "To be announced by the department")
  .replace(/ağırlık %/, "weight %").replace(/sınıf ort\. /, "class avg. ").replace(/std\. sapma /, "std. dev. ").replace(/sıralama (?=\d)/, "rank ").replace(/(?<=· \d+) öğrenci/, " students")
  .replace(/(\d{1,2} )(\p{L}+)(?= \d{4})/gu, (b, g, a) => (AY[a] ? g + AY[a] : b))
  .replace(/^(\d+)\. hafta(?:, (\p{L}+))?: (.*)$/u, (_, n, g, d) => `Week ${n}${g ? `, ${GUN[g] ?? g}` : ""}: ${d.replace("Var", "Present").replace("Yok", "Absent").replace(/(\d+) saat var, (\d+) saat yok/, "$1 h present, $2 h absent")}`));
