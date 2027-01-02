// Taramayı başlatır. Safari'de arka plan her zaman çalışmadığı için panel açıkken okumayı panel yapar.
import { SAFARI, baglantilariTut } from "./ortam.js";
import { sekmeJetonu, keplerOlayi, keplerCikis } from "./obs.js";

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

// Olaydan önce başlamış tarama onu bilmez: o bitince bir kez daha okunur.
async function sonrasiniTara(zaman) {
  await taraIste();
  if ((await import("./background.js")).taramaBasi < zaman) await taraIste();
}

// Kepler sekmesi açılınca panel beklemeden okur. Giriş henüz oturmamış olabilir: yalnız anahtar, aralıklarla birkaç kez sorulur.
let keplerAraniyor = false;
async function keplerAcildi() {
  if (keplerAraniyor || (await chrome.storage.local.get("oturumKepler")).oturumKepler === true) return;
  keplerAraniyor = true;
  try {
    for (let i = 0, son = Date.now() + 25000; Date.now() < son; i++) {
      if (i) await new Promise((r) => setTimeout(r, 1500));
      if (!(await sekmeJetonu())) continue;
      const zaman = Date.now();
      await keplerOlayi(true, zaman);
      return void sonrasiniTara(zaman);
    }
  } finally { keplerAraniyor = false; }
}
async function cikisYapildi(zaman) {
  await keplerCikis(zaman);
  await sonrasiniTara(zaman);
}

// Chrome, Brave ve Edge: başka sekmede giriş yapılıp panele dönülünce arka plana haber verilir, yenile düğmesi beklenmez.
export async function girisIzle() {
  if (SAFARI) return;
  let son = 0;
  const bak = async () => {
    if (document.hidden || Date.now() - son < 2000) return;
    son = Date.now();
    const v = await chrome.storage.local.get(["oturumNinova", "oturumKepler", "oturumPortal", "oturumMail"]);
    if (Object.values(v).includes(false)) Promise.resolve(chrome.runtime.sendMessage({ hedef: "arka", tip: "girisBak" })).catch(() => {});
  };
  document.addEventListener("visibilitychange", bak);
  addEventListener("focus", bak);
  await bak();
}

// Safari'de panel açık kaldıkça düzenli okur; başka sekmede giriş yapılıp dönülünce de hemen bakar.
export function safariDongusu() {
  if (!SAFARI) return;
  baglantilariTut(document);
  if (location.search === "?ac") { history.replaceState(null, "", location.pathname + location.hash); oneGel(); }
  // Panel zaten açıksa simge yeni sekme açmaz, bunu öne getirir.
  chrome.runtime.onMessage.addListener((mesaj, _gonderen, yanitla) => {
    if (mesaj?.hedef === "arka" && mesaj.tip === "cikis") return void cikisYapildi(mesaj.zaman);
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
