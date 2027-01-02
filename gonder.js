// Webmail'in kendi yazma formunu doldurup gönderir. Gönderme yalnız kullanıcı düğmeye basınca olur.
import { cv } from "./dil.js";
import { WEBMAIL, OturumKapali, nesneSonu, coz } from "./mail.js";

export { OturumKapali };

const TURLER = { yanit: "_reply_uid", hepsi: "_reply_uid", ilet: "_forward_uid" };

// Boş bir mail ya da uid verilirse yanıt taslağı hazırlar (alıcı, konu, alıntıyı webmail doldurur).
export async function formHazirla(uid, { kutu = "INBOX", tur = "yanit" } = {}) {
  const p = new URLSearchParams({ _task: "mail", _action: "compose" });
  if (uid) {
    p.set("_mbox", kutu);
    p.set(TURLER[tur], uid);
    if (tur === "hepsi") p.set("_all", "all");
  }
  const adres = `${WEBMAIL}/?${p}`;
  const yanit = await fetch(adres, { credentials: "include" });
  const html = await yanit.text();
  const doc = new DOMParser().parseFromString(html, "text/html");
  if (doc.querySelector('[name="_pass"]')) throw new OturumKapali();
  const form = doc.querySelector('textarea[name="_message"]')?.closest("form");
  if (!yanit.ok || !form) throw new Error(cv("Webmail yazma formu açılamadı."));

  const alanlar = {};
  for (const e of form.elements) {
    if (e.name && e.name !== "editorSelector") alanlar[e.name] = e.value;
  }
  return { alanlar, ekler: formdakiEkler(html), enBuyuk: Number(html.match(/"max_filesize":(\d+)/)?.[1]) || Infinity };
}

const ekNo = (s) => s.replace(/^rcmfile/, "");
const ekAdi = (e) => coz(e.name ?? "").replace(/%22/g, '"');
// İletilen mailin ekleri formda hazır gelir.
function formdakiEkler(html) {
  const bas = html.indexOf('"attachments":{');
  if (bas < 0) return [];
  const ilk = bas + '"attachments":'.length;
  return Object.entries(JSON.parse(html.slice(ilk, nesneSonu(html, ilk)))).map(([no, e]) => ({ no: ekNo(no), ad: ekAdi(e) }));
}

async function istek(alanlar, yol, govde) {
  const yanit = await fetch(`${WEBMAIL}/?_task=mail&${yol}`, {
    method: "POST", credentials: "include", body: govde,
    headers: { "X-Requested-With": "XMLHttpRequest", "X-Roundcube-Request": alanlar._token },
  });
  const metin = await yanit.text();
  let exec;
  try { exec = JSON.parse(metin).exec ?? ""; } catch { /* JSON değilse giriş ya da hata sayfası */ }
  if (/name="_pass"|session_expired/.test(exec ?? metin) || yanit.status === 401 || yanit.status === 403) throw new OturumKapali();
  if (!yanit.ok || exec === undefined) throw new Error(yanit.status === 413 ? cv("Dosya çok büyük.") : cv`Webmail ${yanit.status} döndü.`);
  return exec;
}
const hataMetni = (exec) => {
  const m = exec.match(/display_message\("((?:[^"\\]|\\.)*)",\s*"error"/)?.[1];
  return m && JSON.parse(`"${m}"`);
};

// Dosya webmail'deki bu taslağa yüklenir; mail gönderilmezse bir yere gitmez.
export async function ekYukle(alanlar, dosya) {
  const govde = new FormData();
  govde.append("_attachments[]", dosya);
  const p = new URLSearchParams({ _action: "upload", _id: alanlar._id, _uploadid: `upload${Date.now()}`, _from: "compose", _remote: 1 });
  const exec = await istek(alanlar, p, govde);
  const no = exec.match(/add2attachment_list\("rcmfile(\w+)"/)?.[1];
  if (!no) throw new Error(hataMetni(exec) ?? cv("Dosya yüklenemedi."));
  return no;
}
export async function ekSil(alanlar, no) {
  const exec = await istek(alanlar, "_action=remove-attachment", new URLSearchParams({ _id: alanlar._id, _file: `rcmfile${no}`, _remote: 1 }));
  if (!exec.includes("remove_from_attachment_list")) throw new Error(hataMetni(exec) ?? cv("Ek kaldırılamadı."));
}

export async function gonder(alanlar) {
  const govde = new URLSearchParams({ ...alanlar, _draft: "", _framed: "1" });
  const yanit = await fetch(`${WEBMAIL}/?_task=mail&_action=send&_unlock=loading${Date.now()}`, {
    method: "POST", credentials: "include", body: govde,
  });
  const metin = await yanit.text();
  if (yanit.ok && metin.includes("sent_successfully")) return;
  if (/name="_pass"|session_expired/.test(metin)) throw new OturumKapali();
  const hata = hataMetni(metin);
  if (hata) throw new Error(hata);
  // Sonuç anlaşılamadı: mail gitmiş olabilir, körlemesine tekrar gönderilmemeli.
  throw new Error(cv("Gönderilip gönderilmediği anlaşılamadı. Tekrar denemeden önce webmail'de Gönderilenler'e bak."));
}
