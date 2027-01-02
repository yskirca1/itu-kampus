// Kepler'in ders kayıt sayfasında çalışır: Program taslağındaki CRN'leri kutulara yazar. İki yolu var:
// panelde "CRN'leri doldur"a basılınca kendiliğinden, ya da bu sayfanın üstündeki etikete basılınca.
// Kaydı GÖNDERMEZ; kontrol edip Kepler'in düğmesine kullanıcı basar.
(() => {
  const SURE = 10 * 60 * 1000; // panelden gelen iş giriş yapmaya yetecek kadar bekler
  const depo = chrome.storage.local, crnMi = (c) => /^\d{5}$/.test(c);
  const kayitSayfasi = () => /DersKayit/i.test(location.pathname) && !/Taslak/i.test(location.pathname);
  const kutular = () => [...document.querySelectorAll('input[type="number"]')].filter((k) => k.getClientRects().length > 0 && !k.disabled && !k.readOnly);

  let en = false; // panelin dili
  const dilBak = async () => (en = (await depo.get("dil")).dil === "en");
  let bildirim;
  function bildir(yazi) {
    bildirim?.remove();
    bildirim = document.createElement("div");
    bildirim.setAttribute("role", "status");
    bildirim.textContent = yazi;
    bildirim.style.cssText = "position:fixed;z-index:2147483647;left:50%;bottom:24px;transform:translateX(-50%);max-width:min(520px,calc(100vw - 32px));padding:14px 20px;border-radius:12px;background:#1456c8;color:#fff;font:600 15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgb(0 0 0 / .3);cursor:pointer";
    bildirim.addEventListener("click", (e) => e.currentTarget.remove());
    document.body.append(bildirim);
  }
  function doldur(crnler) {
    const gorunen = kutular();
    // Elle yazılmış CRN'lerin üstüne yazılmaz, aynı CRN ikinci kez eklenmez.
    const yazili = new Set(gorunen.map((k) => k.value.trim())), bos = gorunen.filter((k) => !crnMi(k.value.trim()));
    const yeni = crnler.filter((c) => !yazili.has(c)), kalan = yeni.slice(bos.length), yazilan = yeni.length - kalan.length;
    const deger = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    yeni.slice(0, bos.length).forEach((crn, i) => { deger.call(bos[i], crn); bos[i].dispatchEvent(new Event("input", { bubbles: true })); });
    bildir(`${yazilan ? (en ? `${yazilan} CRN${yazilan > 1 ? "s" : ""} filled in. Check them and submit yourself.` : `${yazilan} CRN yazıldı. Kontrol et, kaydı sen gönder.`) : yeni.length ? (en ? "No empty boxes." : "Boş kutu yok.") : en ? "The CRNs are already filled in." : "CRN'ler zaten yazılı."}${kalan.length ? ` ${en ? "Didn't fit" : "Sığmayanlar"}: ${kalan.join(", ")}` : ""}`);
  }

  // Dolu her plan için bir düğme; sayfanın stilleri karışmasın diye ayrı gölge ağaçta durur.
  let etiket = null;
  async function etiketCiz() {
    const planlar = Object.entries((await depo.get("taslak")).taslak?.planlar ?? {}).map(([ad, l]) => [ad, [...new Set((l ?? []).map((s) => String(s.crn)).filter(crnMi))]]).filter(([, l]) => l.length);
    etiket?.remove(); etiket = null;
    if (!planlar.length) return;
    etiket = document.createElement("div");
    etiket.id = "ituKampusEtiket";
    etiket.style.cssText = "position:fixed;z-index:2147483646;top:0;right:28px";
    const ic = etiket.attachShadow({ mode: "open" }), stil = document.createElement("style"), kutu = document.createElement("div");
    stil.textContent = `div{display:flex;align-items:center;gap:6px;padding:7px 8px 8px 14px;border-radius:0 0 12px 12px;background:#1456c8;color:#fff;font:600 13px/1.3 system-ui,sans-serif;box-shadow:0 4px 16px rgb(0 0 0 / .28)}
button{min-height:30px;padding:0 12px;border:0;border-radius:8px;background:#fff;color:#1456c8;font:inherit;font-weight:700;cursor:pointer}button:hover{background:#dfe9ff}button:focus-visible{outline:3px solid #ffd34d;outline-offset:1px}button small{font:inherit;font-weight:500;opacity:.75}`;
    kutu.append(en ? "Fill in CRNs:" : "CRN'leri doldur:");
    for (const [ad, crnler] of planlar) {
      const d = document.createElement("button"), sayi = document.createElement("small");
      sayi.textContent = en ? ` ${crnler.length} course${crnler.length > 1 ? "s" : ""}` : ` ${crnler.length} ders`;
      d.type = "button"; d.append(`Plan ${ad}`, sayi);
      d.title = en ? `Plan ${ad} in İTÜ Kampüs: ${crnler.join(", ")}. Doesn't submit the registration.` : `İTÜ Kampüs'teki Plan ${ad}: ${crnler.join(", ")}. Kaydı göndermez.`;
      d.addEventListener("click", () => doldur(crnler));
      kutu.append(d);
    }
    ic.append(stil, kutu);
    document.body.append(etiket);
  }

  let gorunuyor = false, mesgul = false;
  async function bak() {
    if (mesgul) return;
    mesgul = true;
    try {
      const hazir = kayitSayfasi() && kutular().length > 0; // kutular sonradan yüklenir, sayfa yenilenmeden değişebilir
      if (hazir !== gorunuyor) {
        gorunuyor = hazir;
        if (hazir) { await dilBak(); await etiketCiz(); } else { etiket?.remove(); etiket = null; }
      }
      if (!hazir) return;
      const { crnIsi } = await depo.get("crnIsi");
      if (!crnIsi) return;
      await depo.remove("crnIsi");
      if (Date.now() - crnIsi.zaman < SURE) doldur(crnIsi.crnler);
    } catch { clearInterval(saat); } finally { mesgul = false; } // eklenti güncellendiyse eski betik susar
  }
  const saat = setInterval(bak, 400);
  chrome.storage.onChanged.addListener((d, alan) => { if (alan === "local" && d.taslak && gorunuyor) etiketCiz(); });
})();
