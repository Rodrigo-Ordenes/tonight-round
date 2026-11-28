"""
Máscaras de «vida» de las fotos de ambiente (V15, fase 1): dicen qué partes de cada foto pueden moverse (el brillo de
las botellas, las luces de las máquinas, la lámpara, el foco de la cabina). Se sacan de la misma foto: luminancia por
saturación con un umbral suave (relativo a cada foto), dilatadas y desenfocadas, a 1024×576 en escala de grises.

    python3 scripts/mascara-ambiente.py barra casino lounge musica
"""
import sys
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

DIR = Path(__file__).resolve().parent.parent / "public" / "fotos" / "ambiente"


def mascara(nombre: str) -> Path:
    im = Image.open(DIR / f"{nombre}.webp").convert("RGB").resize((1024, 576), Image.LANCZOS)
    hsv = im.convert("HSV")
    _, s, v = hsv.split()
    # Lo que brilla (luz propia) pesa más que lo saturado; un poco de saturación ayuda a separar luces de paredes claras
    px = [min(255, int(vv * (0.55 + 0.45 * ss / 255))) for vv, ss in zip(list(v.getdata()), list(s.getdata()))]
    m = Image.new("L", im.size)
    m.putdata(px)
    # Umbral suave y relativo a la foto: en una foto oscura (la pista) la luz es lo más brillante de ella, no un valor fijo
    orden = sorted(px)
    p92, p995 = orden[int(len(orden) * 0.92)], orden[int(len(orden) * 0.995)]
    lo, hi = min(int(0.55 * 255), p92), max(min(int(0.9 * 255), p995), min(int(0.55 * 255), p92) + 20)
    m = m.point(lambda x: 0 if x <= lo else 255 if x >= hi else int((x - lo) * 255 / (hi - lo)))
    m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(6))
    m = ImageOps.autocontrast(m, cutoff=1)
    out = DIR / f"{nombre}-vida.webp"
    m.save(out, "WEBP", quality=70, method=6)
    return out


if __name__ == "__main__":
    for n in sys.argv[1:]:
        p = mascara(n)
        print(f"{p.name} {p.stat().st_size // 1024} KB")
