// Firefox'ta eklentinin site erişimi kullanıcıya bağlıdır: kurulurken verilmeyebilir, sonradan kapatılabilir. Eksikse panelde sorulur.
import { cv } from "./dil.js";
import { h, ikon } from "./arac.js";
import { FIREFOX } from "./ortam.js";

// Firefox, geliştiriciye giden veriyi kendi penceresinde de sorar; tıklamanın içinden çağrılmalıdır. Öbür tarayıcılarda hep evettir.
// tur: "technicalAndInteraction" (kullanım ölçümü) ya da "personallyIdentifyingInfo" (geri bildirimdeki ad).
export const veriIzni = async (tur) => !FIREFOX || chrome.permissions.request({ data_collection: [tur] });
export const veriIzniVar = async (tur) => !FIREFOX || !!(await chrome.permissions.getAll()).data_collection?.includes(tur);

export async function siteIzniDenetle(tazele) {
  if (!FIREFOX) return;
  const origins = chrome.runtime.getManifest().host_permissions;
  const bak = async () => {
    const eski = document.getElementById("siteIzni"), tamam = await chrome.permissions.contains({ origins });
    if (tamam) return eski?.remove();
    if (eski) return;
    document.getElementById("icerik").before(h("section.kart.siteIzni", { id: "siteIzni", role: "alert" }, h("header", h("h2", ikon("kilit"), cv("İTÜ sitelerine erişim izni gerekiyor"))),
      h("p", cv("Firefox bu izni ayrıca soruyor. İzin vermezsen ders, not ve maillerin okunamaz. Yalnız İTÜ adresleri istenir.")),
      // İzin penceresi ancak tıklamanın içinden açılabilir; önce başka bir şey beklenmez.
      h("button.ana", { type: "button", onclick: () => chrome.permissions.request({ origins }).then((oldu) => { if (oldu) { bak(); tazele(); } }) }, cv("İzin ver"))));
  };
  chrome.permissions.onAdded.addListener(bak); chrome.permissions.onRemoved.addListener(bak);
  await bak();
}
