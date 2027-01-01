// Kapalı bir kutuda iki boyutlu su (FLIP yöntemi): parçacıklar suyu taşır, ızgara sıkışmazlığı sağlar. Ekran ve kaydırma burada yok.
// Birimler piksel ve saniye; y yukarı doğrudur.
const BOS = 0, SU = 1, DUVAR = 2;
const EN_HIZLI = 950, TUR = 15;

export class Sivi {
  constructor(en, boy, derinlik) {
    const hucre = Math.max(8, Math.sqrt(en * boy / 620)), sutun = Math.max(4, Math.round(en / hucre)), satir = Math.max(4, Math.round(boy / hucre));
    this.h = boy / satir; this.nx = sutun + 2; this.ny = satir + 2;
    this.en = sutun * this.h; this.boy = boy; this.r = .3 * this.h;
    const n = this.nx * this.ny, dizi = () => new Float32Array(n);
    this.u = dizi(); this.v = dizi(); this.eu = dizi(); this.ev = dizi(); this.du = dizi(); this.dv = dizi(); this.yog = dizi();
    this.tip = new Uint8Array(n); this.acik = dizi();
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) this.acik[i * this.ny + j] = i > 0 && i < this.nx - 1 && j > 0 && j < this.ny - 1 ? 1 : 0;
    this.derinlik = derinlik;
    this.diz();
    const g = 2.2 * this.r; // komşu arama ızgarası
    this.gx = Math.floor(this.en / g) + 1; this.gy = Math.floor(boy / g) + 1; this.ters = 1 / g;
    this.ilk = new Int32Array(this.gx * this.gy + 1); this.kim = new Int32Array(this.say);
  }
  // Durgun hâl: dipten derinliğe kadar petek dizilimi.
  diz() {
    const { r, en } = this, ara = 2.1 * r, dy = ara * Math.sqrt(3) / 2, l = []; // çalkalanınca da aynı yeri kaplasın diye biraz seyrek
    for (let j = 0, y = r; y <= this.derinlik - r * .4; y += dy, j++) for (let x = r + (j % 2) * ara / 2; x <= en - r * .9; x += ara) l.push(x, y);
    this.say = l.length / 2;
    this.x = new Float32Array(this.say); this.y = new Float32Array(this.say); this.vx = new Float32Array(this.say); this.vy = new Float32Array(this.say);
    for (let i = 0; i < this.say; i++) { this.x[i] = l[2 * i]; this.y[i] = l[2 * i + 1]; }
    this.sikilik = this.h * this.h / (ara * dy);
  }
  // itki(x 0–1) → [yatay, dikey] hız değişimi
  ilerlet(dt, itki, sonum = 1) {
    const { x, y, vx, vy, en, boy, r, say } = this;
    for (let i = 0; i < say; i++) {
      const [a, b] = itki(x[i] / en);
      vx[i] *= sonum; vy[i] *= sonum;
      vx[i] = Math.max(-EN_HIZLI, Math.min(EN_HIZLI, vx[i] + a)); vy[i] = Math.max(-EN_HIZLI, Math.min(EN_HIZLI, vy[i] + b));
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
    }
    this.ayir();
    for (let i = 0; i < say; i++) {
      if (x[i] < r) { x[i] = r; vx[i] = 0; } else if (x[i] > en - r) { x[i] = en - r; vx[i] = 0; }
      if (y[i] < r) { y[i] = r; vy[i] = 0; } else if (y[i] > boy - r) { y[i] = boy - r; vy[i] = 0; }
    }
    this.izgaraya(); this.basinc(); this.parcaciga();
  }
  ayir() {
    const { x, y, say, gx, gy, ters, ilk, kim, r, en, boy } = this, uzak = 4 * r * r;
    const goz = (i) => Math.max(0, Math.min(gx - 1, Math.floor(x[i] * ters))) * gy + Math.max(0, Math.min(gy - 1, Math.floor(y[i] * ters)));
    ilk.fill(0);
    for (let i = 0; i < say; i++) ilk[goz(i)]++;
    for (let i = 1; i < ilk.length; i++) ilk[i] += ilk[i - 1];
    for (let i = 0; i < say; i++) kim[--ilk[goz(i)]] = i;
    for (let t = 0; t < 2; t++) for (let i = 0; i < say; i++) {
      const cx = Math.floor(x[i] * ters), cy = Math.floor(y[i] * ters);
      for (let a = Math.max(0, cx - 1); a <= Math.min(gx - 1, cx + 1); a++) for (let b = Math.max(0, cy - 1); b <= Math.min(gy - 1, cy + 1); b++) {
        const g = a * gy + b;
        for (let k = ilk[g]; k < ilk[g + 1]; k++) {
          const o = kim[k]; if (o <= i) continue;
          const dx = x[o] - x[i], dy = y[o] - y[i], d2 = dx * dx + dy * dy;
          if (d2 >= uzak || d2 === 0) continue;
          const d = Math.sqrt(d2), s = .5 * (2 * r - d) / d;
          x[i] -= dx * s; y[i] -= dy * s; x[o] += dx * s; y[o] += dy * s;
        }
      }
      x[i] = Math.max(0, Math.min(en, x[i])); y[i] = Math.max(0, Math.min(boy, y[i]));
    }
  }
  // kx, ky: değerin hücre içindeki yeri (hız kenarda, yoğunluk ortada).
  agirlik(i, kx, ky) {
    const { nx, ny } = this, a = this.x[i] / this.h + 1 - kx, b = this.y[i] / this.h + 1 - ky;
    const ix = Math.max(0, Math.min(nx - 2, Math.floor(a))), iy = Math.max(0, Math.min(ny - 2, Math.floor(b))), tx = a - ix, ty = b - iy;
    this.w0 = (1 - tx) * (1 - ty); this.w1 = tx * (1 - ty); this.w2 = tx * ty; this.w3 = (1 - tx) * ty;
    return ix * ny + iy;
  }
  izgaraya() {
    const { u, v, du, dv, yog, tip, acik, ny, nx, say, vx, vy, h } = this;
    u.fill(0); v.fill(0); du.fill(0); dv.fill(0); yog.fill(0);
    for (let c = 0; c < tip.length; c++) tip[c] = acik[c] ? BOS : DUVAR;
    for (let i = 0; i < say; i++) {
      const c = Math.min(nx - 2, Math.floor(this.x[i] / h) + 1) * ny + Math.min(ny - 2, Math.floor(this.y[i] / h) + 1);
      tip[c] = SU;
      let k = this.agirlik(i, 0, .5);
      u[k] += vx[i] * this.w0; du[k] += this.w0; u[k + ny] += vx[i] * this.w1; du[k + ny] += this.w1; u[k + ny + 1] += vx[i] * this.w2; du[k + ny + 1] += this.w2; u[k + 1] += vx[i] * this.w3; du[k + 1] += this.w3;
      k = this.agirlik(i, .5, 0);
      v[k] += vy[i] * this.w0; dv[k] += this.w0; v[k + ny] += vy[i] * this.w1; dv[k + ny] += this.w1; v[k + ny + 1] += vy[i] * this.w2; dv[k + ny + 1] += this.w2; v[k + 1] += vy[i] * this.w3; dv[k + 1] += this.w3;
      k = this.agirlik(i, .5, .5);
      yog[k] += this.w0; yog[k + ny] += this.w1; yog[k + ny + 1] += this.w2; yog[k + 1] += this.w3;
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const c = i * ny + j;
      u[c] = du[c] > 0 && acik[c] && i > 0 && acik[c - ny] ? u[c] / du[c] : 0;
      v[c] = dv[c] > 0 && acik[c] && j > 0 && acik[c - 1] ? v[c] / dv[c] : 0;
    }
    this.eu.set(u); this.ev.set(v);
  }
  basinc() {
    const { u, v, acik, tip, yog, nx, ny, sikilik } = this, geri = 9 * this.h;
    for (let t = 0; t < TUR; t++) for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) {
      const c = i * ny + j;
      if (tip[c] !== SU) continue;
      const a = acik[c - ny], b = acik[c + ny], d = acik[c - 1], e = acik[c + 1], s = a + b + d + e;
      if (!s) continue;
      let p = u[c + ny] - u[c] + v[c + 1] - v[c];
      if (yog[c] > sikilik) p -= geri * (yog[c] - sikilik);
      p *= -1.9 / s;
      u[c] -= a * p; u[c + ny] += b * p; v[c] -= d * p; v[c + 1] += e * p;
    }
  }
  parcaciga() {
    const { u, v, eu, ev, du, dv, vx, vy, ny, say } = this, FLIP = .94;
    const al = (i, kx, ky, g, e, ag, hiz) => {
      const k = this.agirlik(i, kx, ky), a = ag[k] > 0 ? this.w0 : 0, b = ag[k + ny] > 0 ? this.w1 : 0, c = ag[k + ny + 1] > 0 ? this.w2 : 0, d = ag[k + 1] > 0 ? this.w3 : 0, t = a + b + c + d;
      if (!t) return hiz;
      const yeni = (a * g[k] + b * g[k + ny] + c * g[k + ny + 1] + d * g[k + 1]) / t, eski = (a * e[k] + b * e[k + ny] + c * e[k + ny + 1] + d * e[k + 1]) / t;
      return yeni + FLIP * (hiz - eski);
    };
    for (let i = 0; i < say; i++) { vx[i] = al(i, 0, .5, u, eu, du, vx[i]); vy[i] = al(i, .5, 0, v, ev, dv, vy[i]); }
  }
  hareket() { let t = 0; for (let i = 0; i < this.say; i++) t += Math.abs(this.vx[i]) + Math.abs(this.vy[i]); return this.say ? t / this.say : 0; }
}
