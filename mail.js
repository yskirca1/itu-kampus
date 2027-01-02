import { cv } from "./dil.js";
// İTÜ Webmail (Roundcube). Arka plan yalnız listeyi okur; mail içeriği ancak kullanıcı açınca istenir
// (webmail açılan maili okundu sayar). Okundu, yıldız ve taşıma yalnız kullanıcı isteyince yapılır; kalıcı silme yoktur, silinen mail çöp kutusuna taşınır.
export const WEBMAIL = "https://webmail.itu.edu.tr";
export const GELEN_KUTUSU = `${WEBMAIL}/?_task=mail&_mbox=INBOX`;
export const mailAdresi = (uid) => `${GELEN_KUTUSU}&_uid=${uid}&_action=show`;

export const coz = (s = "") => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

// metin[bas] "{" ise eşleşen "}" sonrasının konumunu verir.
export function nesneSonu(metin, bas) {
  let derinlik = 0, dizgide = false;
  for (let i = bas; i < metin.length; i++) {
    const c = metin[i];
    if (dizgide) {
      if (c === "\\") i++;
      else if (c === '"') dizgide = false;
    } else if (c === '"') dizgide = true;
    else if (c === "{") derinlik++;
    else if (c === "}" && --derinlik === 0) return i + 1;
  }
  throw new Error(cv("Liste biçimi tanınmadı"));
}

export function listeyiAyikla(betik) {
  const mailler = [];
  for (const eslesme of betik.matchAll(/this\.add_message_row\((\d+),/g)) {
    const b1 = eslesme.index + eslesme[0].length;
    const s1 = nesneSonu(betik, b1);
    const s2 = nesneSonu(betik, s1 + 1);
    const alan = JSON.parse(betik.slice(b1, s1));
    const durum = JSON.parse(betik.slice(s1 + 1, s2));
    const kimden = alan.fromto ?? "";
    mailler.push({
      uid: Number(eslesme[1]),
      konu: coz(alan.subject),
      gonderen: coz(kimden.replace(/<[^>]*>/g, "")).trim(),
      adres: coz(kimden.match(/title="([^"]*)"/)?.[1] ?? ""),
      tarih: coz(alan.date),
      okundu: !!durum.seen, yildizli: !!durum.flagged,
    });
  }
  return mailler;
}

export async function mailTara() {
  try {
    const sayfa = await fetch(GELEN_KUTUSU, { credentials: "include" });
    const html = await sayfa.text();
    if (!sayfa.ok) throw new Error(`${sayfa.status}`);
    const anahtar = html.match(/"request_token":"([^"]+)"/)?.[1];
    if (!anahtar || /name="_pass"/.test(html)) return { giris: false };

    const yanit = await fetch(`${WEBMAIL}/?_task=mail&_action=list&_mbox=INBOX&_remote=1`, {
      credentials: "include",
      headers: { "X-Requested-With": "XMLHttpRequest", "X-Roundcube-Request": anahtar },
    });
    if (!yanit.ok) throw new Error(`${yanit.status}`);
    const { exec = "" } = await yanit.json();
    if (exec.includes("session_expired")) return { giris: false };
    const okunmamis = exec.match(/set_unread_count\("INBOX",\s*(\d+)/)?.[1];
    return { giris: true, mailler: listeyiAyikla(exec), okunmamis: okunmamis && Number(okunmamis) };
  } catch (hata) {
    return { hata: cv`Mail: ${hata.message}` };
  }
}

export class OturumKapali extends Error {}

let jeton = null;

// Klasörleri ve istek jetonunu alır.
export async function kutulariAl() {
  const html = await (await fetch(GELEN_KUTUSU, { credentials: "include" })).text();
  jeton = html.match(/"request_token":"([^"]+)"/)?.[1] ?? null;
  if (!jeton || /name="_pass"/.test(html)) {
    jeton = null;
    throw new OturumKapali();
  }
  const bas = html.indexOf('"mailboxes":');
  if (bas < 0) return [];
  const ilk = bas + '"mailboxes":'.length;
  try {
    return Object.values(JSON.parse(html.slice(ilk, nesneSonu(html, ilk))))
      .map((k) => ({ id: k.id, ad: k.name, sinif: k.class ?? "" }));
  } catch {
    return [];
  }
}

export async function listele({ kutu = "INBOX", sayfa = 1, ara = "" } = {}) {
  if (!jeton) await kutulariAl();
  const p = new URLSearchParams({ _task: "mail", _mbox: kutu, _page: sayfa, _remote: 1, _action: ara ? "search" : "list" });
  if (ara) {
    p.set("_q", ara);
    p.set("_headers", "subject,from,to");
    p.set("_scope", "base");
  }
  const yanit = await fetch(`${WEBMAIL}/?${p}`, {
    credentials: "include",
    headers: { "X-Requested-With": "XMLHttpRequest", "X-Roundcube-Request": jeton },
  });
  const { exec = "", env = {} } = await yanit.json().catch(() => ({}));
  if (!yanit.ok || exec.includes("session_expired")) {
    jeton = null;
    if (yanit.ok || yanit.status === 401 || yanit.status === 403) throw new OturumKapali();
    throw new Error(cv`Webmail ${yanit.status} döndü.`);
  }
  return { mailler: listeyiAyikla(exec), toplam: env.messagecount ?? 0, sayfaSayisi: env.pagecount ?? 1 };
}

// Webmail'in kendi düğmelerinin gönderdiği istek. Sayfa kapanırken de tamamlansın diye keepalive.
async function komut(eylem, alanlar, yeniden = true) {
  if (!jeton) await kutulariAl();
  const yanit = await fetch(`${WEBMAIL}/?_task=mail&_action=${eylem}`, {
    method: "POST", credentials: "include", keepalive: true,
    headers: { "X-Requested-With": "XMLHttpRequest", "X-Roundcube-Request": jeton },
    body: new URLSearchParams({ ...alanlar, _remote: "1" }),
  });
  const veri = await yanit.json().catch(() => null), exec = veri?.exec ?? "";
  if (!yanit.ok || !veri || exec.includes("session_expired")) {
    jeton = null; // jeton eskimiş olabilir: bir kez yenisiyle denenir
    if (yanit.ok || yanit.status === 401 || yanit.status === 403) { if (yeniden) return komut(eylem, alanlar, false); throw new OturumKapali(); }
    throw new Error(cv`Webmail ${yanit.status} döndü.`);
  }
  const hata = /display_message\("((?:[^"\\]|\\.)*)","error"/.exec(exec);
  if (hata) throw new Error(JSON.parse(`"${hata[1]}"`));
  const sayi = /set_unread_count\("INBOX",\s*(\d+)/.exec(exec);
  return { okunmamis: sayi ? Number(sayi[1]) : null };
}
// bayrak: read, unread, flagged, unflagged
export const mailIsaretle = (kutu, uidler, bayrak) => komut("mark", { _uid: uidler.join(","), _mbox: kutu, _flag: bayrak });
export const mailHepsiOkundu = (kutu) => komut("mark", { _uid: "*", _mbox: kutu, _flag: "read", _folders: "cur" });
// Yeni klasör: webmail'in Ayarlar > Klasörler formunun gönderdiği istek. Sonuç yazıdan değil, yeniden okunan listeden anlaşılır.
export async function klasorAc(ad) {
  const once = new Set((await kutulariAl()).map((k) => k.id)); // jetonu da tazeler
  const yanit = await fetch(`${WEBMAIL}/?_task=settings&_action=save-folder`, {
    method: "POST", credentials: "include", body: new URLSearchParams({ _token: jeton, _framed: "1", _name: ad, _parent: "", _mbox: "" }),
  });
  const metin = await yanit.text(), kutular = await kutulariAl(), yeni = kutular.find((k) => !once.has(k.id));
  if (yeni) return { yeni, kutular };
  const hata = /display_message\("((?:[^"\\]|\\.)*)","error"/.exec(metin);
  throw new Error(hata ? JSON.parse(`"${hata[1]}"`) : yanit.ok ? cv("Webmail klasörü oluşturmadı.") : cv`Webmail ${yanit.status} döndü.`);
}
export const mailTasi = (kutu, uidler, hedef) => komut("move", { _uid: uidler.join(","), _mbox: kutu, _target_mbox: hedef });

export async function oku(uid, kutu = "INBOX") {
  const yanit = await fetch(`${WEBMAIL}/?${new URLSearchParams({ _task: "mail", _action: "show", _uid: uid, _mbox: kutu })}`, { credentials: "include" });
  const doc = new DOMParser().parseFromString(await yanit.text(), "text/html");
  if (doc.querySelector('[name="_pass"]')) throw new OturumKapali();
  const govde = doc.querySelector("#messagebody");
  if (!yanit.ok || !govde) throw new Error(cv("Mail açılamadı."));

  const kisiler = (ad) => {
    const h = doc.querySelector(`td.header.${ad}`);
    if (!h) return [];
    const hepsi = [...h.querySelectorAll("[title*='@']")].map((e) => ({ ad: e.textContent.trim(), adres: e.getAttribute("title") }));
    return hepsi.length ? hepsi : [{ ad: h.textContent.trim(), adres: "" }];
  };
  const konu = doc.querySelector("h2.subject")?.cloneNode(true);
  konu?.querySelectorAll(".voice, a, button").forEach((e) => e.remove());
  return {
    konu: konu?.textContent.trim() ?? "",
    kimden: kisiler("from")[0], kime: kisiler("to"), cc: kisiler("cc"),
    tarih: doc.querySelector("td.header.date")?.textContent.trim() ?? "",
    resimEngelli: !!doc.querySelector("#remote-objects-message"),
    govde: govde.innerHTML,
    ekler: [...doc.querySelectorAll("#attachment-list li a[href*='_part']")].map((a) => ({
      ad: (a.querySelector(".attachment-name") ?? a).textContent.trim(),
      boyut: a.querySelector(".attachment-size")?.textContent.trim() ?? "",
      url: new URL(a.getAttribute("href"), WEBMAIL).href,
    })).filter((e) => e.url.startsWith(`${WEBMAIL}/`)),
  };
}

// Webmail'in alıcı araması: okulun rehberi. En az 3 harf ister, en çok 15 kişi döner.
export async function rehberAra(metin) {
  if (!jeton) await kutulariAl();
  const yanit = await fetch(`${WEBMAIL}/?_task=mail&_action=autocomplete`, {
    method: "POST", credentials: "include",
    headers: { "X-Requested-With": "XMLHttpRequest", "X-Roundcube-Request": jeton },
    body: new URLSearchParams({ _search: metin, _source: "", _reqid: "1", _remote: "1" }),
  });
  const { exec = "" } = await yanit.json();
  const bas = exec.indexOf("ksearch_query_results([");
  if (bas < 0) { jeton = null; throw new OturumKapali(); }
  const i = exec.indexOf("[", bas);
  // Kişi grupları adres taşımaz, atlanır.
  return JSON.parse(exec.slice(i, exec.lastIndexOf('],"') + 1)).flatMap((k) => {
    const m = /^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/.exec(typeof k === "string" ? k : k.name ?? "");
    return m ? [{ ad: m[1].replace(/^"|"$/g, "").trim(), adres: m[2] }] : [];
  });
}
