import { cv, YEREL } from "./dil.js";
// Arayüzün küçük yardımcıları. Sitelerden gelen her değer metin olarak basılır, asla HTML olarak değil.
export function h(secici, ozellik, ...cocuk) {
  const [etiket, ...sinif] = secici.split(".");
  const e = document.createElement(etiket || "div");
  if (sinif.length) e.className = sinif.join(" ");
  if (ozellik instanceof Node || Array.isArray(ozellik) || typeof ozellik !== "object") {
    cocuk.unshift(ozellik);
    ozellik = null;
  }
  for (const [ad, deger] of Object.entries(ozellik ?? {})) {
    if (deger == null || deger === false) continue;
    if (ad.startsWith("on")) e.addEventListener(ad.slice(2), deger);
    else if (ad === "stil") for (const [k, v] of Object.entries(deger)) e.style.setProperty(k, v);
    else if (ad === "value") e.value = deger;
    else e.setAttribute(ad, deger === true ? "" : deger);
  }
  e.append(...cocuk.flat(Infinity).filter((c) => c != null && c !== false && c !== ""));
  return e;
}

const YOLLAR = {
  igne: "M9 3.500h6l-.800 6 3.300 3.500v1.500h-11V13l3.300-3.500zM12 14.500v6",
  bugun: "M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20",
  sirala: "M7.5 5v14M4 15.500l3.500 3.500 3.500-3.500M14 7h6M14 12h4.500M14 17h3",
  takvim: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v4M16 3.5v4",
  ders: "M4 5.5c3-1.3 5.700-1 8 .8 2.300-1.800 5-2.100 8-.8V19c-3-1.300-5.700-1-8 .8-2.300-1.800-5-2.100-8-.8zM12 6.300V19.800",
  not: "M3 19 8.500 5 14 19M5 14.500h7M18.500 5v6M15.500 8h6",
  indir: "M12 4v11M7.500 10.500 12 15l4.500-4.500M4.500 19.500h15",
  yildiz: "M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z",
  mesaj: "M4 5h16v11.500H11L6.500 20v-3.500H4zM8 9h8M8 12.500h5",
  odev: "M6 5h12v15.500H6zM9.500 5V3.500h5V5M9 10h6M9 13.500h6M9 17h3.500",
  onay: "M5 12.500l4.500 4.500L19 7.500",
  zarfAcik: "M3.5 10 12 4l8.500 6v9.500h-17zM3.500 10l8.500 6 8.500-6",
  posta: "M3.500 6h17v12.500h-17zM4 6.800l8 6.200 8-6.200",
  kampus: "M4 4h6.500v6.500H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z",
  yenile: "M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4.300h-4.300",
  ara: "M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.500 15.500 20.500 20.500",
  kapat: "M6 6l12 12M18 6 6 18", arti: "M12 5v14M5 12h14",
  yanit: "M9.500 6 4 11.500 9.500 17M4.500 11.500H14c3.500 0 6 2.200 6 6.500",
  hepsi: "M7.500 6.500 2.500 11.500l5 5M12 6.500 7 11.500l5 5M7.500 11.500H15c3.500 0 6 2 6 6",
  ilet: "M14.500 6 20 11.500 14.500 17M19.500 11.500H10c-3.500 0-6 2.200-6 6.500",
  gonder: "M4 11.800 20.500 4 14 20.500l-2.800-6.300zM11.200 14.200 20.500 4",
  yaz: "M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM14 6.500l3.500 3.500",
  dis: "M13.500 4.500h6v6M19.500 4.500 11 13M17 13.500v6H4.500V7h6",
  dosya: "M6 3.500h8l4.500 4.500v12.500H6zM13.500 3.500V8.500h5",
  duyuru: "M4 10v4h3.500l8.500 4.500v-13L7.500 10zM19 9.500v5",
  sol: "M14.500 5.500 8 12l6.500 6.500",
  sag: "M9.500 5.500 16 12l-6.500 6.500",
  asagi: "M5.500 9.500 12 16l6.500-6.500", yukari: "M5.500 14.500 12 8l6.500 6.500",
  kisi: "M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4.500 20c.6-3.800 3.500-5.500 7.500-5.500s6.900 1.700 7.500 5.500",
  yer: "M12 21c-4.500-4.700-6.700-8.200-6.700-11.200a6.700 6.700 0 0 1 13.400 0C18.700 12.800 16.500 16.300 12 21zM12 7.500a2.400 2.400 0 1 1 0 4.800 2.400 2.400 0 0 1 0-4.800z",
  saat: "M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 7.500V12l3 2",
  gelen: "M4 13.500 6.500 5h11l2.500 8.500V19H4zM4 13.500h5l1.200 2.500h3.600l1.200-2.500h5",
  cop: "M5 7h14M9.500 7V4.500h5V7M7 7l.8 13h8.400L17 7",
  klasor: "M3.500 6h6l2 2.500h9V19h-17z",
  ek: "M19 11.500l-7.500 7.300a4.500 4.500 0 0 1-6.300-6.400l8-7.800a3 3 0 0 1 4.300 4.200l-7.900 7.700a1.500 1.500 0 0 1-2.200-2.100l7-6.800",
  kucult: "M5 18.500h14",
  yardim: "M12 3.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM12 8.500a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM6 6l3.500 3.500M18 6l-3.500 3.500M6 18l3.500-3.500M18 18l-3.500-3.500",
  kahve: "M5 10h12v5.500a4.500 4.500 0 0 1-4.500 4.500h-3A4.500 4.500 0 0 1 5 15.500zM17 11.500h1.500a2.500 2.500 0 0 1 0 5H17M9 3.500c-1 1.200 1 2 0 3.500M13 3.500c-1 1.200 1 2 0 3.500",
  yemek: "M7 3.500v17M4 3.500V8a3 3 0 0 0 6 0V3.500M17 20.500v-7M17 13.500c-2 0-2.800-1.500-2.800-4.500 0-3.500 1.300-5.500 2.800-5.500z",
  kart: "M3.500 6h17v12.500h-17zM3.500 10h17M7 15h4",
  gunes: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  ay: "M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z",
  ek2: "M12 5v14M5 12h14",
  tik: "M4.500 4.500h15v15h-15zM8.500 12l2.500 2.500 4.500-5",
  mezun: "M2.500 9.500 12 5l9.500 4.500L12 14zM6.500 11.500V16c3 2.500 8 2.500 11 0v-4.500M21.500 9.500V15",
  yatak: "M3.500 5.500v14M3.500 16h17v3.500M20.500 16v-2.500a3 3 0 0 0-3-3h-7V16M7 10.500a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3z",
  para: "M12 3.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM10.500 7.500V16c3 0 5-1.500 5-4M8.500 11.500l5-2.500M8.500 14l5-2.500",
  canta: "M3.500 8h17v11.500h-17zM8.500 8V5h7v3M3.500 13h17",
  kilit: "M5.500 10.500h13v9.500h-13zM8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500M12 14.500v2",
  araba: "M4 16.500v-4l2-6h12l2 6v4zM4 12.500h16M5.500 16.500V19M18.500 16.500V19M7 14.500h1.500M15.500 14.500H17",
  kisiler: "M9 5a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM2.500 19.500c.5-3.500 3-5 6.500-5s6 1.500 6.500 5M15.500 5.300a3.500 3.500 0 0 1 0 6.400M18 14.800c2 .7 3.200 2.200 3.500 4.700",
  liste: "M8.500 6h12M8.500 12h12M8.500 18h12M4 6h.5M4 12h.5M4 18h.5",
  kucukler: "M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z",
  cikis: "M14 4.5H5v15h9M10 12h11M17.5 8.5 21 12l-3.5 3.5",
  ayarlar: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.3 3.5h3.4l.5 2.4 1.7 1 2.3-.8 1.7 2.9-1.8 1.6v2.8l1.8 1.6-1.7 2.9-2.3-.8-1.7 1-.5 2.4h-3.4l-.5-2.4-1.7-1-2.3.8-1.7-2.9 1.8-1.6v-2.8L4.1 9l1.7-2.9 2.3.8 1.7-1z",
  palet: "M12 3.500a8.500 8.500 0 1 0 0 17c1.500 0 2-1 1.600-2.200-.5-1.500.4-2.800 2-2.800h2c1.800 0 2.900-1.300 2.900-3.300 0-4.900-3.800-8.700-8.500-8.700zM8 12.500v.01M9.500 8.500v.01M14 7.500v.01M17 10.500v.01",
  ekran: "M3.500 5h17v11.500h-17zM8.500 20h7M12 16.500V20",
  zil: "M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4",
};
export function ikon(ad) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("ikon");
  const yol = document.createElementNS("http://www.w3.org/2000/svg", "path");
  yol.setAttribute("d", YOLLAR[ad] ?? YOLLAR.dosya);
  svg.append(yol);
  return svg;
}

// Online dersin her yerdeki işareti: ekran simgesi ve turkuaz rozet.
export const onlineRozet = (yazi = cv("Online")) => h("em.onlineRozet", ikon("ekran"), yazi);

// Yanlış alanları kırmızı çerçeveler ve ilkine gider; kutuya dokunulunca işaret kalkar.
export function hataliAlanlar(alanlar) {
  for (const a of alanlar) {
    a.setAttribute("aria-invalid", "true");
    for (const olay of ["input", "change"]) a.addEventListener(olay, () => a.removeAttribute("aria-invalid"), { once: true });
  }
  alanlar[0]?.focus();
}

export const dis = (url, ...ic) => h("a", { href: url, target: "_blank", rel: "noreferrer" }, ...ic);

// Düz metindeki adresleri tıklanabilir yapar.
export const baglantili = (metin) => metin.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]])/).map((p, i) => (i % 2 ? dis(p, p) : p));

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
// "16 Aralık 2026 21:37" -> Date
export function trTarih(metin) {
  const m = /(\d{1,2}) (\p{L}+) (\d{4})(?: (\d{1,2}):(\d{2}))?/u.exec(metin ?? "");
  const ay = m ? AYLAR.indexOf(m[2]) : -1;
  return ay < 0 ? null : new Date(+m[3], ay, +m[1], +(m[4] ?? 0), +(m[5] ?? 0));
}
export const gunBasi = (t) => new Date(t.getFullYear(), t.getMonth(), t.getDate());
export const gunEkle = (t, n) => new Date(t.getFullYear(), t.getMonth(), t.getDate() + n);
export const gunFarki = (a, b) => Math.round((gunBasi(b) - gunBasi(a)) / 864e5);
export const haftaGunu = (t) => (t.getDay() + 6) % 7; // pazartesi 0
export const bicim = (t, o) => t.toLocaleDateString(YEREL, o);
export const saat = (dk) => `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;
export const sayi = (s) => {
  const n = parseFloat(String(s ?? "").replace("%", "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
export const yazSayi = (n, basamak = 2) => n.toLocaleString(YEREL, { maximumFractionDigits: basamak });

// Instagram yorumlarındaki gibi: 5sn, 12dk, 3s, 2g, 1h, 4a, 1y. Saati bilinmeyen (tam gece yarısı) tarih gün olarak sayılır.
export function yakinlik(t, simdi = new Date()) {
  const gun = gunFarki(t, simdi);
  if (gun < 0) return bicim(t, { day: "numeric", month: "short" });
  if (!t.getHours() && !t.getMinutes() && !t.getSeconds()) { if (!gun) return cv("bugün"); }
  else {
    const sn = Math.max(0, Math.floor((simdi - t) / 1000));
    if (sn < 60) return cv`${sn}sn`;
    if (sn < 3600) return cv`${Math.floor(sn / 60)}dk`;
    if (sn < 86400) return cv`${Math.floor(sn / 3600)}s`;
  }
  if (gun < 7) return cv`${Math.max(1, gun)}g`;
  if (gun < 30) return cv`${Math.floor(gun / 7)}h`;
  if (gun < 365) return cv`${Math.min(11, Math.floor(gun / 30))}a`;
  return `${Math.floor(gun / 365)}y`;
}

// Pencere, basılan simgenin yerinden büyüyerek açılır.
export function buyut(kutu, kaynak) {
  if (!kutu.open) kutu.showModal();
  if (!kaynak || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const k = kaynak.getBoundingClientRect(), p = kutu.getBoundingClientRect();
  kutu.animate([
    { transformOrigin: "0 0", transform: `translate(${k.left - p.left}px, ${k.top - p.top}px) scale(${k.width / p.width}, ${k.height / p.height})`, opacity: 0.3 },
    { transformOrigin: "0 0", transform: "none", opacity: 1 },
  ], { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" });
}

let tostSure;
export function tost(metin, tur = "") {
  const kutu = document.getElementById("tost");
  kutu.textContent = metin;
  kutu.className = `acik ${tur}`;
  clearTimeout(tostSure);
  tostSure = setTimeout(() => (kutu.className = ""), 5000);
}
