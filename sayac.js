// Kullanım ölçümü: yalnız kullanıcı "Evet" derse panele girilen zaman, hangi sayfada ne kadar kalındığı, sayfaların sırası ve
// basılan düğmeler tutulur; günde bir kez, rastgele kurulum numarasıyla geliştiricinin Google tablosuna yollanır.
// Ad, öğrenci numarası, ders, not, mail ve adres çubuğundaki hiçbir numara eklenmez.
import { cv } from "./dil.js";
import { h } from "./arac.js";
import { SAYAC_ADRES } from "./geribildirim.js";
import { veriIzni, veriIzniVar } from "./izin.js";

// Yalnız bu listedeki adlar yazılır: "#posta/123" yalnız "mail" olur.
const SAYFALAR = ["bugun", "bildirimler", "takvim", "takvim/finaller", "takvim/taslak", "takvim/akademik", "dersler", "dersler/mesajlar", "odevler", "notlar", "mezuniyet", "mezuniyet/alinan", "mezuniyet/durum", "mezuniyet/staj", "mail", "kampus", "yardim"];
const DUGMELER = { araDugme: "ara", zil: "bildirimler", ayarlar: "ayarlar", yenile: "yenile", geri: "geribildirim" };
const DK = 6e4, DURGUN = 5 * DK, YENI = 30 * DK; // 5 dk dokunulmayan süre sayılmaz; 30 dk ara yeni ziyarettir
const ON = "olcum:", EN_COK_ADIM = 80, EN_COK_YAZI = 9000;
const depo = chrome.storage.local;

const gunu = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const saati = (d) => [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":");
const sayfa = () => {
  const [a, b] = (location.hash.slice(1) || "bugun").split("/"), ad = a === "posta" ? "mail" : a;
  return SAYFALAR.includes(`${ad}/${b}`) ? `${ad}/${b}` : SAYFALAR.includes(ad) ? ad : null;
};

let saatli = false; // saat 1.19.0'dan sonra eklendi: eskiden "Evet" diyenlere ayrıca sorulur, istemezlerse yalnız gün gider
let acik = false, ziyaret = null, etkin = 0, isaret = null; // isaret: sürenin işlediği an, sekme görünmüyorsa null
const yeniZiyaret = () => {
  const simdi = new Date();
  ziyaret = { id: crypto.randomUUID(), gun: gunu(simdi), ...(saatli && { saat: saati(simdi) }), adimlar: [], dugmeler: {} };
  const ad = sayfa();
  if (ad) ziyaret.adimlar.push([ad, 0]);
};
const sureIsle = () => {
  const simdi = Date.now(), son = ziyaret?.adimlar.at(-1);
  if (isaret !== null && son) son[1] += Math.max(0, Math.min(simdi, etkin + DURGUN) - isaret);
  isaret = document.visibilityState === "visible" ? simdi : null;
};
const yaz = () => { if (acik && ziyaret?.adimlar.length) depo.set({ [ON + ziyaret.id]: { ...ziyaret, son: Date.now() } }).catch(() => {}); };
function kipirda() {
  if (!acik) return;
  const simdi = Date.now(), ara = simdi - etkin;
  if (ara > DURGUN) sureIsle();
  if (ara > YENI) { yaz(); yeniZiyaret(); }
  etkin = simdi;
}
function sayfaDegisti() {
  if (!acik) return;
  kipirda(); sureIsle();
  const ad = sayfa();
  if (ad && ziyaret.adimlar.at(-1)?.[0] !== ad) {
    if (ziyaret.adimlar.length >= EN_COK_ADIM) { yaz(); yeniZiyaret(); } else ziyaret.adimlar.push([ad, 0]);
  }
  yaz();
}
function basla() {
  acik = true; etkin = Date.now(); isaret = document.visibilityState === "visible" ? etkin : null;
  yeniZiyaret(); yaz();
}

const hepsi = async () => Object.entries(await depo.get(null)).filter(([k]) => k.startsWith(ON));
// Bitmiş ziyaretler yollanır: başka sekmede süren ziyaret yarım gitmesin diye son yarım saatte yazılanlar bekler.
async function gonder() {
  const { olcumIzni, olcumNo, olcumSon } = await depo.get(["olcumIzni", "olcumNo", "olcumSon"]);
  if (olcumIzni !== true || !olcumNo || olcumSon === gunu() || !(await veriIzniVar("technicalAndInteraction"))) return; // izin Firefox ayarlarından geri alınmış olabilir
  const biten = (await hepsi()).filter(([, z]) => Date.now() - z.son > YENI + DURGUN).sort(([, a], [, b]) => a.son - b.son);
  const giden = [], anahtar = [];
  let boy = 0;
  for (const [k, z] of biten) {
    const o = { id: z.id, gun: z.gun, ...(z.saat && { saat: z.saat }), adimlar: z.adimlar.map(([ad, ms]) => [ad, Math.round(ms / 1000)]), dugmeler: z.dugmeler };
    boy += JSON.stringify(o).length;
    if (giden.length && boy > EN_COK_YAZI) break;
    giden.push(o); anahtar.push(k);
  }
  if (!giden.length) return;
  try {
    // text/plain: tarayıcı ön istek atmadan yollar, Google ön isteği yanıtlamaz.
    const yanit = await fetch(SAYAC_ADRES, { method: "POST", credentials: "omit", referrerPolicy: "no-referrer", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ tur: "kullanim", surum: chrome.runtime.getManifest().version, no: olcumNo, ziyaretler: giden }), signal: AbortSignal.timeout(20000) });
    if (!(await yanit.json()).tamam) return;
    await depo.remove(anahtar);
    if (anahtar.length === biten.length) await depo.set({ olcumSon: gunu() });
  } catch { /* sonraki açılışta yeniden denenir; betik aynı ziyareti iki kez yazmaz */ }
}

async function karar(izin) {
  if (izin) izin = await veriIzni("technicalAndInteraction").catch(() => false);
  if (izin) { saatli = true; await depo.set({ olcumIzni: true, olcumSaat: true, olcumNo: crypto.randomUUID() }); return basla(); }
  acik = false; ziyaret = null; isaret = null;
  await depo.set({ olcumIzni: false });
  await depo.remove(["olcumNo", "olcumSon", "olcumSaat", ...(await hepsi()).map(([k]) => k)]);
}
const vaat = () => h("p.sayacVaat", cv("Adın, öğrenci numaran, notların ve maillerin "), h("strong", cv("TOPLANMAYACAKTIR.")));

// İlk kurulumda önce açılış ekranı oynar; soru onun üstünü kapatmasın diye panel açılınca gelir.
const acilistanSonra = (is) => {
  let bos = 0;
  const saat = setInterval(() => { bos = document.getElementById("acilis") || document.visibilityState !== "visible" ? 0 : bos + 1; if (bos >= 4) { clearInterval(saat); is(); } }, 300);
};
// İlk açılışta bir kez sorulur; iki düğmeden birine basınca panele geçilir.
const sor = () => soruAc(karar, cv("Evet, yardım ederim"), cv("Hayır, istemiyorum"), cv("İTÜ Kampüs'ü geliştirmemize yardım etmek ister misin?"), () => [
    h("p", cv("Evet dersen şunlar günde bir kez geliştiriciye gider:")),
    h("ul", h("li", cv("hangi sayfada ne kadar kaldığın, sayfaları hangi sırayla gezdiğin ve en son hangisinden çıktığın")), h("li", cv("ara, bildirimler, ayarlar, yenile ve geri bildirim düğmelerine kaç kez bastığın")), h("li", cv("panele girdiğin zaman (gün, saat, dakika ve saniye), eklentinin sürümü ve bu kuruluma verilen rastgele bir numara")))]);
// Ölçüme saatten önce "Evet" demiş olana bir kez sorulur. "Hayır" ölçümü kapatmaz.
const saatSor = () => soruAc(async (izin) => { saatli = izin; await depo.set({ olcumSaat: izin }); if (izin && ziyaret) { ziyaret.saat = saati(new Date()); yaz(); } },
  cv("Evet, gitsin"), cv("Hayır, yalnız gün"), cv("Panele girdiğin zaman da gitsin mi?"), () => [
    h("p", cv("Kullanım ölçümüne daha önce izin verdin. Zaman olarak şimdiye kadar yalnız gün gidiyordu. Evet dersen panele girdiğin saat, dakika ve saniye de geliştiriciye gider.")),
    h("p", cv("Hayır dersen ölçüm eskisi gibi sürer."))]);
function soruAc(secince, evet, hayir, baslik, icerik) {
  const sec = async (izin) => { kutu.remove(); await secince(izin); };
  const kutu = h("dialog", { id: "sayacSor", "aria-labelledby": "sayacBaslik", oncancel: (e) => e.preventDefault() },
    h("h2", { id: "sayacBaslik" }, baslik), ...icerik(), vaat(),
    h("div.dugmeler", h("button.ana", { type: "button", onclick: () => sec(true) }, evet), h("button.ikincil", { type: "button", onclick: () => sec(false) }, hayir)),
    h("small", cv("Seçimini istediğin zaman Ayarlar > Gizlilik'ten değiştirebilirsin.")));
  // Esc iki kez basılınca tarayıcı yine de kapatır: seçim yapılmadıysa geri açılır.
  kutu.addEventListener("close", () => kutu.isConnected && kutu.showModal());
  document.body.append(kutu);
  kutu.showModal();
}

// Ayarlar penceresindeki aç/kapat kutusu.
export function sayacAyari() {
  const no = h("small"), giden = h("small"), goster = async () => { const { olcumIzni, olcumNo, olcumSaat } = await depo.get(["olcumIzni", "olcumNo", "olcumSaat"]); kutu.checked = olcumIzni === true;
    giden.textContent = olcumIzni === true && !olcumSaat ? cv("Gidenler: hangi sayfada ne kadar kaldığın, bastığın düğmeler ve girdiğin gün.") : cv("Gidenler: hangi sayfada ne kadar kaldığın, bastığın düğmeler ve panele girdiğin zaman (saniyesine kadar).");
    no.textContent = olcumNo ? cv`Kurulum numaran: ${olcumNo}. Gönderilenlerin silinmesini istersen bu numarayı geri bildirimden yaz. Ölçümü kapatınca numara silinir.` : ""; };
  const kutu = h("input", { type: "checkbox", onchange: async (e) => { await karar(e.target.checked); goster(); } });
  goster();
  return h("div.sayacAyar", h("label", kutu, h("span", cv("Geliştirmeye yardım et (kullanım ölçümü)"))), giden, vaat(), no);
}

if (SAYAC_ADRES) {
  depo.get(["olcumIzni", "olcumSaat"]).then(({ olcumIzni, olcumSaat }) => { if (olcumIzni === undefined) acilistanSonra(sor); else if (olcumIzni === true) { saatli = olcumSaat === true; basla(); gonder(); if (olcumSaat === undefined) acilistanSonra(saatSor); } });
  // Başka sekmede kapatılırsa burada da durur.
  chrome.storage.onChanged.addListener((d, alan) => { if (alan === "local" && d.olcumIzni?.newValue === false) { acik = false; ziyaret = null; isaret = null; } });
  addEventListener("hashchange", sayfaDegisti);
  for (const olay of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(olay, () => Date.now() - etkin > 1000 && kipirda(), { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => { if (!acik) return; if (document.visibilityState === "visible") kipirda(); sureIsle(); yaz(); });
  addEventListener("pagehide", () => { if (acik) { sureIsle(); yaz(); } });
  addEventListener("click", (e) => {
    const ad = acik && DUGMELER[e.target.closest?.("button[id]")?.id];
    if (ad) { kipirda(); ziyaret.dugmeler[ad] = (ziyaret.dugmeler[ad] ?? 0) + 1; yaz(); }
  }, true);
}
