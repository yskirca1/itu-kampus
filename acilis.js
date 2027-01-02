// İlk okuma ekranı: arı logodan kalkar, okunan her sitenin peteğine bal taşır; hepsi bitince logoya döner, panel altıgenden açılır.
// Petekler süs değil: her biri o sitenin okuması gerçekten bitince dolar (background.js, okumaAsama).
import { cv } from "./dil.js";
import { h } from "./arac.js";

// Logonun parçaları, merkezi 0,0. Altıgenin köşesi merkezden 241 birim.
const CERCEVE = "M-2 -240 -40 -220 -113 -180 -166 -150 -208 -125 -210 -123 -211 -121 -210 -88 -209 -88 -188 -92 -187 -93 -187 -110 -186 -111 -128 -144 -65 -179 -2 -213 1 -214 3 -214 97 -162 188 -111 189 -109 189 -94 190 -92 211 -88 212 -88 212 -121 211 -124 209 -125 194 -134 56 -212 5 -240 1 -241zM-209 14 -210 19 -210 117 -208 120 -35 221 0 241 3 240 10 236 210 120 211 117 211 41 211 14 201 18 189 22 188 23 188 105 187 107 1 214 -185 107 -186 105 -186 23 -187 22 -197 19z";
const GOVDE = "M-70 -146 -73 -144 -75 -140 -75 -137 -73 -133 -71 -131 -67 -129 -55 -126 -47 -122 -38 -114 -33 -107 -31 -103 -40 -95 -44 -90 -48 -84 -51 -77 -53 -67 -53 -62 -50 -51 -46 -46 -42 -46 -31 -49 -21 -51 0 -54 10 -53 24 -51 44 -46 48 -47 51 -50 53 -53 54 -58 55 -64 53 -77 48 -88 41 -96 34 -102 33 -103 33 -104 39 -113 44 -118 49 -122 57 -126 68 -129 74 -132 77 -137 77 -140 75 -144 73 -146 69 -147 64 -146 56 -143 48 -138 36 -127 21 -108 5 -111 -7 -111 -19 -108 -35 -128 -46 -138 -52 -142 -59 -145 -65 -147zM-12 -31 -26 -29 -37 -26 -46 -20 -55 -12 -61 -3 -67 9 -69 15 -43 9 -28 7 -9 5 12 5 24 6 44 9 70 15 70 14 69 10 61 -5 56 -12 51 -17 46 -21 38 -26 27 -29 14 -31 1 -32zM-17 32 -26 33 -46 36 -62 40 -73 44 -73 48 -72 57 -69 69 -66 77 -65 78 -41 71 -21 68 -2 67 18 68 42 71 67 78 68 76 70 71 73 60 75 48 75 44 59 39 35 34 15 32 -4 31zM-20 95 -38 98 -49 101 -52 102 -46 109 -36 118 -17 133 -14 136 -10 142 -7 148 1 167 1 167 6 153 11 143 16 135 40 116 48 108 53 102 51 101 39 98 21 95 -2 94z";
const KANAT = { sol: "M-188 -82 -206 -79 -223 -74 -236 -68 -240 -66 -244 -61 -247 -55 -248 -49 -247 -45 -243 -35 -235 -23 -224 -11 -211 -1 -200 5 -187 9 -172 10 -159 8 -142 4 -122 -2 -101 -10 -66 -24 -50 -31 -49 -32 -50 -34 -65 -44 -89 -58 -101 -64 -121 -72 -141 -78 -157 -81 -169 -83zM-73 -9 -105 4 -132 14 -148 19 -167 23 -170 28 -171 31 -170 35 -166 42 -159 48 -153 52 -145 54 -132 56 -126 56 -119 54 -114 52 -109 49 -103 44 -96 36 -87 23 -70 -9 -71 -10z", sag: "M165 -82 152 -80 138 -77 120 -71 105 -65 92 -59 71 -47 54 -36 51 -33 52 -31 54 -30 80 -19 113 -6 141 4 159 8 174 10 187 9 200 6 210 0 216 -4 229 -16 238 -27 243 -35 246 -43 247 -47 248 -52 245 -59 240 -65 230 -71 214 -77 197 -81 182 -83zM72 -10 81 10 92 29 102 42 112 50 118 54 124 55 129 56 136 56 143 55 150 53 157 50 162 47 168 41 171 35 171 28 169 24 168 23 149 19 133 14 106 4 74 -9z" };
const OLCEK = 100 / 241;

const ALTIGEN = "M0-100 86.600-50V50L0 100-86.600 50V-50z";
const KAYNAKLAR = [
  ["Ninova", -96, -166, "M-15-10h11q4 0 4 4v17q0-3-4-3h-11zM15-10H4Q0-10 0-6v17q0-3 4-3h11z"],
  ["Kepler", 96, -166, "M0-12 18-4 0 4-18-4zM-10 0v8q10 7 20 0V0M18-4V7"],
  ["Mail", 96, 166, "M-16-11h32v22h-32zM-16-10 0 3 16-10"],
  ["Portal", -96, 166, "M-13-13h10v10h-10zM3-13h10v10H3zM-13 3h10v10h-10zM3 3h10v10H3z"],
];
const DALGA = "M-300 0" + "q25-9 50 0t50 0".repeat(6) + "V240H-300z";

// Sabit çizim; içine siteden gelen hiçbir değer girmez.
const CIZIM = `<svg class="aDoku" aria-hidden="true"><defs><pattern id="aDoku" width="79.670" height="138" patternUnits="userSpaceOnUse"><path d="M39.840 0 79.670 23V69L39.840 92 0 69V23zM39.840 92V138"/></pattern></defs><rect width="100%" height="100%" fill="url(#aDoku)"/></svg>
<svg class="aSahne" viewBox="-200 -276 400 552" aria-hidden="true"><defs><clipPath id="aKirp"><path d="${ALTIGEN}" transform="scale(.94)"/></clipPath></defs>
${KAYNAKLAR.map(([ad, x, y, simge], i) => `<g transform="translate(${x} ${y})"><g class="aGoz" data-ad="${ad}" style="--g:${.12 + i * .07}s">
<path class="aIc" d="${ALTIGEN}" transform="scale(.94)"/><g clip-path="url(#aKirp)"><g class="aBal"><path d="${DALGA}"/></g></g><path class="aKenar" d="${ALTIGEN}" transform="scale(.94)"/>
<path class="aSimge" d="${simge}" transform="translate(0 -22)"/><text y="24">${ad}</text><text class="aHal" y="46">bekliyor</text></g></g>`).join("")}
<path class="aYanki" d="${ALTIGEN}"/><g class="aLogo"><path class="aCerceve" transform="scale(${OLCEK})" d="${CERCEVE}"/></g><g class="aIz"></g>
<g class="aAri"><g class="aBoy"><path class="aKanat" d="${KANAT.sol}"/><path class="aKanat" d="${KANAT.sag}"/><path d="${GOVDE}"/></g></g></svg>`;

const EN_COK = 20000; // yavaş kalan bir site paneli kilitlemesin; okuma arkada sürer
const SAKIN = matchMedia("(prefers-reduced-motion: reduce)");
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
let acik = null, atlandi = false;
export const acilisVar = () => !!acik;

export function acilisAc() {
  if (acik || atlandi) return;
  const cizim = h("div.acilisCizim");
  cizim.append(...new DOMParser().parseFromString(CIZIM, "text/html").body.childNodes);
  const baslik = h("h2", cv("Kampüsün hazırlanıyor")), durum = h("p", { role: "status" }, cv("Derslerin ve notların ilk kez okunuyor"));
  const kutu = h("div", { id: "acilis" }, cizim, baslik, durum, h("button", { type: "button", onclick: () => kaldir(a, true) }, cv("Beklemeden aç")));
  const a = acik = { kutu, baslik, durum, hal: {}, dolacak: [], bitiyor: false };
  for (const id of ["yan", "ana"]) document.getElementById(id).inert = true;
  document.body.append(kutu);
  a.ari = ariKur(kutu);
  dolas(a);
  setTimeout(() => kaldir(a, true), EN_COK);
}

// Arı her karede buradan çizilir: konum, baktığı yön, kanat, bir de arkasında bıraktığı iz.
function ariKur(kutu) {
  const ari = kutu.querySelector(".aAri"), boy = kutu.querySelector(".aBoy"), iz = kutu.querySelector(".aIz");
  const [sol, sag] = kutu.querySelectorAll(".aKanat");
  const k = { x: 0, y: 0, yon: 0, boy: 1, ucuyor: false };
  let ucus = null, son = { x: 0, y: 0 };
  const kare = (t) => {
    if (!kutu.isConnected) return;
    if (ucus) {
      const p = Math.min(1, (t - (ucus.bas ??= t)) / ucus.sure), e = p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2, u = 1 - e;
      const { b, c1, c2, s } = ucus;
      const egri = (n) => u ** 3 * b[n] + 3 * u * u * e * c1[n] + 3 * u * e * e * c2[n] + e ** 3 * s[n];
      const hiz = (n) => 3 * u * u * (c1[n] - b[n]) + 6 * u * e * (c2[n] - c1[n]) + 3 * e * e * (s[n] - c2[n]);
      k.x = egri("x"); k.y = egri("y"); k.boy = b.boy + (s.boy - b.boy) * e;
      // Gittiği yere bakar, konarken doğrulur.
      const hedef = p > .72 ? 0 : Math.atan2(hiz("y"), hiz("x")) * 180 / Math.PI + 90;
      k.yon += (((hedef - k.yon + 540) % 360) - 180) * .16;
      if (Math.hypot(k.x - son.x, k.y - son.y) > 13) {
        const n = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        n.setAttribute("cx", son.x); n.setAttribute("cy", son.y); n.setAttribute("r", 2.4);
        n.onanimationend = () => n.remove();
        iz.append(n); son = { x: k.x, y: k.y };
      }
      if (p === 1) { const { bitti } = ucus; ucus = null; bitti(); }
    } else k.yon += (((540 - k.yon) % 360) - 180) * .16;
    const evde = k.boy > .97, sallan = evde ? 0 : Math.sin(t / 210) * 3;
    ari.setAttribute("transform", `translate(${k.x.toFixed(2)} ${(k.y + sallan).toFixed(2)}) rotate(${k.yon.toFixed(1)})`);
    boy.setAttribute("transform", `scale(${(OLCEK * k.boy).toFixed(4)})`);
    const cirp = k.ucuyor ? Math.sin(t / 13) * 15 + 5 : 0;
    sol.setAttribute("transform", `rotate(${cirp.toFixed(1)} -45 0)`); sag.setAttribute("transform", `rotate(${(-cirp).toFixed(1)} 45 0)`);
    requestAnimationFrame(kare);
  };
  requestAnimationFrame(kare);
  return {
    uc(x, y, hedefBoy, sure) {
      k.ucuyor = true;
      const dx = x - k.x, dy = y - k.y, yan = (dx * (k.y + y) - dy * (k.x + x)) > 0 ? .34 : -.34; // eğri hep dışa açılır
      son = { x: k.x, y: k.y };
      return new Promise((bitti) => { ucus = { b: { ...k }, s: { x, y, boy: hedefBoy }, sure, bitti,
        c1: { x: k.x + dx * .25 + dy * yan, y: k.y + dy * .25 - dx * yan }, c2: { x: k.x + dx * .8 + dy * yan, y: k.y + dy * .8 - dx * yan } }; });
    },
    kon() { k.ucuyor = false; },
  };
}

const goz = (a, ad) => a.kutu.querySelector(`.aGoz[data-ad="${ad}"]`);
function doldur(a, ad) {
  goz(a, ad).classList.add("dolu");
  goz(a, ad).querySelector(".aHal").textContent = "okundu";
}

// Sırada bal bekleyen petek varsa oraya, yoksa okunması süren bir siteye uçar.
async function dolas(a) {
  if (SAKIN.matches) {
    while (acik === a && !(a.bitiyor && !a.dolacak.length)) { a.dolacak.splice(0).forEach((ad) => doldur(a, ad)); await bekle(150); }
    return acik === a && bitis(a);
  }
  await bekle(850);
  let sira = 0, disarida = false;
  while (acik === a) {
    const bal = a.dolacak.shift();
    const suren = KAYNAKLAR.filter(([ad]) => !a.hal[ad]);
    if (!bal && (a.bitiyor || !suren.length)) {
      if (disarida) { await a.ari.uc(0, 0, 1, 720); a.ari.kon(); disarida = false; }
      if (a.bitiyor) return acik === a && bitis(a);
      await bekle(120);
      continue;
    }
    const [ad, x, y] = bal ? KAYNAKLAR.find(([k]) => k === bal) : suren[sira++ % suren.length];
    await a.ari.uc(x, y - 80, .36, a.bitiyor ? 460 : 820);
    disarida = true;
    if (acik !== a) return;
    if (bal) { doldur(a, ad); await bekle(a.bitiyor ? 140 : 420); }
    else for (let i = 0; i < 9 && !a.dolacak.length && !a.bitiyor && acik === a; i++) await bekle(100);
  }
}

async function bitis(a) {
  const okunan = Object.values(a.hal).includes("tamam");
  a.baslik.textContent = okunan ? cv("Kampüsün hazır") : cv("Giriş yapınca dolacak");
  a.durum.textContent = okunan ? cv("İyi dersler") : cv("Bir kez İTÜ hesabınla, bir kez de Mail'e giriş yapman yeterli");
  a.kutu.classList.add("hazir");
  await bekle(okunan ? 750 : 1300);
  kaldir(a, okunan);
}

// v: panelin kayıtları. Bir sitenin hâli ilk belli olduğunda peteği değişir.
export function acilisIlerle(v) {
  const a = acik;
  if (!a) return;
  const yeni = { ...v.okumaAsama, Mail: v.mail ? "tamam" : v.oturumMail === false ? "giris" : v.mailHata ? "hata" : undefined };
  for (const [ad] of KAYNAKLAR) {
    if (!a.hal[ad] && !yeni[ad]) { goz(a, ad).querySelector(".aHal").textContent = cv("okunuyor"); continue; }
    if (a.hal[ad] || !yeni[ad]) continue;
    a.hal[ad] = yeni[ad];
    if (yeni[ad] === "tamam") { a.dolacak.push(ad); continue; }
    goz(a, ad).classList.add("bos");
    goz(a, ad).querySelector(".aHal").textContent = yeni[ad] === "giris" ? cv("giriş gerekli") : cv("okunamadı");
  }
}

// Okuma bitti: arı elindeki balı bırakıp eve döner, ekran ondan sonra açılır.
export function acilisBitir() {
  const a = acik;
  if (!a || a.bitiyor) return;
  a.bitiyor = true;
  setTimeout(() => kaldir(a, true), 7000); // sekme arkadayken kareler durur
}

// bitti: bu sayfada bir daha açılmaz. Hiçbir siteye giriş yoksa girişten sonraki asıl okumada yine görünür.
function kaldir(a, bitti) {
  if (acik !== a) return;
  acik = null; atlandi = bitti;
  for (const id of ["yan", "ana"]) document.getElementById(id).inert = false;
  const r = a.kutu.querySelector(".aCerceve").getBoundingClientRect();
  a.kutu.style.setProperty("--mx", `${r.x + r.width / 2}px`);
  a.kutu.style.setProperty("--my", `${r.y + r.height / 2}px`);
  a.kutu.classList.add("biter");
  setTimeout(() => a.kutu.remove(), SAKIN.matches ? 250 : 800);
}
