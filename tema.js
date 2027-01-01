// Sayfa çizilmeden önce çalışır ki açılışta renk değişip göz kırpmasın. Seçim yalnız bu tarayıcıda durur.
(() => {
  const kok = document.documentElement, RENK = /^#[0-9a-f]{6}$/i;
  const ESKI_ANA = ["#0d3f47", "#2b426b"]; // önceki varsayılanlar; kimse elle seçmediyse yenisine geçer
  const parlaklik = (r) => [1, 3, 5].map((i) => parseInt(r.slice(i, i + 2), 16) / 255).map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4))
    .reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0);
  // Rengin üstünde hangisi daha iyi okunuyorsa o: beyaz ya da siyaha yakın.
  const acikYazi = (r) => 1.05 / (parlaklik(r) + .05) >= (parlaklik(r) + .05) / .055;

  // Hiç renk seçmemiş olan Mavi görür. Şarap, panel.css'in kendi renkleridir; o seçilince data-renk konmaz.
  globalThis.temaOku = () => {
    let t = {};
    try { t = JSON.parse(localStorage.getItem("tema")) ?? {}; } catch { /* bozuk kayıt: varsayılan tema */ }
    return { cam: t.cam !== false, gorunum: t.gorunum ?? "", renk: t.renk || "mavi", ana: RENK.test(t.ana) && !(ESKI_ANA.includes(t.ana) || (t.ana === "#4a1018" && t.renk !== "ozel")) ? t.ana : "#1a3666", yan: RENK.test(t.yan) ? t.yan : "#e2431d" };
  };
  globalThis.temaUygula = () => {
    const { cam, gorunum, renk, ana, yan } = temaOku();
    if (cam) kok.dataset.cam = "acik"; else delete kok.dataset.cam;
    for (const [ad, deger] of [["tema", gorunum], ["renk", renk === "sarap" ? "" : renk]]) if (deger) kok.dataset[ad] = deger; else delete kok.dataset[ad];
    const ozel = renk === "ozel" ? {
      "--anaRenk": ana, "--yanRenk": yan, "--koyuYazi": acikYazi(ana) ? "#ffffff" : "#0b0f0f", "--vurguYazi": acikYazi(yan) ? "#ffffff" : "#0b0f0f",
      "--yon": acikYazi(ana) ? -1 : 1, "--isik": `oklch(from ${yan} ${acikYazi(ana) ? .76 : .48} c h)`,
    } : {};
    for (const ad of ["--anaRenk", "--yanRenk", "--koyuYazi", "--vurguYazi", "--yon", "--isik"]) if (ozel[ad] != null) kok.style.setProperty(ad, ozel[ad]); else kok.style.removeProperty(ad);
  };
  globalThis.temaKaydet = (degisen) => { localStorage.setItem("tema", JSON.stringify({ ...temaOku(), ...degisen })); temaUygula(); };
  temaUygula();
  addEventListener("storage", (e) => e.key === "tema" && temaUygula());
})();
