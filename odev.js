// Ödevlerin aciliyeti. Arka plan da kullandığı için burada ekrana dokunulmaz.
import { cv } from "./dil.js";
import { trTarih, gunFarki, bicim } from "./arac.js";

const SAAT = 36e5, HAFTA = 7 * 24 * SAAT;
export const yuklendiMi = (o) => o.istenen > 0 && o.yuklenen >= o.istenen;

export const odevListesi = ({ ogeler, halledilen }) => Object.values(ogeler ?? {}).filter((o) => o.tur === "odev")
  .map((o) => ({ ...o, bitis: trTarih(o.ayrinti), yuklu: yuklendiMi(o), halledildi: !!halledilen?.[o.id] }));

// Kırmızı: teslimi bugün ya da 24 saatten az kalmış. Sarı: bir haftadan az kalmış.
export function aciliyet(o, simdi = new Date()) {
  if (!o.bitis || o.yuklu || o.halledildi) return null;
  if (o.bitis - simdi <= 24 * SAAT || gunFarki(simdi, o.bitis) <= 0) return "kirmizi";
  return o.bitis - simdi <= HAFTA ? "sari" : null;
}

// "Hallettim" denene ya da Ninova'da yüklemesi tamamlanana kadar yanar, süresi dolsa bile.
// odevIlk: ödevler ilk kez okunmadan önce süresi dolmuş olanlar hiç yanmaz.
export const yananOdevler = (v, simdi = new Date()) => odevListesi(v)
  .map((o) => ({ ...o, acil: aciliyet(o, simdi) })).filter((o) => o.acil && o.bitis > (v.odevIlk ?? simdi)).sort((a, b) => a.bitis - b.bitis);

export function kalanSure(bitis, simdi = new Date()) {
  const dk = Math.ceil((bitis - simdi) / 6e4);
  if (dk <= 0) return cv("Süresi doldu");
  if (dk < 60) return cv`${dk} dakika kaldı`;
  return dk < 48 * 60 ? cv`${Math.floor(dk / 60)} saat kaldı` : cv`${Math.floor(dk / 1440)} gün kaldı`;
}
export function teslimMetni(bitis, simdi = new Date()) {
  const gun = { 0: cv("bugün"), 1: cv("yarın") }[gunFarki(simdi, bitis)] ?? bicim(bitis, { day: "numeric", month: "long" });
  return cv`Teslim ${gun} ${String(bitis.getHours()).padStart(2, "0")}:${String(bitis.getMinutes()).padStart(2, "0")}`;
}
