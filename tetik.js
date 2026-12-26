// Taramayı başlatır. Safari'de arka plan her zaman çalışmadığı için panel açıkken okumayı panel yapar.
import { SAFARI } from "./ortam.js";

const arkayaSor = (tip) => Promise.race([
  Promise.resolve(chrome.runtime.sendMessage({ hedef: "arka", tip })).catch(() => null), new Promise((r) => setTimeout(() => r(null), 20000)),
]);

export async function taraIste() {
  if (!SAFARI) return chrome.runtime.sendMessage({ hedef: "arka", tip: "tara" });
  const { tara, mail } = await import("./background.js");
  await Promise.all([tara(), mail()]);
  // Arka plan ancak panelin gördüğü oturumu kendisi de görebiliyorsa okur; yoksa hepsini kapalı sanırdı.
  if ((await chrome.storage.local.get("oturumNinova")).oturumNinova === true) await chrome.storage.local.set({ arkaGorur: (await arkayaSor("yokla")) === true });
}

// Safari, simgenin penceresi kapanınca eski sekmeye dönebiliyor. Panel açıldığı ilk anlarda geride kalırsa kendini öne alır.
async function oneGel() {
  const son = Date.now() + 2500;
  const gel = async () => {
    const sekme = await chrome.tabs.getCurrent();
    if (sekme && !sekme.active && Date.now() < son) await chrome.tabs.update(sekme.id, { active: true }).catch(() => {});
  };
  // Arkadaki sekmede sayaçlar yavaşlar, bu yüzden arkaya düştüğü an da dinlenir.
  document.addEventListener("visibilitychange", gel);
  while (Date.now() < son) { await gel(); await new Promise((r) => setTimeout(r, 250)); }
  document.removeEventListener("visibilitychange", gel);
}

// Kepler sekmesi açılınca panel beklemeden okur. Süren tarama sekmeyi görmemiş olabilir: o bitince bir kez daha bakılır.
let keplerSon = 0;
async function keplerAcildi() {
  if (Date.now() - keplerSon < 15000) return;
  keplerSon = Date.now();
  for (let i = 0; i < 2 && (await chrome.storage.local.get("oturumKepler")).oturumKepler !== true; i++) await taraIste();
}

// Safari'de panel açık kaldıkça düzenli okur; başka sekmede giriş yapılıp dönülünce de hemen bakar.
export function safariDongusu() {
  if (!SAFARI) return;
  if (location.search === "?ac") { history.replaceState(null, "", location.pathname + location.hash); oneGel(); }
  // Panel zaten açıksa simge yeni sekme açmaz, bunu öne getirir.
  chrome.runtime.onMessage.addListener((mesaj, _gonderen, yanitla) => {
    if (mesaj?.hedef !== "panel") return;
    if (mesaj.tip === "keplerAcildi") return void keplerAcildi();
    yanitla(true);
    oneGel();
  });
  setInterval(taraIste, 5 * 60000);
  let son = 0;
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden || Date.now() - son < 10000) return;
    son = Date.now();
    const v = await chrome.storage.local.get(["oturumNinova", "oturumKepler", "oturumPortal", "oturumMail"]);
    if (Object.keys(v).length < 4 || Object.values(v).includes(false)) taraIste();
  });
}
