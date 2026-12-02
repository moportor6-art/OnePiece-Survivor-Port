#!/usr/bin/env python3
"""Pasa efectos de KanaWorks SAKUGA VFX (github.com/kanaworksai-hue/kanaworks-sakuga-vfx) a hojas chicas
estilo pixel para el juego: uno de cada dos cuadros (15 fps), celda reducida, pocos colores.
Uso: python3 tools/vfx_pixel.py <carpeta del repo kanaworks> <carpeta de salida> <archivo .js de índice>
Efectos: VFX: KanaWorks_AI (@KanaWorks_AI), con permiso del autor (KanaWorks_AI VFX Asset License)."""
import json, glob, os, sys
from PIL import Image

ELEM = ['fire', 'water', 'thunder', 'wind', 'poison', 'dark', 'ice', 'light', 'rock']
IDS = [e + '_impact_01' for e in ELEM] + [e + '_aura_01' for e in ELEM] + ['fire_impact_03', 'light_column_01', 'thunder_strike_01']
ESCALA = 0.375   # 256 px -> 96 px (impactos), 224x400 -> 84x150 (auras y columnas)
COLS = 8


def convertir(src, out_dir):
    idx = {}
    for i in IDS:
        jf = glob.glob(os.path.join(src, 'assets', '*', i, i + '.flipbook.json'))[0]
        m = json.load(open(jf))
        hoja = Image.open(os.path.join(os.path.dirname(jf), m['source'])).convert('RGBA')
        gc, (cw, ch) = m['grid'][0], m['cell']
        w, h = round(cw * ESCALA), round(ch * ESCALA)
        cuadros = list(range(0, m['frames'], 2))
        filas = -(-len(cuadros) // COLS)
        out = Image.new('RGBA', (COLS * w, filas * h))
        for k, f in enumerate(cuadros):
            cel = hoja.crop(((f % gc) * cw, (f // gc) * ch, (f % gc + 1) * cw, (f // gc + 1) * ch))
            cel = cel.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')   # premultiplicado: sin bordes oscuros
            out.paste(cel, ((k % COLS) * w, (k // COLS) * h))
        a = out.getchannel('A').point(lambda v: 0 if v < 24 else min(255, (v + 31) // 64 * 64))   # alfa en 4 escalones (pixel)
        out = out.quantize(48, method=Image.FASTOCTREE).convert('RGBA')
        out.putalpha(a)
        out.save(os.path.join(out_dir, i + '.png'), optimize=True)
        idx[i] = {'w': w, 'h': h, 'n': len(cuadros), 'fps': m['fps'] / 2, 'px': m['pivot'][0], 'py': m['pivot'][1], 'loop': bool(m['loop'])}
    return idx


if __name__ == '__main__':
    src, out_dir, js = sys.argv[1:4]
    os.makedirs(out_dir, exist_ok=True)
    idx = convertir(src, out_dir)
    assert len(idx) == len(IDS) and all(os.path.getsize(os.path.join(out_dir, k + '.png')) > 0 for k in idx)   # autocomprobación
    with open(js, 'w') as f:
        f.write('// Generado por tools/vfx_pixel.py. VFX: KanaWorks_AI (@KanaWorks_AI), con permiso del autor.\n')
        f.write('window.SAKUGA_IDX = ' + json.dumps(idx, separators=(',', ':')) + ';\n')
    print(len(idx), 'efectos,', sum(os.path.getsize(os.path.join(out_dir, k + '.png')) for k in idx) // 1024, 'KB')
