// Puan ve öneri kutusu. Yalnız Gönder'e basılınca, yalnız penceredekileri yollar.
import { veriIzni } from "./izin.js";
import { cv, dilde } from "./dil.js";
import { h, ikon, tost, bicim, hataliAlanlar } from "./arac.js";
import { pencere } from "./kampus.js";

// belgeler/geribildirim.gs dağıtımının adresi. Boşken kutu panelde hiç görünmez.
const ADRES = "https://script.google.com/macros/s/AKfycbwn294zGGHoAdd6wJZD-WsulVoJJ1_oj-C1Ojuz8_4HVsBbH-abmksm9PCN3HO4H74p/exec";
export const geriBildirimAcik = ADRES !== "";
export const SAYAC_ADRES = ADRES; // kullanım ölçümü de aynı tabloya yazar (sayac.js)

const HAFTALIK = 10, HAFTA_MS = 7 * 864e5; // kişi başına son 7 günde
const sonGonderimler = async () => ((await chrome.storage.local.get("geriZamanlar")).geriZamanlar ?? []).filter((z) => Date.now() - z < HAFTA_MS);

export const OZELLIKLER = ["Genel", "Takvim", "Program taslağı", "Dersler ve yoklama", "Ödevler", "Notlar", "Mail", "Kampüs", "Bildirimler"];
const TURLER = ["Öneri", "Şikayet", "Hata"];
const bosTaslak = () => ({ no: crypto.randomUUID(), puanlar: {}, tur: "Öneri", metin: "", gizle: false, puanVer: false });
let taslak = bosTaslak(); // pencere kapanırsa yazılanlar kaybolmasın

function yildizlar(ozellik) {
  const grup = h("fieldset.puan", h("legend", cv(ozellik)), h("div", [1, 2, 3, 4, 5].map((n) => h("label", { title: cv`${n} puan` },
    h("input", { type: "radio", name: `puan-${ozellik}`, "aria-label": cv`${n} puan`, checked: taslak.puanlar[ozellik] === n, onchange: () => { taslak.puanlar[ozellik] = n; boya(); },
      onclick: () => { if (onceki === n) { delete taslak.puanlar[ozellik]; boya(); } } }), ikon("yildiz")))));
  let onceki;
  // Seçili yıldıza yeniden basmak puanı kaldırır.
  grup.addEventListener("pointerdown", () => (onceki = taslak.puanlar[ozellik]));
  grup.addEventListener("keydown", () => (onceki = undefined));
  const boya = () => grup.querySelectorAll("label").forEach((l, i) => { const p = taslak.puanlar[ozellik] ?? 0; l.classList.toggle("dolu", i < p); l.firstChild.checked = i + 1 === p; });
  boya();
  return grup;
}

let ADSIZ_SIKAYET;
dilde(() => { ADSIZ_SIKAYET = cv("Şikayet isimle gönderilir. Adın Ninova'dan okunur: önce Ninova'ya giriş yap."); });
// Şikayet isimle gider. Gizleme seçimi unutulmaz: türü geri değiştirince ad kendiliğinden açığa çıkmasın.
const gizliMi = () => taslak.gizle && taslak.tur !== "Şikayet";

export async function geriBildirimAc(kaynak) {
  // Ad Ninova'dan gelir ve burada değiştirilemez: ya olduğu gibi gider ya da hiç gitmez.
  const isim = String((await chrome.storage.local.get("ad")).ad ?? "").trim().slice(0, 60);
  const kutu = document.getElementById("ayrinti"), hata = h("p.odevHata", { role: "alert" });
  const metin = h("textarea", { id: "geriMetin", rows: "4", maxlength: "2000", placeholder: cv("Şöyle olsa daha iyi olurdu…"), value: taslak.metin, oninput: (e) => (taslak.metin = e.target.value) });
  const ad = h("p", { id: "geriAd" }, isim || cv("Henüz okunmadı"));
  const gizle = h("input", { type: "checkbox", onchange: (e) => { taslak.gizle = e.target.checked; adCiz(); } }), adNotu = h("p.taslakNot", { "aria-live": "polite" });
  const turler = h("div.gunSuz", { role: "group", "aria-label": cv("Yazının türü") }, TURLER.map((t) => h("button", { type: "button", "aria-pressed": String(t === taslak.tur), onclick: (e) => { taslak.tur = t; for (const b of turler.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); adCiz(); } }, cv(t))));
  const gonder = h("button.ana", { type: "submit" });
  const adCiz = () => {
    const sikayet = taslak.tur === "Şikayet", gizli = gizliMi() || !isim;
    gizle.checked = gizli && !sikayet; gizle.disabled = sikayet || !isim; ad.classList.toggle("gizli", gizli);
    adNotu.textContent = !isim ? (sikayet ? ADSIZ_SIKAYET : cv("Adın Ninova'dan okunur. Şimdilik isimsiz gider.")) : sikayet ? cv("Şikayetler isimle gönderilir.") : gizli ? cv("Kimin gönderdiği görünmez.") : cv("Adın geliştiriciye görünür.");
    gonder.replaceChildren(ikon("gonder"), gizli && !sikayet ? cv("İsimsiz gönder") : cv("İsmimle gönder"));
  };
  const puanlar = h("div.puanlar", { id: "geriPuanlar" }, OZELLIKLER.map(yildizlar));
  // Kapatılan puanlar gönderilmez ama yeniden açılınca yerinde durur.
  const puanDugme = h("button.puanAc", { type: "button", "aria-controls": "geriPuanlar", onclick: () => { taslak.puanVer = !taslak.puanVer; puanCiz(); } });
  const puanCiz = () => { puanlar.hidden = !taslak.puanVer; puanDugme.setAttribute("aria-expanded", String(taslak.puanVer)); puanDugme.replaceChildren(ikon("yildiz"), h("span", taslak.puanVer ? cv("Puan vermekten vazgeç") : cv("Puan ver")), ikon("asagi")); };
  const form = h("form.geriForm", { onsubmit: async (e) => {
    e.preventDefault();
    const giden = { no: taslak.no, tur: taslak.tur, puanlar: taslak.puanVer ? { ...taslak.puanlar } : {}, metin: taslak.metin.trim(), ad: gizliMi() ? "" : isim, surum: chrome.runtime.getManifest().version };
    if (!giden.metin && !Object.keys(giden.puanlar).length) { hata.textContent = cv("Bir puan ver ya da birkaç kelime yaz."); return hataliAlanlar([metin]); }
    if (giden.tur === "Şikayet" && !giden.ad) return void (hata.textContent = ADSIZ_SIKAYET);
    if (!giden.metin) giden.tur = "";
    if (giden.ad && !(await veriIzni("personallyIdentifyingInfo").catch(() => false))) return void (hata.textContent = cv("Adını göndermek için Firefox'un sorduğu izni vermen gerekiyor."));
    hata.textContent = ""; gonder.disabled = true; gonder.setAttribute("aria-busy", "true");
    try {
      const onceki = await sonGonderimler();
      if (onceki.length >= HAFTALIK) throw new Error("hafta", { cause: onceki.at(-HAFTALIK) + HAFTA_MS });
      // text/plain: tarayıcı ön istek atmadan yollar, Google ön isteği yanıtlamaz.
      const yanit = await fetch(ADRES, { method: "POST", credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(giden), signal: AbortSignal.timeout(20000) });
      const sonuc = await yanit.json();
      if (!sonuc.tamam) throw new Error(sonuc.hata);
      await chrome.storage.local.set({ geriZamanlar: [...onceki, Date.now()] });
      taslak = bosTaslak();
      if (form.isConnected) kutu.close();
      tost(cv("Gönderildi, teşekkürler."));
    } catch (h_) {
      hata.textContent = h_.message === "hafta" ? cv`Haftada en fazla ${HAFTALIK} geri bildirim gönderebilirsin. ${bicim(new Date(h_.cause), { weekday: "long", hour: "2-digit", minute: "2-digit" })} sonrasında yeniden dene.` : h_.message === "dolu" ? cv("Bugün çok fazla geri bildirim geldi. Yarın yeniden dene, yazdıkların panel açık kaldıkça durur.") : cv("Gönderilemedi. Yazdıkların duruyor, biraz sonra yeniden dene.");
    }
    gonder.disabled = false;
    gonder.removeAttribute("aria-busy");
  } }, h("div.formAlan", h("b", cv("Adın")), ad, h("label.onay", gizle, cv("İsmimi gizle")), adNotu), h("div", puanDugme, puanlar), h("div.formAlan", turler, h("label", { for: "geriMetin" }, cv("Ne değişsin?")), metin),
    h("p.taslakNot", cv`Yalnız burada yazdıkların ve sürüm numarası (${chrome.runtime.getManifest().version}) geliştiriciye gider.`), hata, h("div.dugmeler", gonder));
  adCiz(); puanCiz();
  pencere(kaynak, "mesaj", cv("Puan ver, fikrini yaz"), form);
}
