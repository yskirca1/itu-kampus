// Kepler sekmesinde calisir. Panel isteyince, acik oturumun anahtarini verir; kendisi saklamaz.
const uzanti = (globalThis.browser ?? chrome).runtime;
uzanti.onMessage.addListener((ileti, _gonderen, yanitla) => {
  if (ileti?.tip !== "anahtar") return;
  (async () => {
    // Suresi dolan oturum ilk istekte yenilenir, anahtar ikincide gelir.
    for (let i = 0; i < 2; i++) {
      const y = await fetch("/ogrenci/auth/jwt", { credentials: "include", cache: "no-store" });
      const metin = (await y.text()).trim().replace(/^"|"$/g, "");
      if (y.ok && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(metin)) return metin;
    }
    return null;
  })().catch(() => null).then((anahtar) => yanitla({ anahtar }));
  return true;
});
// Panel aciksa Kepler'in acildigini hemen ogrenir; bilgi gonderilmez, yalniz haber verilir.
if (/^\/ogrenci/i.test(location.pathname)) addEventListener("load", () => { Promise.resolve(uzanti.sendMessage({ hedef: "panel", tip: "keplerAcildi" })).catch(() => {}); });
