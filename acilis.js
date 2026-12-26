// İlk okuma sürerken dönen açılış: siteler çarpıyla kesilir, girdaba çekilir, ortadan İTÜ Kampüs çıkar.
import { h } from "./arac.js";

const SURE = 6500, LOGO_VAR = 0.7, LOGO_BITER = 0.9;
const BINA = "M12 105V100H18V35H15V30H18V26H38V30H41V35H38V46H44V41H56C56 39 58 38 59 38 59 34.500 61 32.500 64 31.500 67 32.500 69 34.500 69 38 70 38 72 39 72 41H84V46H90V35H87V30H90V26H110V30H113V35H110V100H116V105zM25 38.5h6v7h-6zM97 38.5h6v7h-6zM18 49h20v1.5h-20zM90 49h20v1.5h-20zM25 54h6v12h-6zM97 54h6v12h-6zM18 70h92v2h-92zM25 77h6v13h-6zM97 77h6v13h-6zM40 66V56.5a2.5 2.5 0 0 1 5 0V66zM83 66V56.5a2.5 2.5 0 0 1 5 0V66zM40 90V79.5a2.5 2.5 0 0 1 5 0V90zM83 90V79.5a2.5 2.5 0 0 1 5 0V90zM50.5 65V55.0a3.0 3.0 0 0 1 6 0V65zM71.5 65V55.0a3.0 3.0 0 0 1 6 0V65zM61 65V55.0a3.0 3.0 0 0 1 6 0V65zM49 91V81.25a2.25 2.25 0 0 1 4.5 0V91zM74.5 91V81.25a2.25 2.25 0 0 1 4.5 0V91zM56.5 105V83.5a7.5 7.5 0 0 1 15 0V105z";
// Ninova ve İTÜ Yardım logoları sitelerin kendi dosyaları (İTÜ'ye ait). Kepler'in simgesi sekmesindeki kep, lacivertte görünsün diye beyaz.
const kartlar = [
  ["kepler", -205, -120, `<g fill="#fff"><path d="M0-62 74-32 0-2-74-32z"/><path d="M-43-10 0 7 43-10V12C43 32-43 32-43 12z"/><path d="M58-22h7V8l5 7-8.500 9-8.500-9 5-7z"/><text y="62" font-size="33" font-weight="700" letter-spacing="4">KEPLER</text></g>`],
  ["ninova", 205, -120, `<image href="logolar/ninova.png" x="-112" y="-40" width="224" height="80"/>`],
  ["yardim", 0, 140, `<image href="logolar/yardim.png" x="-125" y="-19.400" width="250" height="38.800"/>`],
];
const PARCALAR = [["ust", "0,0 -130,-76 130,-76"], ["sag", "0,0 130,-76 130,76"], ["alt", "0,0 130,76 -130,76"], ["sol", "0,0 -130,76 -130,-76"]];

// Sabit çizim; içine siteden gelen hiçbir değer girmez.
const CIZIM = `<svg viewBox="-330 -260 660 600" aria-hidden="true"><defs>
${kartlar.map(([ad, , , ic]) => `<g id="ak-${ad}">${ic}</g>`).join("")}${PARCALAR.map(([ad, n]) => `<clipPath id="ap-${ad}"><polygon points="${n}"/></clipPath>`).join("")}</defs>
<g class="aRuzgar">${[0, 120, 240].map((a) => `<path transform="rotate(${a})" d="M250 0C240 130 90 190-20 130-100 85-90-10-20-30"/>`).join("")}</g>
${kartlar.map(([ad, x, y], i) => `<g class="aDon" style="--g:${i * 0.13}s"><g class="aYer" style="--x:${x}px;--y:${y}px;--g:${i * 0.13}s">
<use class="aButun" href="#ak-${ad}" style="--g:${i * 0.13}s"/>${PARCALAR.map(([p]) => `<g class="aParca ${p}" style="--g:${i * 0.13}s"><use href="#ak-${ad}" clip-path="url(#ap-${p})"/></g>`).join("")}
<path class="aKes" pathLength="100" d="M-116-67 116 67" style="--g:${i * 0.13}s"/><path class="aKes iki" pathLength="100" d="M116-67-116 67" style="--g:${i * 0.13}s"/></g></g>`).join("")}
<circle class="aHalka" r="120"/><g class="aLogo"><path transform="scale(2.5) translate(-64 -72)" fill="#f47b20" fill-rule="evenodd" d="${BINA}"/><text y="150" fill="#f47b20" font-size="50" font-weight="700" letter-spacing="-1">İTÜ Kampüs</text></g></svg>`;

const EN_COK = 20000; // yavaş kalan bir site paneli kilitlemesin; okuma arkada sürer
let acik = null, atlandi = false;
export const acilisVar = () => !!acik;
export function acilisAc() {
  if (acik || atlandi) return;
  const cizim = h("div.acilisCizim"), kapat = h("button", { type: "button", onclick: () => kaldir(kutu) }, "Beklemeden aç");
  cizim.innerHTML = CIZIM;
  const kutu = acik = h("div", { id: "acilis" }, cizim, h("p", { role: "status" }, "Derslerin ve notların ilk kez okunuyor"), kapat);
  for (const id of ["yan", "ana"]) document.getElementById(id).inert = true;
  document.body.append(kutu);
  setTimeout(() => kaldir(kutu), EN_COK);
}

function kaldir(kutu) {
  if (acik !== kutu) return;
  acik = null; atlandi = true; // bu sayfada bir kez yeter
  for (const id of ["yan", "ana"]) document.getElementById(id).inert = false;
  kutu.classList.add("biter");
  setTimeout(() => kutu.remove(), 450);
}

// Veri hazır olunca yarıda kesmez, logonun göründüğü anı bekler (en çok bir tur).
export function acilisBitir() {
  const kutu = acik;
  if (!kutu || kutu.dataset.bitiyor) return;
  kutu.dataset.bitiyor = "1";
  const an = kutu.querySelector(".aLogo").getAnimations()[0];
  const evre = an ? ((an.currentTime ?? 0) % SURE) / SURE : LOGO_VAR;
  const bekle = evre >= LOGO_VAR && evre <= LOGO_BITER ? 0 : ((LOGO_VAR + 0.06 - evre + 1) % 1) * SURE;
  setTimeout(() => kaldir(kutu), bekle);
}
