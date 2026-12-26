// Ninova ve Kepler sonuçlarını tek taramada birleştirir.
const keplerden = (sayfa) => sayfa.startsWith("obs:");

export function birlestir(ninova, kepler, eski) {
  const sonuc = { ogeler: [], okunan: [], hatali: [] };
  const okunduMu = (k) => k.giris === true && (k.dersler?.length ?? 0) > 0;

  for (const [kaynak, benim] of [[ninova, (s) => s.startsWith("https:")], [kepler, keplerden]]) {
    if (okunduMu(kaynak)) {
      for (const alan of ["ogeler", "okunan", "hatali"]) sonuc[alan].push(...kaynak[alan]);
    } else {
      // Okunamayan kaynağın eski kayıtları olduğu gibi kalır.
      sonuc.hatali.push(...(eski.sayfalar ?? []).filter(benim));
    }
  }

  const eskiDersler = eski.dersler ?? [];
  const ninovaDersleri = okunduMu(ninova) ? ninova.dersler : eskiDersler.filter((d) => !keplerden(d.url));
  const keplerDersleri = okunduMu(kepler) ? kepler.dersler : eski.keplerDersleri ?? [];

  // Aynı CRN'li Kepler dersi Ninova dersine bağlanır; eşi olmayan ayrı ders olarak kalır.
  const crnden = new Map(ninovaDersleri.map((d) => [d.sube?.match(/CRN:\s*(\d+)/)?.[1], d.url]));
  const hedef = new Map(keplerDersleri.map((d) => [d.url, crnden.get(d.crn) ?? d.url]));
  sonuc.ogeler = sonuc.ogeler.map((o) => (keplerden(o.sayfa) ? { ...o, ders: hedef.get(o.sayfa) ?? o.ders } : o));

  const notuOlan = new Set(sonuc.ogeler.map((o) => o.ders));
  sonuc.dersler = [...ninovaDersleri, ...keplerDersleri.filter((d) => notuOlan.has(d.url))];
  sonuc.keplerDersleri = keplerDersleri;
  return sonuc;
}
