// İTÜ Portal: kart bakiyesi, günün yemeği ve portal bildirimleri. Portalın kendi JSON adreslerini okur.
import { cv } from "./dil.js";
import { OturumKapali } from "./mail.js";

export const PORTAL = "https://portal.itu.edu.tr";
export const PORTAL_ANA = `${PORTAL}/apps/default/`;
export const PORTAL_SAYFA = "portal:bildirim";

const gunYaz = (t) => {
  return [t.getDate(), t.getMonth() + 1, t.getFullYear()].map((n) => String(n).padStart(2, "0")).join(".");
};

async function servis(yol) {
  const yanit = await fetch(`${PORTAL_ANA}service/service.aspx/${yol}`, {
    credentials: "include", headers: { "Content-Type": "application/json; charset=utf-8" },
  });
  if (yanit.url.toLowerCase().includes("login") || new URL(yanit.url).origin !== PORTAL) throw new OturumKapali();
  if (!yanit.ok) throw new Error(cv`Portal ${yanit.status}`);
  return (await yanit.json()).d;
}
async function ogunAl(ogun, gun) {
  const d = await servis(`GetFoodMenu2?notIncludeKey=%27vejeteryan%27&ogunKey=%27${ogun}%27&date=%27${gunYaz(gun)}%27`);
  return (d.FoodList ?? []).map((y) => y.FoodName.trim());
}
export async function menuAl(gun) {
  const [ogle, aksam] = await Promise.all([ogunAl("itu-ogle-yemegi-genel", gun), ogunAl("itu-aksam-yemegi-genel", gun)]);
  return { ogle, aksam };
}

const portalMi = (url) => { const son = new URL(url); return son.origin === PORTAL && !son.pathname.toLowerCase().includes("login"); };
export const portalGorunuyorMu = async () => { const y = await fetch(PORTAL_ANA, { credentials: "include" }); return y.ok && portalMi(y.url); };
export async function portalTara(ilerleme = () => {}) {
  try {
    // Ana sayfa önce istenir: portal oturumu düşmüşse İTÜ girişi burada yenileyebilir ya da giriş sayfası döner.
    const ana = await fetch(PORTAL_ANA, { credentials: "include" });
    if (!portalMi(ana.url)) return { giris: false };
    if (!ana.ok) throw new Error(cv`Portal ${ana.status}`);

    const al = (yol) => servis(yol).finally(ilerleme);
    const yemek = (ogun) => ogunAl(ogun, new Date());

    // Biri okunamazsa diğerleri yine gösterilir.
    const [bakiye, ogle, aksam, bildirim, tumu] = await Promise.allSettled([
      al("GetBalance"), yemek("itu-ogle-yemegi-genel"), yemek("itu-aksam-yemegi-genel"), al("GetNotification?all=false"),
      al("GetNotification?all=true"),
    ]);
    const deger = (s) => (s.status === "fulfilled" ? s.value : undefined);
    const oge = (b) => ({
      id: `${PORTAL_ANA}#${b.ObjectId}`, tur: "portal", kaynak: "Portal", baslik: b.Title,
      ayrinti: b.SummaryText, imza: b.Title, url: PORTAL_ANA, sayfa: PORTAL_SAYFA,
      // Portal bildirime ayrı bir adres vermez; metninde bağlantı varsa "aç" onu açar.
      baglanti: /https?:\/\/[^\s"'<>]+[^\s"'<>.,;:!?)]/.exec(b.ContentText ?? "")?.[0], olusma: tarihCoz(b.CreateDate),
    });
    // "31.12.2026 20:23:52"
    function tarihCoz(s) {
      const m = /(\d{2})\.(\d{2})\.(\d{4})(?: (\d{2}):(\d{2}))?/.exec(s ?? "");
      return m ? +new Date(m[3], m[2] - 1, m[1], m[4] ?? 0, m[5] ?? 0) : 0;
    }

    const bildirimler = deger(bildirim)?.NotificationInformationList;
    return {
      giris: true,
      eksik: [bakiye, ogle, aksam, bildirim].filter((s) => s.status === "rejected").length,
      bakiye: deger(bakiye)?.BalanceInformation?.Balance,
      yemek: { tarih: gunYaz(new Date()), ogle: deger(ogle) ?? [], aksam: deger(aksam) ?? [] },
      bildirimler: bildirimler?.map(oge),
      // Okunmuşlar dahil liste yalnız bildirim kutusuna girer; yenilik sayılmaz, masaüstü bildirimi üretmez.
      gecmis: deger(tumu)?.NotificationInformationList?.map(oge),
    };
  } catch (hata) {
    return { hata: cv`Portal: ${hata.message}` };
  }
}

// ---- Staj ----
export const PORTAL_STAJ = `${PORTAL}/apps/ogrenci/staj-islemleri/staj-bilgileri.aspx`;
// Türkçe yazının altındaki İngilizcesi (labelEN) atılır.
function trMetin(e) {
  const k = e?.cloneNode(true);
  k?.querySelectorAll(".labelEN, script, style").forEach((x) => x.remove());
  return (k?.textContent ?? "").replace(/\s+/g, " ").trim();
}
export function stajlariAyikla(doc) {
  return [...doc.querySelectorAll(".panel")].filter((p) => /Stajı Genel Bilgileri/.test(p.querySelector(".panel-title")?.textContent ?? "")).map((p) => {
    const satirlar = [...p.querySelectorAll("table tr")], alan = new Map(satirlar.filter((r) => r.cells.length === 2).map((r) => [trMetin(r.cells[0]), trMetin(r.cells[1])]));
    const al = (ad) => [...alan].find(([k]) => k.startsWith(ad))?.[1] ?? "";
    return {
      firma: al("Firma Adı"), tur: al("Staj Türü"), kapsam: al("Staj Kapsamı"), gun: Number(al("Gün Sayısı")) || 0, tarih: al("Başlangıç Tarihi"), durum: al("Staj Durumu"), gecerli: al("Geçerlilik"), aciklama: al("Açıklama"),
      belgeler: satirlar.filter((r) => r.cells.length === 4 && r.querySelector(".green-label, .red-label")).map((r) => {
        const ham = trMetin(r.cells[1]), tarih = /\d{2}\.\d{2}\.\d{4}/.exec(ham)?.[0] ?? "";
        return { ad: ham.replace(/\s*\d{2}\.\d{2}\.\d{4}.*$/, ""), tarih, tamam: !!r.querySelector(".green-label"), istege: /talep edildiği|istenirse|isteğe bağlı/i.test(trMetin(r.cells[3])) };
      }),
    };
  });
}
export async function portalStajAl() {
  const yanit = await fetch(PORTAL_STAJ, { credentials: "include" }), son = new URL(yanit.url);
  if (son.origin !== PORTAL || /login/i.test(son.pathname)) throw new OturumKapali();
  if (!yanit.ok) throw new Error(cv`Portal ${yanit.status}`);
  return stajlariAyikla(new DOMParser().parseFromString(await yanit.text(), "text/html"));
}

// ---- Burs ve otopark: sayfadaki tablolar, yalnız okunur ----
export const PORTAL_BURS = `${PORTAL}/apps/ogrenci/burs-islemleri/`;
export const PORTAL_OTOPARK = `${PORTAL}/apps/hizmetler/otopark-hizmetleri/otopark-aboneligi.aspx`;
// Her tablo, başlık adlarıyla eşlenmiş satırlara çevrilir. Tek hücreli satır "kayıt yok" yazısıdır; "İşlem" sütunu düğmedir.
export function tablolariAyikla(doc) {
  return [...(doc.querySelector("#page-wrapper") ?? doc.body).querySelectorAll("table")].filter((t) => t.rows.length > 1).map((t) => {
    const basliklar = [...t.rows[0].cells].map((c) => trMetin(c.querySelector("th") ?? c));
    return [...t.rows].slice(1).filter((r) => r.cells.length === basliklar.length).map((r) => [...r.cells].map((c, i) => [basliklar[i], trMetin(c)]).filter(([ad, deger]) => ad && deger && ad !== "İşlem")).filter((s) => s.length);
  });
}
export async function portalTablolariAl(adres) {
  const yanit = await fetch(adres, { credentials: "include" }), son = new URL(yanit.url);
  if (son.origin !== PORTAL || /login/i.test(son.pathname)) throw new OturumKapali();
  if (!yanit.ok) throw new Error(cv`Portal ${yanit.status}`);
  return tablolariAyikla(new DOMParser().parseFromString(await yanit.text(), "text/html"));
}
