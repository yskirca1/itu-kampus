// Mezuniyet kartlarındaki su: kart değer kadar dolu durur. Sekme ilk açıldığında bir kez yumuşakça yükselir, sonra kıpırdamaz.
import { h } from "./arac.js";

const SURE = 900;
let ilk = 0; // ilk kartın çizildiği an: ekran veri gelince yeniden çizilse de yükselme baştan başlamaz

export function kova(d, s) {
  ilk ||= performance.now();
  const gecen = performance.now() - ilk, sinif = gecen < SURE ? ".yukselen" : "", su = (ad, alt, ust) => h(`i.${ad}${sinif}`, { role: "presentation", stil: { "--alt": alt, "--ust": ust, "--gecen": `${-Math.round(gecen)}ms` } });
  return [s > d && su("suSonra", d, s), su("su", 0, d)];
}
