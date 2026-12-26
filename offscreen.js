import { tara } from "./oku.js";

chrome.runtime.onMessage.addListener((mesaj, _gonderen, yanitla) => {
  if (mesaj.hedef !== "offscreen") return;
  // İlerleme mesajları servis çalışanının uzun taramada kapanmasını önler.
  tara(() => chrome.runtime.sendMessage({ tip: "ilerleme" }).catch(() => {}), mesaj.bilgiler).then(yanitla);
  return true;
});
