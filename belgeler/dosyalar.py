"""Sürüm çıkarmadan önce çalıştırılır: panelin güncelleme düğmesinin okuduğu dosyalar.json'u yazar.
Kullanım: git add -A && python belgeler/dosyalar.py "Yenilik 1" "Yenilik 2" && git add dosyalar.json
"""
import hashlib, json, subprocess, sys

git = lambda *a: subprocess.run(["git", *a], capture_output=True, check=True).stdout
adlar = [a for a in git("ls-files", "-z").decode().split("\0")
         if a and not a.startswith((".", "belgeler/")) and a not in ("README.md", "dosyalar.json", "duyurular.json")]
# GitHub'ın vereceği baytlar çalışma klasöründekiler değil, git'e eklenenlerdir.
ozet = {a: hashlib.sha256(git("show", ":" + a)).hexdigest() for a in adlar}
surum = json.loads(git("show", ":manifest.json"))["version"]
with open("dosyalar.json", "w", encoding="utf-8", newline="\n") as f:
    json.dump({"surum": surum, "yenilikler": sys.argv[1:], "dosyalar": ozet}, f, ensure_ascii=False, indent=1)
    f.write("\n")
print(surum, len(ozet), "dosya")
