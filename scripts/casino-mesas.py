"""
Primeros planos de las mesas del casino (V15): al acercarte a la ruleta o al blackjack, la foto del casino se funde a su
mesa. Fotos de Pexels (licencia Pexels), ver public/fotos/ambiente/CREDITOS.md.

    python3 scripts/casino-mesas.py fotos-originales/pexels-v15

Recorta a 16:9 (con el encuadre de cada mesa), oscurece y tiñe igual que las demás fotos de ambiente
(scripts/procesar-ambiente.py) y deja 2560 px y 1280 px para celular. Después: profundidad-ambiente.mjs y
mascara-ambiente.py con casino-ruleta y casino-blackjack.
"""
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

SALIDA = Path(__file__).resolve().parent.parent / "public" / "fotos" / "ambiente"
TINTE = (22, 14, 44)
# archivo original → (nombre, posición vertical del recorte 16:9: 0 arriba, 1 abajo)
MESAS = {"ruleta-7594187.jpeg": ("casino-ruleta", 0.1), "blackjack-6664144.jpeg": ("casino-blackjack", 0.3)}


def procesar(origen: Path, nombre: str, vy: float) -> None:
    img = Image.open(origen).convert("RGB")
    w, h = img.size
    nh = int(w * 9 / 16)
    y = int((h - nh) * vy)
    img = img.crop((0, y, w, y + nh))
    img = ImageEnhance.Brightness(img).enhance(0.8)
    img = ImageEnhance.Contrast(img).enhance(1.06)
    img = Image.blend(img, Image.new("RGB", img.size, TINTE), 0.12)
    for ancho, sufijo, calidad in ((2560, "", 82), (1280, "-sm", 78)):
        out = img.resize((ancho, ancho * 9 // 16), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=40, threshold=2))
        tmp = SALIDA / f".{nombre}{sufijo}.png"
        out.save(tmp)
        destino = SALIDA / f"{nombre}{sufijo}.webp"
        subprocess.run(["cwebp", "-quiet", "-q", str(calidad), "-m", "6", str(tmp), "-o", str(destino)], check=True)
        tmp.unlink()
        print(f"{destino.name} {out.size[0]}x{out.size[1]} {destino.stat().st_size // 1024} KB")


if __name__ == "__main__":
    carpeta = Path(sys.argv[1])
    for archivo, (nombre, vy) in MESAS.items():
        procesar(carpeta / archivo, nombre, vy)
