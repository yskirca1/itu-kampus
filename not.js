// Ninova ve Kepler notlarının ortak gösterimi.
export function notAyrintisi(puan, { yuzde, ortalama, sapma, sira, sayi } = {}) {
  return [
    puan,
    yuzde && `ağırlık %${String(yuzde).replace("%", "")}`,
    ortalama && `sınıf ort. ${ortalama}`,
    sapma && `std. sapma ${sapma}`,
    sira && sayi ? `sıralama ${sira}/${sayi}` : sayi && `${sayi} öğrenci`,
  ].filter(Boolean).join(" · ");
}
