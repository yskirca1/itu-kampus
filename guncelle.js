// Yeni sürüm denetimi. GitHub'a yalnız "son sürüm ne" diye sorulur, hiçbir bilgi gönderilmez.
import { cv } from "./dil.js";
import { h, ikon, dis } from "./arac.js";
import { pencere } from "./kampus.js";

const DEPO = "yskirca1/itu-kampus", HAM = `https://raw.githubusercontent.com/${DEPO}`, ARALIK = 6 * 36e5;
const ZIP = `https://github.com/${DEPO}/releases/latest/download/itu-kampus.zip`;
export const yeniMi = (a, b) => { const [x, y] = [a, b].map((s) => String(s).split(".").map(Number)); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const al = async (yol) => {
  const yanit = await fetch(`${HAM}/${yol}`, { credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer" });
  if (!yanit.ok) throw new Error(cv`GitHub ${yanit.status}`);
  return yanit;
};

export async function guncellemeDenetle() {
  let { sonSurum: surum } = await chrome.storage.local.get("sonSurum");
  if (!surum || Date.now() - surum.zaman > ARALIK) {
    try {
      const { surum: no, yenilikler = [] } = await (await al("main/dosyalar.json")).json();
      if (/^\d+\.\d+\.\d+$/.test(no)) await chrome.storage.local.set({ sonSurum: surum = { no, yenilikler: yenilikler.map(String), zaman: Date.now() } });
    } catch { /* bağlantı yoksa sonraki açılışta bakılır */ }
  }
  const dugme = document.getElementById("guncelle"), var_ = surum && yeniMi(surum.no, chrome.runtime.getManifest().version);
  dugme.hidden = !var_;
  if (var_) { dugme.replaceChildren(ikon("indir"), cv("Yeni sürüm")); dugme.onclick = () => ac(dugme, surum); }
}

// ---- Eklenti klasörüne yazma. Kullanıcı klasörü bir kez seçer, tarayıcı izni hatırlar. ----
const depo = () => new Promise((tamam, red) => {
  const i = indexedDB.open("guncelle", 1);
  i.onupgradeneeded = () => i.result.createObjectStore("klasor");
  i.onsuccess = () => tamam(i.result); i.onerror = () => red(i.error);
});
const depoIs = async (tur, is) => { const db = await depo(); return new Promise((tamam, red) => { const r = is(db.transaction("klasor", tur).objectStore("klasor")); r.onsuccess = () => tamam(r.result); r.onerror = () => red(r.error); }); };

async function dogruMu(klasor) {
  try {
    const m = JSON.parse(await (await (await klasor.getFileHandle("manifest.json")).getFile()).text()), bu = chrome.runtime.getManifest();
    return m.name === bu.name && m.version === bu.version;
  } catch { return false; }
}
async function klasorAl() {
  const eski = await depoIs("readonly", (s) => s.get("k")).catch(() => null);
  if (eski && await eski.requestPermission({ mode: "readwrite" }) === "granted" && await dogruMu(eski)) return eski;
  const k = await showDirectoryPicker({ id: "itu-kampus", mode: "readwrite", startIn: "documents" });
  if (!(await dogruMu(k))) throw new Error(cv("Bu klasör açık olan eklentinin klasörü değil. İçinde manifest.json olan itu-kampus klasörünü seç."));
  await depoIs("readwrite", (s) => s.put(k, "k"));
  return k;
}

const ozet = async (veri) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", veri))].map((b) => b.toString(16).padStart(2, "0")).join("");
// Önce bütün dosyalar inip doğrulanır, sonra yazılır; manifest en sona kalır ki yarım kalan güncelleme yeni sürüm sayılmasın.
export async function dosyalariIndir(no) {
  const { surum, dosyalar } = await (await al(`v${no}/dosyalar.json`)).json();
  const adlar = Object.keys(dosyalar);
  if (surum !== no || !adlar.includes("manifest.json") || adlar.some((a) => !/^[\w-]+(\.[\w-]+)*(\/[\w-]+(\.[\w-]+)*)*$/.test(a))) throw new Error(cv("Güncelleme listesi bozuk."));
  const liste = await Promise.all(adlar.map(async (ad) => {
    const veri = await (await al(`v${no}/${ad}`)).arrayBuffer();
    if (await ozet(veri) !== dosyalar[ad]) throw new Error(cv`${ad} doğru inmedi.`);
    return [ad, veri];
  }));
  return liste.sort(([a], [b]) => (a === "manifest.json") - (b === "manifest.json"));
}
export async function dosyalariYaz(klasor, liste) {
  for (const [ad, veri] of liste) {
    const yol = ad.split("/"), dosya = yol.pop();
    let yer = klasor;
    for (const k of yol) yer = await yer.getDirectoryHandle(k, { create: true });
    const yaz = await (await yer.getFileHandle(dosya, { create: true })).createWritable();
    await yaz.write(veri);
    await yaz.close();
  }
}

function ac(kaynak, { no, yenilikler }) {
  const yazabilir = "showDirectoryPicker" in window, durum = h("p.odevHata", { role: "alert" });
  const indir = h(`a.${yazabilir ? "ikincil" : "ana"}`, { href: ZIP }, cv("ZIP'i indir"));
  const guncelle = h("button.ana", { type: "button", onclick: async () => {
    durum.textContent = "";
    guncelle.disabled = true;
    try {
      const klasor = await klasorAl();
      guncelle.textContent = cv("Güncelleniyor");
      await dosyalariYaz(klasor, await dosyalariIndir(no));
      await chrome.storage.local.set({ yenidenAc: Date.now() });
      chrome.runtime.reload();
      return;
    } catch (hata) {
      if (hata.name !== "AbortError") durum.textContent = cv`Güncellenemedi: ${hata.message}`;
    }
    guncelle.textContent = cv("Güncelle"); guncelle.disabled = false;
  } }, cv("Güncelle"));
  pencere(kaynak, "indir", cv`İTÜ Kampüs ${no}`, yenilikler.length > 0 && h("ul.yenilikler", yenilikler.map((y) => h("li", y))),
    yazabilir ? h("p.taslakNot", cv("İlk seferde eklentinin klasörünü sorar. itu-kampus klasörünü seç, sonrakilerde tek tık yeter."))
      : h("div.elleAdimlar", h("p", cv("Tarayıcın dosyaları kendisi değiştiremiyor, bunu sen yapacaksın:")), h("ol", [
        cv("Aşağıdaki \"ZIP'i indir\" düğmesine bas."),
        cv("İnen itu-kampus.zip dosyasını aç (Mac'te çift tıkla, Windows'ta sağ tık, \"Tümünü ayıkla\")."),
        cv("Açılan dosyaların hepsini seç ve kopyala."),
        cv("Eklentiyi ilk kurduğun itu-kampus klasörünü aç, içine yapıştır. Sorulursa \"Değiştir\" de. Klasörü silme."),
        cv("Bu sayfayı yenile."),
      ].map((adim) => h("li", adim)))),
    durum, h("div.dugmeler", yazabilir && guncelle, indir, dis(`https://github.com/${DEPO}/releases`, cv("Sürüm notları"), ikon("dis"))));
}
