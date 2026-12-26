// Safari'nin arka plani. Bu dosyada yalniz ASCII harf kullan: Safari onu UTF-8 okumayabilir, moduller her zaman UTF-8 okunur.
if (globalThis.browser?.runtime) try { globalThis.chrome = globalThis.browser; } catch { /* salt okunursa oldugu gibi kalir */ }
const arka = () => import("./background.js");
// Dinleyiciler hemen kurulur ki arka plan bir olayla uyandiginda o olay kacmasin.
chrome.runtime.onMessage.addListener((mesaj, _gonderen, yanitla) => {
  if (mesaj?.hedef !== "arka") return;
  // obs.js'teki keplerCikis ile ayni is; panel kapaliyken de modul yuklemeden hemen yapilir.
  if (mesaj.tip === "cikis") {
    chrome.storage.local.set({ keplerOlay: { acik: false, zaman: mesaj.zaman }, oturumKepler: false, keplerSekme: "kapali" }).then(() => chrome.storage.session.remove("keplerAnahtar"));
    return;
  }
  if (mesaj.tip !== "yokla") return;
  arka().then((m) => m.ninovaGorunuyorMu()).catch(() => false).then(yanitla);
  return true;
});
chrome.alarms.onAlarm.addListener((alarm) => { arka().then((m) => m.zamanli(alarm.name === "mail" ? m.mail : m.tara)); });
arka().then((m) => m.alarmKur());

// Simgenin penceresi Safari'de paneli eski sekmenin arkasina atiyor. Bu satirlar calisiyorsa arka plan ayaktadir: pencere kaldirilir,
// tiklama burada karsilanir. Calismiyorsa manifest'teki safari-ac.html yedek olarak kalir.
chrome.action.onClicked.addListener(async () => {
  const origins = chrome.runtime.getManifest().host_permissions;
  if (!(await chrome.permissions.contains({ origins }).catch(() => true))) return chrome.tabs.create({ url: chrome.runtime.getURL("safari-ac.html?sekme") });
  const acikMi = await Promise.race([Promise.resolve(chrome.runtime.sendMessage({ hedef: "panel" })).catch(() => false), new Promise((r) => setTimeout(() => r(false), 500))]);
  if (acikMi !== true) await chrome.tabs.create({ url: chrome.runtime.getURL("panel.html?ac"), active: true });
});
chrome.action.setPopup({ popup: "" });
