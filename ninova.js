import { cv } from "./dil.js";
export const NINOVA = "https://ninova.itu.edu.tr";

const DERS_YOLU = /^\/Sinif\/\d+\.\d+\/?$/;

export function girisSayfasiMi(url, doc) {
  const u = new URL(url);
  if (u.hostname.startsWith("girisv3.")) return true;
  if (u.pathname.toLowerCase().endsWith("/login.aspx")) return true;
  return !!doc.querySelector("#ContentPlaceHolder1_tbPassword");
}

// Kampus1'de her ders bir <li>: <span><strong>KOD</strong></span>, adı taşıyan bir <script>
// ve altında şube bağlantıları (metni "CRN: 12345" ya da şube adı).
function dersBilgisi(a) {
  for (let li = a.closest("li"); li; li = li.parentElement?.closest("li")) {
    const kod = li.querySelector(":scope > span > strong");
    if (!kod) continue;
    const betik = li.querySelector(":scope > script")?.textContent ?? "";
    return {
      kod: kod.textContent.trim(),
      ad: betik.match(/font-weight:bold;">([^<]+)</)?.[1].trim() ?? "",
    };
  }
  return { kod: "", ad: "" };
}

function yol(a) {
  try {
    const u = new URL(a.getAttribute("href"), NINOVA);
    return u.origin === NINOVA ? u.pathname.replace(/\/$/, "") : "";
  } catch {
    return "";
  }
}

export function dersleriAyikla(doc) {
  const dersler = new Map();
  for (const a of doc.querySelectorAll("a[href]")) {
    const p = yol(a);
    if (!DERS_YOLU.test(p) || dersler.has(p)) continue;
    const metin = a.textContent.replace(/\s+/g, " ").trim();
    const { kod, ad } = dersBilgisi(a);
    dersler.set(p, {
      url: NINOVA + p,
      ad: ad || metin || p,
      kod,
      sube: metin,
    });
  }
  return [...dersler.values()];
}

export async function dersleriGetir() {
  const yanit = await fetch(`${NINOVA}/Kampus1`, { credentials: "include" });
  const doc = new DOMParser().parseFromString(await yanit.text(), "text/html");
  if (girisSayfasiMi(yanit.url, doc)) return { giris: false, dersler: [] };
  if (!yanit.ok) throw new Error(cv`Ninova ${yanit.status} döndü`);
  return { giris: true, dersler: dersleriAyikla(doc) };
}
