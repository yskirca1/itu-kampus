// GitHub'da yıldız isteği. Bir süre kullanılınca çıkar; basan kişiye bir daha gösterilmez.
// Yıldızın gerçekten verilip verilmediği bilinemez, GitHub'a da sorulmaz: yalnız düğmeye basıldığı bu tarayıcıda tutulur.
import { cv, dilde } from "./dil.js";
import { h, ikon, dis } from "./arac.js";

export let YILDIZ;
dilde(() => { YILDIZ = [cv("GitHub'da yıldız ver"), "https://github.com/yskirca1/itu-kampus", "yildiz"]; });
const GUN_MS = 864e5, EN_AZ_GUN = 7, EN_AZ_ACILIS = 5, SONRA_GUN = 30, EN_COK = 2;

const oku = async () => (await chrome.storage.local.get("yildiz")).yildiz ?? { ilk: Date.now(), gunler: 0, sorulan: 0 };
const yaz = (degisen) => oku().then((y) => chrome.storage.local.set({ yildiz: { ...y, ...degisen } }));
const kaldir = () => document.getElementById("yildizKart")?.remove();
export const yildizBasildi = () => { kaldir(); return yaz({ bitti: true }); };

export async function yildizDenetle() {
  const y = await oku(), bugun = new Date().toDateString();
  if (y.bitti) return;
  if (y.sonGun !== bugun) { y.gunler++; y.sonGun = bugun; await chrome.storage.local.set({ yildiz: y }); }
  if (y.gunler < EN_AZ_ACILIS || Date.now() - y.ilk < EN_AZ_GUN * GUN_MS || Date.now() < (y.sonra ?? 0)) return;
  const sonra = () => { kaldir(); yaz({ sorulan: y.sorulan + 1, sonra: Date.now() + SONRA_GUN * GUN_MS, bitti: y.sorulan + 1 >= EN_COK }); };
  const git = dis(YILDIZ[1], ikon("yildiz"), cv("Yıldız ver"));
  git.className = "ana";
  git.addEventListener("click", yildizBasildi);
  kaldir();
  document.body.append(h("section", { id: "yildizKart", "aria-label": cv("GitHub'da yıldız ver") },
    h("b", cv("İşine yaradı mı?")), h("p", cv("GitHub'da bir yıldız, başka öğrencilerin de bulmasına yardım eder. GitHub hesabı gerekir.")),
    h("div.dugmeler", git, h("button.ikincil", { type: "button", onclick: sonra }, y.sorulan + 1 >= EN_COK ? cv("Bir daha sorma") : cv("Sonra")))));
}
