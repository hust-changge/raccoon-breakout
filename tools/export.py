"""Build a standalone offline preview and a clean WeChat project from the same files."""
import base64
import json
from pathlib import Path
import re
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
MIME = {".jpg": "image/jpeg", ".png": "image/png", ".mp3": "audio/mpeg", ".wav": "audio/wav"}


def offline_html(assets):
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    marker = "const embedded = {}"
    if source.count(marker) != 1:
        raise ValueError("Cannot locate the offline asset table")
    data = {}
    for path in assets:
        payload = base64.b64encode(path.read_bytes()).decode("ascii")
        data[path.relative_to(ROOT).as_posix()] = "data:" + MIME[path.suffix] + ";base64," + payload

    def inline(match):
        script = (ROOT / match[1]).read_text(encoding="utf-8")
        if "</script" in script.lower():
            raise ValueError("Unsafe inline script " + match[1])
        return "<script>\n" + script + "\n</script>"

    source = re.sub(r'<script src="([\w./-]+\.js)"></script>', inline, source)
    source = source.replace("url(assets/cover.jpg)", "var(--cover)")
    if "<script src=" in source or "url(assets/" in source:
        raise ValueError("Unexpected external dependency in offline page")
    return source.replace(marker, "const embedded = " + json.dumps(data, separators=(",", ":")))


def export():
    OUT.mkdir(exist_ok=True)
    assets = sorted(p for p in (ROOT / "assets").rglob("*") if p.is_file() and p.suffix in MIME)
    page = OUT / "浣熊突围-离线试玩.html"
    page.write_text(offline_html(assets), encoding="utf-8")
    files = [ROOT / name for name in ("game.js", "game.json", "project.config.json")]
    files += sorted((ROOT / "js").glob("*.js")) + assets
    archive = OUT / "浣熊突围-微信小游戏.zip"
    with ZipFile(archive, "w", compression=ZIP_DEFLATED, compresslevel=9) as package:
        for path in files:
            package.write(path, path.relative_to(ROOT).as_posix())
    with ZipFile(archive) as package:
        for path in files:
            if package.read(path.relative_to(ROOT).as_posix()) != path.read_bytes():
                raise ValueError("Archive mismatch for " + str(path))
    for path in (archive, page):
        print(path.name, path.stat().st_size, "bytes")


if __name__ == "__main__":
    export()
