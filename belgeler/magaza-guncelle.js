// Yalnız mağaza paketinde, guncelle.js yerine konur. Yeni sürümü Chrome indirir; panel açıkken kurmayıp beklettiği için
// burada "Yeni sürüm" düğmesi çıkar, basınca eklenti yeni sürümle yeniden açılır. Dışarıdan kod indirilmez.
import { cv } from "./dil.js";
import { ikon } from "./arac.js";

const ARALIK = 6 * 36e5;
let soruldu = false;

async function goster() {
  const { hazirSurum } = await chrome.storage.session.get("hazirSurum");
  const dugme = document.getElementById("guncelle");
  dugme.hidden = !hazirSurum || hazirSurum === chrome.runtime.getManifest().version;
  if (dugme.hidden) return;
  dugme.replaceChildren(ikon("indir"), cv("Yeni sürüm"));
  dugme.title = cv`${hazirSurum} hazır. Basınca panel yeni sürümle yeniden açılır.`;
  dugme.onclick = async () => {
    dugme.disabled = true;
    await chrome.storage.local.set({ yenidenAc: Date.now() }); // background.js paneli geri açar
    chrome.runtime.reload();
  };
}
const hazir = async (surum) => { await chrome.storage.session.set({ hazirSurum: surum }); await goster(); };

export async function guncellemeDenetle() {
  await goster();
  if (soruldu || !chrome.runtime.requestUpdateCheck) return; // dil değişince yalnız düğme yeniden yazılır
  soruldu = true;
  chrome.runtime.onUpdateAvailable.addListener(({ version }) => hazir(version));
  const { magazaSoruldu = 0 } = await chrome.storage.local.get("magazaSoruldu");
  if (Date.now() - magazaSoruldu < ARALIK) return;
  await chrome.storage.local.set({ magazaSoruldu: Date.now() });
  try {
    const { status, version } = await chrome.runtime.requestUpdateCheck();
    // Sürüm panel açılmadan önce indiyse olay yeniden gelmeyebilir; inmesi için bir dakika tanınır.
    if (status === "update_available") setTimeout(() => hazir(version), 60000);
  } catch { /* sonraki açılışta yine sorulur */ }
}
