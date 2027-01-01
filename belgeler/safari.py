"""Safari paketini aynı koddan üretir. Kullanım: python belgeler/safari.py <çıkış klasörü>"""
import json, pathlib, shutil, subprocess, sys

kok = pathlib.Path(__file__).resolve().parent.parent
cikis = pathlib.Path(sys.argv[1])
adlar = subprocess.run(["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"], cwd=kok, capture_output=True, check=True).stdout.decode().split("\0")
atla = ("README.md", "GIZLILIK.md", "dosyalar.json", "duyurular.json", "offscreen.html", "offscreen.js")
if cikis.exists() and any(cikis.iterdir()):
    if not (cikis / "safari-arka.js").exists():
        sys.exit("Çıkış klasöründe başka dosyalar var, dokunmadım.")
    shutil.rmtree(cikis)
for ad in adlar:
    if not ad or ad.startswith((".", "belgeler/")) or ad in atla:
        continue
    (cikis / ad).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(kok / ad, cikis / ad)
for f in (kok / "belgeler" / "safari").iterdir():
    shutil.copy(f, cikis / f.name)
(cikis / "safari-arka.js").read_bytes().decode("ascii")  # Türkçe harf kaçtıysa burada durur

m = json.loads((cikis / "manifest.json").read_text(encoding="utf-8"))
m["permissions"] = ["alarms", "scripting", "storage"]
m["background"] = {"scripts": ["safari-arka.js"], "service_worker": "safari-arka.js", "preferred_environment": ["document", "service_worker"]}
m["action"]["default_popup"] = "safari-ac.html"
m["content_scripts"] = [{"matches": ["https://obs.itu.edu.tr/*"], "js": ["safari-sekme.js"], "run_at": "document_start"},
                        {"matches": ["https://obs.itu.edu.tr/*"], "js": ["kayit.js"]},
                        {"matches": ["https://girisv3.itu.edu.tr/*"], "js": ["safari-cikis.js"], "run_at": "document_start"}]
(cikis / "manifest.json").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
p = (cikis / "panel.html").read_text(encoding="utf-8")
hedef = '  <script src="tema.js"></script>'
assert p.count(hedef) == 1
(cikis / "panel.html").write_text(p.replace(hedef, '  <script src="safari-basla.js"></script>\n' + hedef), encoding="utf-8", newline="\n")
print(m["version"], sum(1 for x in cikis.rglob("*") if x.is_file()), "dosya")
