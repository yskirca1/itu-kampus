// "Çıkış yap": İTÜ sitelerinin oturum çerezleri silinir; tarayıcıdaki İTÜ sekmeleri de çıkmış olur.
// Panelin sakladığı kopya veriler ve ayarlar yerinde kalır.
const SITELER = ["girisv3", "ninova", "obs", "portal", "webmail", "yardim"].map((ad) => `${ad}.itu.edu.tr`);

// İlki o sitenin bütün yollarındaki, ikincisi ona da gönderilen üst alan (.itu.edu.tr) çerezlerini bulur.
const cerezler = async (site) => [...new Map([...await chrome.cookies.getAll({ domain: site }), ...await chrome.cookies.getAll({ url: `https://${site}/` })]
  .map((c) => [`${c.domain}|${c.path}|${c.name}`, c])).values()];

export async function tumundenCik() {
  for (const site of SITELER) {
    for (const c of await cerezler(site)) await chrome.cookies.remove({ url: `https://${c.domain.replace(/^\./, "")}${c.path}`, name: c.name, storeId: c.storeId }).catch(() => null);
  }
  await chrome.storage.session.remove("keplerAnahtar");
  return (await Promise.all(SITELER.map(cerezler))).flat().length; // silinemeyen kaldıysa kullanıcıya söylenir
}
