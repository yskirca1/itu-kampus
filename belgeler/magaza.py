"""Chrome Web Mağazası paketini üretir. Kullanım: python3 belgeler/magaza.py <çıkış.zip> [mağaza sürümü]
Mağaza her yüklemede daha büyük bir sürüm ister; ikinci değer yalnız paketteki numarayı değiştirir.
Mağaza dışarıdan kod indirmeye izin vermediği için kendi güncelleyicimiz (guncelle.js) belgeler/magaza-guncelle.js ile değiştirilir; o yalnız Chrome'un indirdiği sürümü haber verir.
"""
import json, pathlib, subprocess, sys, zipfile

kok = pathlib.Path(__file__).resolve().parent.parent
adlar = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=kok, capture_output=True, check=True).stdout.decode().split("\0")
atla = ("README.md", "GIZLILIK.md", "LICENSE", "dosyalar.json", "duyurular.json")
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
    for ad in adlar:
        if not ad or ad.startswith((".", "belgeler/")) or ad in atla or not (kok / ad).exists():
            continue
        if ad == "guncelle.js":
            z.write(kok / "belgeler/magaza-guncelle.js", ad)
        elif ad == "manifest.json" and len(sys.argv) > 2:
            z.writestr(ad, json.dumps({**json.loads((kok / ad).read_text(encoding="utf-8")), "version": sys.argv[2]}, ensure_ascii=False, indent=2))
        else:
            z.write(kok / ad, ad)
    print(len(z.namelist()), "dosya")
