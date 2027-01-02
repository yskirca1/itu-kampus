"""Firefox paketini aynı koddan üretir. Kullanım: python3 belgeler/firefox.py <çıkış klasörü>
Firefox'ta offscreen yok, arka plan bir sayfadır; güncellemeyi addons.mozilla.org yapar (guncelle.js yerine boş işlev).
"""
import json, pathlib, shutil, subprocess, sys

kok = pathlib.Path(__file__).resolve().parent.parent
cikis = pathlib.Path(sys.argv[1])
adlar = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=kok, capture_output=True, check=True).stdout.decode().split("\0")
atla = ("README.md", "GIZLILIK.md", "dosyalar.json", "duyurular.json", "offscreen.html", "offscreen.js")
if cikis.exists() and any(cikis.iterdir()):
    if "gecko" not in (cikis / "manifest.json").read_text(encoding="utf-8"):
        sys.exit("Çıkış klasöründe başka dosyalar var, dokunmadım.")
    shutil.rmtree(cikis)
for ad in adlar:
    if ad and not ad.startswith((".", "belgeler/")) and ad not in atla and (kok / ad).exists():
        (cikis / ad).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(kok / ad, cikis / ad)
(cikis / "guncelle.js").write_text("// Firefox eklentiyi addons.mozilla.org'dan kendisi günceller.\nexport const guncellemeDenetle = () => {};\n", encoding="utf-8")
m = json.loads((cikis / "manifest.json").read_text(encoding="utf-8"))
m["permissions"] = [p for p in m["permissions"] if p != "offscreen"]
m["background"] = {"scripts": ["background.js"], "type": "module"}
# 140: veri toplama beyanını tanıyan ilk sürüm. Kullanım ölçümü isteğe bağlıdır.
m["browser_specific_settings"] = {"gecko": {"id": "itu-kampus@yskirca1.github.io", "strict_min_version": "140.0",
                                            "data_collection_permissions": {"required": ["none"], "optional": ["technicalAndInteraction", "personallyIdentifyingInfo"]}}}
(cikis / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
print(m["version"], sum(1 for x in cikis.rglob("*") if x.is_file()), "dosya")
