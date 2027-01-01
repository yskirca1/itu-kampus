// Kepler'in ders kayıt sayfasında çalışır: Program taslağındaki "CRN'leri doldur"a basılınca CRN'leri kutulara yazar.
// Kaydı GÖNDERMEZ; kontrol edip Kepler'in düğmesine kullanıcı basar.
(async () => {
  const SURE = 10 * 60 * 1000; // giriş yapmaya yetecek kadar
  const { crnIsi } = await chrome.storage.local.get("crnIsi");
  if (!crnIsi) return;
  const bitir = () => { clearInterval(saat); return chrome.storage.local.remove("crnIsi"); };
  const bildir = (yazi) => {
    const kutu = document.createElement("div");
    kutu.setAttribute("role", "status");
    kutu.textContent = yazi;
    kutu.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(520px,calc(100vw - 32px));padding:14px 20px;border-radius:12px;background:#1456c8;color:#fff;font:600 15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgb(0 0 0 / .3);cursor:pointer";
    kutu.addEventListener("click", () => kutu.remove());
    document.body.append(kutu);
  };
  const saat = setInterval(() => {
    if (Date.now() - crnIsi.zaman > SURE) return bitir();
    if (!/DersKayit/i.test(location.pathname) || /Taslak/i.test(location.pathname)) return;
    const gorunen = [...document.querySelectorAll('input[type="number"]')].filter((k) => k.getClientRects().length > 0 && !k.disabled && !k.readOnly);
    if (!gorunen.length) return; // sayfa henüz yüklenmedi
    bitir();
    // Elle yazılmış CRN'lerin üstüne yazılmaz, aynı CRN ikinci kez eklenmez.
    const yazili = new Set(gorunen.map((k) => k.value.trim())), bos = gorunen.filter((k) => !/^\d{5}$/.test(k.value.trim()));
    const yeni = crnIsi.crnler.filter((c) => !yazili.has(c)), kalan = yeni.slice(bos.length), yazilan = yeni.length - kalan.length;
    const deger = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    yeni.slice(0, bos.length).forEach((crn, i) => { deger.call(bos[i], crn); bos[i].dispatchEvent(new Event("input", { bubbles: true })); });
    bildir(`${yazilan ? `${yazilan} CRN yazıldı. Kontrol et, kaydı sen gönder.` : "CRN'ler zaten yazılı."}${kalan.length ? ` Kutu yetmedi, kalanlar: ${kalan.join(", ")}` : ""}`);
  }, 300);
})();
