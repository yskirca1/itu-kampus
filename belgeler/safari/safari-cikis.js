// ITU'nun ortak cikis sayfasinda calisir: panele ve arka plana yalniz "cikis yapildi" der, sayfadan hicbir sey okumaz.
if (/logout/i.test(location.pathname)) Promise.resolve((globalThis.browser ?? chrome).runtime.sendMessage({ hedef: "arka", tip: "cikis", zaman: Date.now() })).catch(() => {});
