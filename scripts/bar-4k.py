"""
El bar en alta definición (V15): la foto del mesón y sus tres primeros planos son cuadros del video de Pexels 5498710.
Antes salían del video a 1920 px; ahora salen del original 4K (3840×2160) con el mismo encuadre y el mismo color.

    ffmpeg -i fotos-originales/pexels-v15/bar-5498710-4k.mp4 \
      -vf "select=eq(n\\,419)+eq(n\\,326)+eq(n\\,194)+eq(n\\,107)" -fps_mode passthrough -pix_fmt rgb24 <dir>/fr-%d.png
    python3 scripts/bar-4k.py <dir>   (fr-1 = copa, fr-2 = contra, fr-3 = bandeja, fr-4 = barra)

El color se lleva a la paleta con una transformación cuadrática por canal (ajustada contra los cuadros anteriores:
rojos del local virados a morado). Salen a 2560 px y 1280 px para celular.
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SALIDA = Path(__file__).resolve().parent.parent / "public" / "fotos" / "ambiente"
CUADROS = {"fr-4": "barra", "fr-3": "barra-bandeja", "fr-2": "barra-contra", "fr-1": "barra-copa"}
# Coeficientes de color: r, g, b, r², g², b², rg, gb, rb, 1 → r, g, b
GRADE = np.array([[0.71439, -0.02445, 0.55006], [0.34603, 1.01116, -0.49911], [-0.02625, 0.00852, 0.84826], [0.09749, -0.01767, 0.2486], [-0.18385, -0.09951, 0.6687], [0.04723, -0.00687, 0.08847], [0.024, 0.11998, -0.7803], [-0.05202, 0.01615, 0.14641], [0.04523, -0.00914, -0.30998], [-0.0194, 0.00259, 0.03431]])


def colorear(im: Image.Image) -> Image.Image:
    x = np.asarray(im.convert("RGB")).astype(np.float32) / 255
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    f = np.stack([r, g, b, r * r, g * g, b * b, r * g, g * b, r * b, np.ones_like(r)], -1)
    return Image.fromarray((np.clip(f @ GRADE, 0, 1) * 255 + 0.5).astype(np.uint8))


def main(carpeta: Path) -> None:
    for fuente, nombre in CUADROS.items():
        img = colorear(Image.open(carpeta / f"{fuente}.png"))
        for ancho, sufijo, calidad in ((2560, "", 84), (1280, "-sm", 80)):
            out = img.resize((ancho, ancho * 9 // 16), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0, percent=35, threshold=2))
            tmp = SALIDA / f".{nombre}{sufijo}.png"
            out.save(tmp)
            destino = SALIDA / f"{nombre}{sufijo}.webp"
            subprocess.run(["cwebp", "-quiet", "-q", str(calidad), "-m", "6", str(tmp), "-o", str(destino)], check=True)
            tmp.unlink()
            print(f"{destino.name} {out.size[0]}x{out.size[1]} {destino.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
