// Simgenin yedek penceresi ve izin sayfasi. Arka plan calisiyorsa yalniz izin eksikken, sekmede acilir (?sekme).
const origins = chrome.runtime.getManifest().host_permissions;
const sekmede = location.search === "?sekme";
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const panel = async () => {
  if (sekmede) return location.replace(chrome.runtime.getURL("panel.html"));
  document.body.className = "aciliyor";
  document.body.hidden = false;
  // Safari pencereyi gec gosterir. Gorunmeden sekme acilirsa pencere eski sekmeyi one geri getiriyor.
  await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), bekle(1000)]);
  const acikMi = await Promise.race([Promise.resolve(chrome.runtime.sendMessage({ hedef: "panel" })).catch(() => false), bekle(500)]);
  if (acikMi !== true) await chrome.tabs.create({ url: chrome.runtime.getURL("panel.html?ac"), active: true });
  await bekle(300);
  window.close();
};
document.getElementById("izin").onclick = async () => { await chrome.permissions.request({ origins }).catch(() => false); panel(); };
document.getElementById("yine").onclick = panel;
chrome.permissions.contains({ origins }).catch(() => true).then((var_) => { if (var_) panel(); else { if (sekmede) document.body.className = "sekme"; document.body.hidden = false; } });
