// Safari'de eklentiye bildirim ve offscreen yok, Kepler'in çerezi de eklentinin isteğine eklenmiyor.
export const SAFARI = location.protocol === "safari-web-extension:";
// Safari'de Kepler açık bir Kepler sekmesinden okunur: giriş yapılmış olsa da sekme kapalıysa okunamaz.
export const KEPLER_GIRIS = SAFARI ? "Kepler'i aç" : "Kepler'e giriş yap";
