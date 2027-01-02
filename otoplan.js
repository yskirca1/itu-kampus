// Otomatik program: seçilen derslere birer şube bulur; önce dolu kontenjandan kaçar, sonra okula gidilen gün sayısını en aza indirir.
// Online dersin günü okul günü sayılmaz. Burada yalnız hesap var, ekranı otoekran.js çizer.
// dersler: [{ ad, subeler }], her dersten tam bir şube seçilir.
import { cakisanlar, kok } from "./onsart.js";

export const onlineMi = (s) => /Sanal|Online|Uzaktan/i.test(s.yontem);
// Kontenjanı 0 olup öğrenci yazılmış şube de doludur; ikisi de 0 ise kontenjan henüz girilmemiştir.
export const doluMu = (s) => s.yazilan >= s.kontenjan && (s.kontenjan > 0 || s.yazilan > 0);
// Bitirme (4901, 4902): Kepler'de haftalık günü ve saati hiç olmaz.
export const bitirmeMi = (s) => / 490[12]/.test(s.kod);
const gunler = (s) => s.dilimler.reduce((m, z) => m | (1 << z.gun), 0);
const say = (m) => { let n = 0; for (; m; m &= m - 1) n++; return n; };
export const gunListesi = (m) => [0, 1, 2, 3, 4, 5, 6].filter((g) => m & (1 << g));
const EN_COK = 60000; // bir aramada bakılan en çok durum: çok şubeli seçimlerde ekran donmasın

// Aynı saatlerdeki şubelerden biri yeter; az uyarılı ve boş yeri çok olan kalır.
function secenekler(ders, ceza) {
  const l = new Map();
  for (const s of ders.subeler) {
    const online = onlineMi(s), o = { s, online, okul: online ? 0 : gunler(s), ev: online ? gunler(s) : 0, dolu: doluMu(s), ceza: ceza(s) };
    const k = `${online}|${o.dolu}|${s.dilimler.map((z) => `${z.gun}.${z.bas}.${z.bit}`).sort().join()}`, e = l.get(k);
    if (!e || o.ceza < e.ceza || (o.ceza === e.ceza && s.kontenjan - s.yazilan > e.s.kontenjan - e.s.yazilan)) l.set(k, o);
  }
  return [...l.values()];
}

// ayar: { bos: gün maskesi (okula gidilmeyecek günler), onlineDa: boş günlere online ders de konmasın, ceza: şubenin sakıncası (küçük iyi) }
export function planci(dersler, { ceza = () => 0 } = {}) {
  const hepsi = dersler.map((d) => secenekler(d, ceza));
  const onbellek = new Map();
  const uyar = (a, b) => {
    let m = onbellek.get(a); if (!m) onbellek.set(a, m = new Map());
    let v = m.get(b); if (v === undefined) m.set(b, v = kok(a.s.kod) !== kok(b.s.kod) && !cakisanlar(a.s, b.s).length); // iki seçmeliye aynı ders verilmez
    return v;
  };
  const suz = (okulIzin, evIzin, dolular) => hepsi.map((l) => { // Dolu şube ancak dersin boş şubesi hiç yoksa ya da boşlarla program çıkmıyorsa kullanılır.
    const yer = !dolular && l.some((o) => !o.dolu);
    return l.filter((o) => !(o.okul & ~okulIzin) && !(o.ev & ~evIzin) && !(yer && o.dolu)); });

  // Derinlemesine arama: her adımda en az seçeneği kalan ders yerleştirilir. Puan verilirse en iyisi, verilmezse ilk bulunan döner.
  function ara(listeler, puan) {
    let adim = 0, enIyi = null, enPuan = Infinity, yarim = false;
    const secim = Array(listeler.length).fill(null);
    (function git(kalan) {
      if (yarim || (!puan && enIyi)) return;
      if (++adim > EN_COK) { yarim = true; return; }
      let i = -1, n = Infinity;
      kalan.forEach((l, j) => { if (!secim[j] && l.length < n) { n = l.length; i = j; } });
      if (i < 0) { const p = puan ? puan(secim) : 0; if (p < enPuan) { enPuan = p; enIyi = secim.slice(); } return; }
      for (const o of kalan[i]) {
        secim[i] = o;
        const yeni = kalan.map((l, j) => (secim[j] ? l : l.filter((x) => uyar(o, x))));
        if (yeni.every((l, j) => secim[j] || l.length)) git(yeni);
        secim[i] = null;
        if (yarim || (!puan && enIyi)) return;
      }
    })(listeler);
    return { secim: enIyi, puan: enPuan, yarim };
  }
  const HEP = 127, izinler = (bos, onlineDa) => [HEP & ~bos, onlineDa ? HEP & ~bos : HEP];
  // Sığıyor mu? Arama yarım kaldıysa "sığmaz" denmez.
  function sigar(bos, onlineDa) {
    const [o, e] = izinler(bos, onlineDa), l = suz(o, e, true);
    if (l.some((x) => !x.length)) return false;
    const r = ara(l); return !!r.secim || r.yarim;
  }

  // Neden sığmıyor: önce tek başına engel olan ders, sonra birbirini dışlayan iki ders aranır.
  function neden(bos, onlineDa) {
    const [o, e] = izinler(bos, onlineDa), l = suz(o, e, true), tek = l.findIndex((x) => !x.length);
    if (tek >= 0) return { tur: "ders", ders: dersler[tek], gunler: [...new Set(hepsi[tek].map((x) => x.okul | x.ev))] };
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (!l[i].some((a) => l[j].some((b) => uyar(a, b)))) return { tur: l[i].every((a) => l[j].every((b) => kok(a.s.kod) === kok(b.s.kod))) ? "ayni" : "ikili", dersler: [dersler[i], dersler[j]] };
    return { tur: "hepsi" };
  }

  // Aynı gün sayısında: online ders okul gününe denk gelmesin, sonra ders aralarındaki boşluk ve sakıncalı şube az olsun.
  const puanla = (secim) => {
    const okul = secim.reduce((m, o) => m | o.okul, 0), ev = secim.reduce((m, o) => m | o.ev, 0);
    let bosluk = 0;
    for (const g of gunListesi(okul)) {
      const z = secim.flatMap((o) => o.s.dilimler.filter((x) => x.gun === g)).sort((a, b) => a.bas - b.bas);
      for (let i = 1; i < z.length; i++) bosluk += Math.max(0, z[i].bas - z[i - 1].bit);
    }
    return say(okul & ev) * 600 + secim.filter((o) => o.dolu).length * 5000 + secim.reduce((t, o) => t + o.ceza * 400, 0) + bosluk;
  };
  function hazirla(bos = 0, onlineDa = false, doluDa = false, enCok = 3) {
    const [okulIzin, evIzin] = izinler(bos, onlineDa);
    for (const dolular of doluDa ? [true] : [false, true]) {
      // Gün kümeleri küçükten büyüğe denenir: ilk sığan boy, en az okul günüdür.
      const kumeler = []; for (let m = okulIzin; ; m = (m - 1) & okulIzin) { kumeler.push(m); if (!m) break; }
      kumeler.sort((a, b) => say(a) - say(b) || a - b);
      const bulunan = []; let boy = -1, yarim = false;
      for (const m of kumeler) {
        if (boy >= 0 && say(m) > boy) break;
        const l = suz(m, evIzin, dolular);
        if (l.some((x) => !x.length)) continue;
        const r = ara(l, puanla);
        yarim ||= r.yarim;
        if (!r.secim) continue;
        boy = say(m);
        bulunan.push({ puan: r.puan, subeler: r.secim.map((o) => o.s), okul: r.secim.reduce((t, o) => t | o.okul, 0), online: r.secim.reduce((t, o) => t | o.ev, 0), dolu: r.secim.filter((o) => o.dolu).length });
      }
      if (bulunan.length) return { planlar: bulunan.sort((a, b) => a.dolu - b.dolu || a.puan - b.puan).slice(0, enCok), yarim };
    }
    return { planlar: [], yarim: false };
  }
  // Her gün için: o gün de boş bırakılırsa dersler sığıyor mu?
  const gunDurumu = (bos, onlineDa) => [0, 1, 2, 3, 4, 5, 6].map((g) => { const m = bos | (1 << g); return bos & (1 << g) || sigar(m, onlineDa) ? { olur: true } : { olur: false, neden: neden(m, onlineDa) }; });
  return { hazirla, sigar, neden, gunDurumu };
}
