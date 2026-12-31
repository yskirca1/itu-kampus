"""Bütün kullanıcıların zil kutusuna mesaj ekler. Güncelleme gerekmez; dosya main dalına gönderilince yayınlanır.
Kullanım: python3 belgeler/duyuru.py "Başlık" "Metin" [https://bağlantı]
"""
import json, pathlib, sys, time

if not 3 <= len(sys.argv) <= 4 or (len(sys.argv) == 4 and not sys.argv[3].startswith("https://")):
    sys.exit(__doc__)
yol = pathlib.Path(__file__).resolve().parent.parent / "duyurular.json"
liste = json.loads(yol.read_text(encoding="utf-8"))
liste.append({"id": time.strftime("%Y%m%d-%H%M%S"), "baslik": sys.argv[1], "metin": sys.argv[2], **({"baglanti": sys.argv[3]} if len(sys.argv) == 4 else {})})
yol.write_text(json.dumps(liste, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
print("Eklendi. Yayınlamak için: git add duyurular.json && git commit -m Duyuru && git push")
