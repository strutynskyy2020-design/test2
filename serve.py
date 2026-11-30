"""Локальний сервер для прототипів без кешування (правки видно одразу).

Запуск на компʼютері:          python serve.py          ->  http://localhost:4173
Перевірка з телефона (Wi-Fi):  python serve.py --lan    ->  http://<IP компʼютера>:4173/6-koloniya/

Телефон і компʼютер мають бути в одній мережі. На iPhone «Поділитися → На початковий екран»
працює і через http; повноцінне встановлення на Android потребує https (наприклад, Netlify або GitHub Pages).

Картинки гри: покладіть PNG у 6-koloniya/assets/<папка>/ (назви — у 6-koloniya/assets/index.html).
Під час запуску сервер сам стискає нові PNG у легкі WebP потрібного розміру (рамки ще й вирівнює
по центру). Оригінали переносяться в папку assets-original/ поруч із цим файлом, у гру вони не потрапляють.
Стиснути без запуску сервера:   python serve.py --optimize
Для іншого хостингу (не цей сервер) після додавання картинок:   python serve.py --manifest
Для стискання потрібен Pillow:  pip install pillow
"""
import functools
import http.server
import json
import math
import os
import shutil
import urllib.parse
import socket
import sys

PORT = int(os.environ.get("PORT") or 4173)  # PORT задає інструмент перегляду, коли 4173 зайнятий
ROOT = os.path.dirname(os.path.abspath(__file__))
LAN = "--lan" in sys.argv


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webmanifest": "application/manifest+json"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def do_GET(self):
        # assets/manifest.json — список картинок, які лежать у папці assets (оновлюється сам)
        path = urllib.parse.urlparse(self.path).path
        if path.endswith("/assets/manifest.json"):
            folder = os.path.join(ROOT, *[p for p in path.split("/")[:-1] if p])
            body = json.dumps({"files": scan_assets(folder)}, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()


IMG_EXT = (".png", ".webp", ".jpg", ".jpeg", ".svg")


def scan_assets(folder):
    """Усі картинки в assets/ (з підпапками), шляхи через «/»."""
    out = []
    if not os.path.isdir(folder):
        return out
    for base, _dirs, names in os.walk(folder):
        for n in names:
            if n.lower().endswith(IMG_EXT):
                rel = os.path.relpath(os.path.join(base, n), folder).replace(os.sep, "/")
                out.append(rel)
    return sorted(out)


APP_ASSETS = os.path.join(ROOT, "6-koloniya", "assets")
ORIGINALS = os.path.join(ROOT, "assets-original")
RAW_EXT = (".png", ".jpg", ".jpeg")
# Найбільша сторона після стискання, px (з запасом для екранів 3x)
SIZES = {"avatars": 384, "ranks": 384, "frames": 512, "icons": 192}
DEFAULT_SIZE = 512
# Рамка: половина картинки = FRAME_SPAN × радіус отвору. Пара до цього — .k-av-frameimg у game.css
FRAME_SPAN = 1.9


def _frame_hole(im):
    """Центр і радіус прозорого отвору рамки (заливка від центру)."""
    w, h = im.size
    k = max(1, min(w, h) // 500)
    a = im.getchannel("A").resize((w // k, h // k))
    sw, sh = a.size
    px = a.load()
    start = (sw // 2, sh // 2)
    fallback = (w / 2, h / 2, min(w, h) * 0.31)
    if px[start] >= 128:
        return fallback
    seen = {start}
    stack = [start]
    rows = {}
    while stack:
        x, y = stack.pop()
        lo, hi = rows.get(y, (x, x))
        rows[y] = (min(lo, x), max(hi, x))
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < sw and 0 <= ny < sh and (nx, ny) not in seen and px[nx, ny] < 128:
                seen.add((nx, ny))
                stack.append((nx, ny))
    xs = [v for r in rows.values() for v in r]
    if min(xs) == 0 or max(xs) == sw - 1 or min(rows) == 0 or max(rows) == sh - 1:
        return fallback  # отвір «витікає» за край — це не кільце
    # Найширший рядок — це рівень центру кола (прикраси зверху/знизу на нього не впливають)
    widest = max(hi - lo for lo, hi in rows.values())
    mid = [y for y, (lo, hi) in rows.items() if hi - lo >= widest * 0.995]
    cy = (min(mid) + max(mid) + 1) / 2
    cx = sum((rows[y][0] + rows[y][1] + 1) / 2 for y in mid) / len(mid)
    return cx * k, cy * k, (widest + 1) / 2 * k


def _prepare(im, group, Image):
    size = SIZES.get(group, DEFAULT_SIZE)
    if group == "avatars":
        # Аватарка — квадрат із фоном
        im = im.convert("RGB")
        w, h = im.size
        s = min(w, h)
        im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s))
        return im.resize((size, size), Image.LANCZOS)
    im = im.convert("RGBA")
    if group == "frames":
        # Отвір — точно в центрі й однакового розміру для всіх рамок
        cx, cy, r = _frame_hole(im)
        half = FRAME_SPAN * r
        im = im.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half)))
        return im.convert("RGBa").resize((size, size), Image.LANCZOS).convert("RGBA")
    # Предмет: обрізати порожні поля, поставити по центру квадрата
    # (плитки режимів, ялинка й будівлі — без квадрата: будівля має стояти на нижньому краї)
    bbox = im.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox() or (0, 0) + im.size
    im = im.crop(bbox)
    w, h = im.size
    m = 0 if group == "buildings" else round(max(w, h) * 0.03)
    W, H = (w + 2 * m, h + 2 * m) if group in ("tiles", "theme", "buildings") else (max(w, h) + 2 * m,) * 2
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(im, ((W - w) // 2, (H - h) // 2))
    k = min(1, size / max(W, H))
    return canvas.convert("RGBa").resize((max(1, round(W * k)), max(1, round(H * k))), Image.LANCZOS).convert("RGBA")


def write_manifest(folder=APP_ASSETS):
    with open(os.path.join(folder, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"files": scan_assets(folder)}, f, ensure_ascii=False, indent=1)


def optimize_assets(folder=APP_ASSETS):
    """PNG/JPG з assets/ -> WebP потрібного розміру; оригінали -> assets-original/. Повертає кількість."""
    raw = []
    for base, _dirs, names in os.walk(folder):
        raw += [os.path.join(base, n) for n in sorted(names) if n.lower().endswith(RAW_EXT)]
    if not raw:
        return 0
    try:
        from PIL import Image
    except ImportError:
        print(f"Нестиснених картинок: {len(raw)}. Щоб гра була легкою, встановіть Pillow:  pip install pillow")
        return 0
    done = 0
    for src in raw:
        rel = os.path.relpath(src, folder)
        group = rel.replace(os.sep, "/").split("/")[0] if os.sep in rel or "/" in rel else ""
        try:
            with Image.open(src) as im:
                im.load()
                out = _prepare(im, group, Image)
        except Exception as e:  # пошкоджений файл — лишаємо як є
            print(f"  ! {rel}: {e}")
            continue
        dst = os.path.splitext(src)[0] + ".webp"
        try:
            tmp = dst + f".{os.getpid()}.tmp"
            out.save(tmp, "WEBP", quality=86 if out.mode == "RGBA" else 82, method=6)
            os.replace(tmp, dst)
            keep = os.path.join(ORIGINALS, rel)
            os.makedirs(os.path.dirname(keep), exist_ok=True)
            stem, ext = os.path.splitext(keep)
            i = 2
            while os.path.exists(keep):
                keep = f"{stem}-{i}{ext}"
                i += 1
            shutil.move(src, keep)
        except OSError as e:  # файл зайнятий або його вже обробив інший запуск
            print(f"  ! {rel}: {e}")
            continue
        done += 1
        print(f"  {rel} -> {os.path.basename(dst)} {out.size[0]}x{out.size[1]}, {os.path.getsize(dst) // 1024} КБ")
    write_manifest(folder)
    print(f"Стиснуто картинок: {done}. Оригінали — у {ORIGINALS}")
    return done


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


if __name__ == "__main__":
    optimize_assets()
    if "--manifest" in sys.argv or "--optimize" in sys.argv:
        # Для звичайного хостингу без цього сервера: записати assets/manifest.json
        write_manifest()
        print("assets/manifest.json оновлено")
        sys.exit(0)
    host = "0.0.0.0" if LAN else "127.0.0.1"
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer((host, PORT), handler) as httpd:
        print(f"Прототипи: http://localhost:{PORT}")
        if LAN:
            print(f"З телефона (та сама Wi-Fi): http://{lan_ip()}:{PORT}/6-koloniya/")
        httpd.serve_forever()
