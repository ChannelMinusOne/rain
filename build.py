"""Puts the whole page into one HTML file. usage: python build.py OUT.html"""
import base64, os, re, sys, zlib
here = os.path.dirname(os.path.abspath(__file__)); page_dir = os.path.join(here, "page")
raw = lambda n: open(os.path.join(page_dir, n), "rb").read(); b64 = lambda b: base64.b64encode(b).decode()
def deflate(b): z = zlib.compressobj(9, zlib.DEFLATED, -15); return z.compress(b) + z.flush()
page = raw("index.html").decode(); css = raw("style.css").decode().replace("url(kai.woff)", "url(data:font/woff;base64," + b64(raw("kai.woff")) + ")")
page = re.sub(r'<link rel="preload"[^>]*>\n', "", page)
page = page.replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "</style>").replace('href="icon.svg"', 'href="data:image/svg+xml;base64,' + b64(raw("icon.svg")) + '"')
planes = lambda n: b"".join(raw(n)[k::4] for k in range(4)) if n == "daughter.bin" else raw(n)  # packs a quarter smaller
parts = "".join('<script type="text/plain" id="%s">%s</script>\n' % (n, b64(deflate(planes(n)))) for n in ("daughter.wasm", "daughter.bin", "model.json", "gloss.json"))
page = page.replace('<script src="blood.js"></script>\n<script src="rain.js"></script>', parts + "<script>\n" + raw("blood.js").decode() + raw("rain.js").decode() + "</script>")
assert "src=" not in page and "url(kai" not in page
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(page); print(sys.argv[1], len(page.encode()), "bytes; program", len(raw("daughter.wasm")), "bytes")
