// Mezuniyet kartlarındaki su. Kart bir kova gibidir: kova inerken su bir yandan başlayıp yukarı tırmanır ve tavana yayılır,
// hareket durunca akarak dibe iner, çalkalanır, durulur. Suyun hesabı sivi.js'te; burada kaydırma ve çizim var.
import { h } from "./arac.js";
import { Sivi } from "./sivi.js";

const az = matchMedia("(prefers-reduced-motion: reduce)");
const DT = 1 / 120, YERCEKIMI = 1500, KALDIRMA = 2100, PAY = 12; // PAY: tam dolu kovada bile suyun oynayacağı boşluk
const INCE = 1.5; // su alanı kaç piksellik karelerle hesaplanır
const kovalar = new Set();

// Su yüksekliği değerle orantılıdır: yarı değer kartın tam ortası. Yalnız doluya yakınken üstte PAY kadar boşluk bırakılır.
const seviye = (k, d) => (d <= .85 ? d * k.boy : k.boy * .85 + (d - .85) / .15 * (k.boy * .15 - PAY));

// Parçacıkların bulanık toplamını keskin bir su kenarına çevirir.
function suzgec() {
  if (document.getElementById("suSuzgec")) return;
  const ns = "http://www.w3.org/2000/svg", yap = (ad, o) => { const e = document.createElementNS(ns, ad); for (const [a, b] of Object.entries(o)) e.setAttribute(a, b); return e; };
  const svg = yap("svg", { width: 0, height: 0, "aria-hidden": "true", style: "position:absolute" }), f = yap("filter", { id: "suSuzgec", x: 0, y: 0, width: 1, height: 1 }), c = yap("feComponentTransfer", {});
  c.append(yap("feFuncA", { type: "linear", slope: 12, intercept: -3.1 })); f.append(c); svg.append(f); document.body.append(svg);
}

export function kova(d, s) {
  suzgec();
  const el = h("canvas.su", { role: "presentation" }), sonra = s > d && h("i.suSonra", { role: "presentation" });
  const k = { el, sonra, d, en: 0, boy: 0, sivi: null, dinginlik: 1, yan: 1, egri: 0, sonHareket: 0 };
  new ResizeObserver(() => {
    if (k.en === el.clientWidth && k.boy === el.clientHeight) return;
    k.en = el.clientWidth; k.boy = el.clientHeight;
    if (!k.en || !k.boy) return;
    if (sonra) { const alt = Math.round(seviye(k, d)); sonra.style.bottom = `${alt}px`; sonra.style.height = `${Math.round(seviye(k, s)) - alt}px`; }
    const oran = devicePixelRatio || 1;
    el.width = Math.round(k.en * oran); el.height = Math.round(k.boy * oran);
    k.sivi = null; k.dinginlik = 1;
    kovalar.add(k);
    ciz(k);
  }).observe(el);
  return [sonra, el];
}

function hazirla(k) {
  const v = k.sivi = new Sivi(k.en, k.boy, seviye(k, k.d));
  const aw = k.aw = Math.ceil(k.en / INCE), ah = k.ah = Math.ceil(k.boy / INCE), R = k.R = v.h * 1.15;
  k.alan = new Float32Array(aw * ah); k.tuval = new OffscreenCanvas(aw, ah); k.resim = new ImageData(aw, ah);
  // Kenarda komşu az olduğundan toplam düşer; duvar dibinde su eksik görünmesin diye payı geri verilir.
  const kapsam = (n, uzun) => Float32Array.from({ length: n }, (_, i) => { const p = (i + .5) * INCE, f = (t) => .5 + .5 * Math.min(1, t / R) * (1.5 - .5 * Math.min(1, t / R) ** 2); return 1 / (f(p) * f(Math.max(0, uzun - p))); });
  k.kx = kapsam(aw, k.en); k.ky = kapsam(ah, k.boy);
  k.olcek = (v.h * v.h / v.sikilik) / (Math.PI * R * R / 3); // içeride toplam 1 olsun
}

function ciz(k) {
  const c = k.el.getContext("2d"), W = k.el.width, H = k.el.height, duzey = Math.round(seviye(k, k.d));
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, W, H);
  if (k.sonra) k.sonra.style.opacity = k.dinginlik;
  if (k.d <= 0) return;
  c.fillStyle = getComputedStyle(k.el).color;
  if (k.dinginlik >= 1 || !k.sivi) return c.fillRect(0, H * (1 - duzey / k.boy), W, H);
  const { aw, ah, R, alan, kx, ky, resim, sivi } = k, esle = k.en / sivi.en, R2 = R * R;
  alan.fill(0);
  for (let i = 0; i < sivi.say; i++) {
    const px = sivi.x[i] * esle, py = k.boy - sivi.y[i];
    const x0 = Math.max(0, Math.ceil((px - R) / INCE - .5)), x1 = Math.min(aw - 1, Math.floor((px + R) / INCE - .5)), y0 = Math.max(0, Math.ceil((py - R) / INCE - .5)), y1 = Math.min(ah - 1, Math.floor((py + R) / INCE - .5));
    for (let b = y0; b <= y1; b++) { const dy = (b + .5) * INCE - py, kalan = R2 - dy * dy; for (let a = x0; a <= x1; a++) { const dx = (a + .5) * INCE - px, q = kalan - dx * dx; if (q > 0) alan[b * aw + a] += q * q; } }
  }
  const kat = k.olcek / (R2 * R2), m = k.dinginlik * k.dinginlik * (3 - 2 * k.dinginlik), veri = resim.data;
  for (let b = 0; b < ah; b++) {
    // Durulurken yüzey, düz su seviyesine kayarak oturur.
    const duz = Math.max(0, Math.min(1, .3 + (duzey - (k.boy - (b + .5) * INCE)) / (R * 1.6)));
    for (let a = 0; a < aw; a++) { const t = Math.min(1, alan[b * aw + a] * kat * kx[a] * ky[b]); veri[(b * aw + a) * 4 + 3] = 255 * (t + (duz - t) * m); }
  }
  k.tuval.getContext("2d").putImageData(resim, 0, 0);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  c.drawImage(k.tuval, 0, 0, aw * INCE * W / k.en, ah * INCE * H / k.boy);
  c.globalCompositeOperation = "source-in";
  c.fillRect(0, 0, W, H);
}

// Her hareketin başında kova hafifçe bir yana yatmış gibi olur: o taraf önce yükselir, sonra öbür tarafa akar.
const yatir = (k) => { k.yan = Math.random() < .5 ? -1 : 1; k.egri = .75 + Math.random() * .35; };

let kok = null, oncekiYer = 0, hiz = 0, tutulu = false, kare = 0, sonKare = 0, artan = 0, sonKaydirma = 0;
function adim(an) {
  const gecen = Math.min(.034, (an - sonKare) / 1000 || DT * 2);
  sonKare = an; artan += gecen;
  const n = Math.floor(artan / DT), kayiyor = an - sonKaydirma < 120;
  artan -= n * DT;
  let suren = kayiyor;
  if (n) {
    // Kartın ekrandaki hızı: sayfa yukarı kayarsa kart aşağı iner (+).
    const yer = kok.scrollTop, yeni = hiz + ((oncekiYer - yer) / (n * DT) - hiz) * .5, degisim = yeni - hiz, onceki = tutulu;
    oncekiYer = yer; hiz = Math.abs(yeni) < 2 ? 0 : yeni; tutulu = hiz > 70;
    // İnen kovada su yukarıda kalır. Çıkan kova yavaşlayınca su yoluna devam edip yükselir.
    const itme = Math.max(-160, Math.min(160, (tutulu ? Math.max(0, degisim) : degisim > 0 ? degisim * 1.6 : degisim * .3) / n)), cekim = (tutulu ? KALDIRMA : -YERCEKIMI) * DT;
    for (const k of kovalar) {
      if (!k.el.isConnected) { kovalar.delete(k); continue; }
      if (k.d <= 0) continue;
      if (!k.sivi) { hazirla(k); yatir(k); } else if (onceki !== tutulu || (k.dinginlik >= 1 && kayiyor)) yatir(k);
      for (let a = 0; a < n; a++) {
        const guc = cekim + itme, e = k.yan * k.egri;
        k.sivi.ilerlet(DT, (x) => [guc * e * -.3, guc * (1 + e * (2 * x - 1))], an - k.sonHareket > 500 ? .982 : 1); // durunca çabuk dinsin
        k.egri *= .982;
      }
      if (kayiyor) k.sonHareket = an;
      const dingin = !kayiyor && (k.sivi.hareket() < 30 || an - k.sonHareket > 1900);
      k.dinginlik = Math.max(0, Math.min(1, k.dinginlik + (dingin ? gecen / .5 : -gecen / .07)));
      if (k.dinginlik >= 1 && !kayiyor) k.sivi = null; else suren = true;
      ciz(k);
    }
  } else suren = true;
  if (suren) kare = requestAnimationFrame(adim); else { kare = 0; hiz = 0; tutulu = false; }
}

addEventListener("scroll", (e) => {
  const hedef = e.target === document ? document.scrollingElement : e.target;
  if (az.matches || !kovalar.size || ![...kovalar].some((k) => hedef.contains(k.el))) return;
  sonKaydirma = performance.now();
  if (kok !== hedef) { kok = hedef; oncekiYer = hedef.scrollTop; }
  if (!kare) { sonKare = 0; artan = 0; kare = requestAnimationFrame(adim); }
}, { capture: true, passive: true });

// Tema ya da renk değişince su yeni renkle çizilir.
const yeniden = () => kovalar.forEach(ciz);
new MutationObserver(yeniden).observe(document.documentElement, { attributes: true });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", yeniden);
