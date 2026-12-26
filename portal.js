// İTÜ Portal: kart bakiyesi, günün yemeği ve portal bildirimleri. Portalın kendi JSON adreslerini okur.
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
  if (!yanit.ok) throw new Error(`Portal ${yanit.status}`);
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

export async function portalTara(ilerleme = () => {}) {
  try {
    // Ana sayfa önce istenir: portal oturumu düşmüşse İTÜ girişi burada yenileyebilir ya da giriş sayfası döner.
    const ana = await fetch(PORTAL_ANA, { credentials: "include" });
    const son = new URL(ana.url);
    if (son.origin !== PORTAL || son.pathname.toLowerCase().includes("login")) return { giris: false };
    if (!ana.ok) throw new Error(`Portal ${ana.status}`);

    const al = (yol) => servis(yol).finally(ilerleme);
    const yemek = (ogun) => ogunAl(ogun, new Date());

    // Biri okunamazsa diğerleri yine gösterilir.
    const [bakiye, ogle, aksam, bildirim] = await Promise.allSettled([
      al("GetBalance"), yemek("itu-ogle-yemegi-genel"), yemek("itu-aksam-yemegi-genel"), al("GetNotification?all=false"),
    ]);
    const deger = (s) => (s.status === "fulfilled" ? s.value : undefined);

    const bildirimler = deger(bildirim)?.NotificationInformationList;
    return {
      giris: true,
      eksik: [bakiye, ogle, aksam, bildirim].filter((s) => s.status === "rejected").length,
      bakiye: deger(bakiye)?.BalanceInformation?.Balance,
      yemek: { tarih: gunYaz(new Date()), ogle: deger(ogle) ?? [], aksam: deger(aksam) ?? [] },
      bildirimler: bildirimler?.map((b) => ({
        id: `${PORTAL_ANA}#${b.ObjectId}`, tur: "portal", kaynak: "Portal", baslik: b.Title,
        ayrinti: b.SummaryText, imza: b.Title, url: PORTAL_ANA, sayfa: PORTAL_SAYFA,
      })),
    };
  } catch (hata) {
    return { hata: `Portal: ${hata.message}` };
  }
}
