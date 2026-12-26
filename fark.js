// Yeni taramayı eskisiyle karşılaştırır. İlk kez okunan bir sayfa bildirim üretmez.
export function karsilastir(eski = { ogeler: {}, sayfalar: [] }, tarama) {
  const bilinen = new Set(eski.sayfalar);
  const hatali = new Set(tarama.hatali);
  const ogeler = {}, degisen = [];

  // Okunamayan sayfaların eski kayıtları korunur, yoksa sonraki turda hepsi "yeni" görünür.
  for (const [id, oge] of Object.entries(eski.ogeler)) {
    if (hatali.has(oge.sayfa)) ogeler[id] = oge;
  }
  for (const oge of tarama.ogeler) {
    const onceki = eski.ogeler[oge.id];
    ogeler[oge.id] = oge;
    if (!bilinen.has(oge.sayfa)) continue;
    if (!onceki) degisen.push({ ...oge, durum: "yeni" });
    else if (onceki.imza !== oge.imza) degisen.push({ ...oge, durum: "güncellendi" });
  }
  const sayfalar = [...new Set([...tarama.okunan, ...tarama.hatali.filter((s) => bilinen.has(s))])];
  return { ogeler, sayfalar, degisen };
}
