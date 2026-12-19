#!/usr/bin/env python3
"""
3D modelių paruošimas žaidimui: glTF -> js/assets3d.js

Žaidimas turi veikti atidarius index.html tiesiai iš disko (file://), o tada
naršyklė neleidžia krauti atskirų .gltf / .bin failų. Todėl modelius ir jų
tekstūras sudedame į vieną JS failą:
  * geometrija suspaudžiama (padėtis – 16 bitų, normalės – 8 bitų, UV – 16 bitų),
  * tekstūros sumažinamos (iki 256–512 px) ir įrašomos kaip data: URI,
  * normalių žemėlapiai praleidžiami (tokio dydžio ekrane jų nesimato).

Modeliai: Quaternius „Stylized Nature MegaKit“ (CC0 1.0, https://quaternius.com):
eglės (Pine_1, 2, 4, 5) ir uolos (Rock_Big_1, 2, Rock_Medium_1, 2, 3).

Naudojimas:
  python3 tools/build-assets.py <kelias iki stylized-nature-megakit/glTF>
Reikia: Python 3 ir Pillow (pip install pillow).
"""
import base64, io, json, math, os, struct, sys
from PIL import Image

# modelis -> failas
MODELS = {
    'pine1': 'Pine_1', 'pine2': 'Pine_2', 'pine4': 'Pine_4', 'pine5': 'Pine_5',
    'rockBig1': 'Rock_Big_1', 'rockBig2': 'Rock_Big_2',
    'rockMed1': 'Rock_Medium_1', 'rockMed2': 'Rock_Medium_2', 'rockMed3': 'Rock_Medium_3',
}
# tekstūra -> (didžiausias dydis, formatas)
TEX = {
    'Leaf_Pine_C.png': (256, 'PNG'),
    'Bark_NormalTree.png': (256, 'JPEG'),
    'Rocks_Diffuse.png': (512, 'JPEG'),
}
COMP = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def b64(b):
    return base64.b64encode(b).decode('ascii')


def read_accessor(g, bins, i):
    a = g['accessors'][i]
    v = g['bufferViews'][a['bufferView']]
    fmt, size = COMP[a['componentType']]
    n = NCOMP[a['type']]
    stride = v.get('byteStride') or size * n
    buf = bins[v['buffer']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    out = []
    for k in range(a['count']):
        out.append(struct.unpack_from('<' + fmt * n, buf, off + k * stride))
    norm = a.get('normalized')
    if norm and fmt in 'BH':
        m = 255.0 if fmt == 'B' else 65535.0
        out = [tuple(c / m for c in t) for t in out]
    return out


def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def node_matrix(n):
    if 'matrix' in n:
        m = n['matrix']
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get('translation', [0, 0, 0]); s = n.get('scale', [1, 1, 1]); q = n.get('rotation', [0, 0, 0, 1])
    x, y, z, w = q
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[i][0] * s[0], r[i][1] * s[1], r[i][2] * s[2], t[i]] for i in range(3)] + [[0, 0, 0, 1]]


def quant(vals, n, bits):
    lo = [min(v[c] for v in vals) for c in range(n)]
    hi = [max(v[c] for v in vals) for c in range(n)]
    m = (1 << bits) - 1
    out = bytearray()
    for v in vals:
        for c in range(n):
            r = hi[c] - lo[c] or 1
            out += struct.pack('<H', round((v[c] - lo[c]) / r * m))
    return b64(out), lo, hi


def load_model(src, name):
    g = json.load(open(os.path.join(src, name + '.gltf')))
    bins = [open(os.path.join(src, b['uri']), 'rb').read() for b in g['buffers']]
    prims = []
    mats = []

    def walk(idx, parent):
        n = g['nodes'][idx]
        m = mat_mul(parent, node_matrix(n))
        if 'mesh' in n:
            for p in g['meshes'][n['mesh']]['primitives']:
                prims.append((p, m))
        for c in n.get('children', []):
            walk(c, m)

    I = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
    for r in g['scenes'][g.get('scene', 0)]['nodes']:
        walk(r, I)

    out = []
    for p, m in prims:
        a = p['attributes']
        pos = read_accessor(g, bins, a['POSITION'])
        nrm = read_accessor(g, bins, a['NORMAL'])
        uv = read_accessor(g, bins, a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None
        col = read_accessor(g, bins, a['COLOR_0']) if 'COLOR_0' in a else None
        pos = [tuple(sum(m[r][c] * (v[c] if c < 3 else 1) for c in range(4)) for r in range(3)) for v in pos]
        nn = []
        for v in nrm:
            x, y, z = (sum(m[r][c] * v[c] for c in range(3)) for r in range(3))
            l = math.sqrt(x * x + y * y + z * z) or 1
            nn.append((x / l, y / l, z / l))
        idx = [t[0] for t in read_accessor(g, bins, p['indices'])]
        P, pmin, pmax = quant(pos, 3, 16)
        N = b64(b''.join(struct.pack('<3b', *[max(-127, min(127, round(c * 127))) for c in v]) for v in nn))
        item = {'pos': P, 'pmin': pmin, 'pmax': pmax, 'nrm': N,
                'idx': b64(b''.join(struct.pack('<H', i) for i in idx)), 'count': len(pos)}
        if uv:
            item['uv'], item['umin'], item['umax'] = quant(uv, 2, 16)
        if col:
            # Quaternius spalvose laiko „šešėlį“ (AO) – užtenka vieno kanalo
            item['ao'] = b64(bytes(max(0, min(255, round(c[0] * 255))) for c in col))
        mi = g['materials'][p['material']]
        tex = None
        bc = mi.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        if bc is not None:
            tex = os.path.basename(g['images'][g['textures'][bc['index']]['source']]['uri'])
        item['mat'] = {'tex': tex, 'alpha': mi.get('alphaMode') == 'MASK', 'name': mi.get('name')}
        out.append(item)
    return out


def load_tex(src, f):
    size, fmt = TEX[f]
    im = Image.open(os.path.join(src, f))
    im.thumbnail((size, size), Image.LANCZOS)
    buf = io.BytesIO()
    if fmt == 'JPEG':
        im.convert('RGB').save(buf, 'JPEG', quality=82)
        mime = 'image/jpeg'
    else:
        im.save(buf, 'PNG', optimize=True)
        mime = 'image/png'
    return 'data:%s;base64,%s' % (mime, b64(buf.getvalue()))


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src = sys.argv[1]
    models = {k: load_model(src, v) for k, v in MODELS.items()}
    used = {p['mat']['tex'] for m in models.values() for p in m if p['mat']['tex']}
    missing = used - set(TEX)
    if missing:
        sys.exit('Trūksta tekstūrų nustatymų: %s' % missing)
    textures = {f: load_tex(src, f) for f in sorted(used)}
    data = {'models': models, 'textures': textures}
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out = os.path.join(root, 'js', 'assets3d.js')
    with open(out, 'w') as fh:
        fh.write('/* Sugeneruota: tools/build-assets.py. Modeliai: Quaternius „Stylized Nature MegaKit“, CC0 1.0 (https://quaternius.com). */\n')
        fh.write('window.G = window.G || {};\nG.assets3dData = ')
        json.dump(data, fh, separators=(',', ':'))
        fh.write(';\n')
    print('%s: %.0f KB' % (out, os.path.getsize(out) / 1024))
    for k, m in models.items():
        print('  %-9s %6d viršūnių' % (k, sum(p['count'] for p in m)))


if __name__ == '__main__':
    main()
