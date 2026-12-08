# Convert chosen KayKit glTF models into one small JS data file (models/kaykit.js).
# Each model is split into "trunk" and "leaf" parts by the texture color under each triangle,
# so the game can paint them with its own colors (and seasons).
# Usage: python3 -I kaykit_convert.py <gltf folder> <out.js> Name1 Name2 ...
import json, struct, sys, os
from PIL import Image

src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
tex = Image.open(os.path.join(src, "forest_texture.png")).convert("RGB")
TW, TH = tex.size

def read(g, binf, acc_i):
    a = g["accessors"][acc_i]; v = g["bufferViews"][a["bufferView"]]
    comp = {5126: "f", 5123: "H", 5125: "I", 5121: "B"}[a["componentType"]]
    n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    size = struct.calcsize(comp)
    stride = v.get("byteStride", size * n)
    return [struct.unpack_from("<" + comp * n, binf, off + i * stride) for i in range(a["count"])]

def kind(rgb):
    r, g, b = rgb
    return "leaf" if g > r and g >= b else "trunk"

result = {}
for name in names:
    g = json.load(open(os.path.join(src, name + ".gltf")))
    binf = open(os.path.join(src, g["buffers"][0]["uri"]), "rb").read()
    parts = {"trunk": {"p": [], "n": [], "i": [], "map": {}}, "leaf": {"p": [], "n": [], "i": [], "map": {}}}
    allp = []
    for mesh in g["meshes"]:
        for prim in mesh["primitives"]:
            P = read(g, binf, prim["attributes"]["POSITION"])
            N = read(g, binf, prim["attributes"]["NORMAL"])
            U = read(g, binf, prim["attributes"]["TEXCOORD_0"])
            I = [x[0] for x in read(g, binf, prim["indices"])]
            allp += P
            for t in range(0, len(I), 3):
                tri = I[t:t + 3]
                u = sum(U[k][0] for k in tri) / 3; v = sum(U[k][1] for k in tri) / 3
                px = tex.getpixel((min(TW - 1, max(0, int((u % 1) * TW))), min(TH - 1, max(0, int((v % 1) * TH)))))
                part = parts[kind(px)]
                for k in tri:
                    if k not in part["map"]:
                        part["map"][k] = len(part["p"]) // 3
                        part["p"] += P[k]; part["n"] += N[k]
                    part["i"].append(part["map"][k])
    # Normalize: base at y=0, centered, height 1.
    ys = [p[1] for p in allp]; xs = [p[0] for p in allp]; zs = [p[2] for p in allp]
    y0, h = min(ys), max(ys) - min(ys); cx = (min(xs) + max(xs)) / 2; cz = (min(zs) + max(zs)) / 2
    entry = {}
    for key, part in parts.items():
        if not part["i"]:
            continue
        p = part["p"]
        for j in range(0, len(p), 3):
            p[j] = round((p[j] - cx) / h, 4); p[j + 1] = round((p[j + 1] - y0) / h, 4); p[j + 2] = round((p[j + 2] - cz) / h, 4)
        entry[key] = {"p": p, "n": [round(x, 3) for x in part["n"]], "i": part["i"]}
        print(name, key, len(part["i"]) // 3, "triangles")
    result[name] = entry

with open(out, "w") as f:
    f.write("// Tree and rock shapes from the KayKit Forest Nature Pack 1.0 by Kay Lousberg\n")
    f.write("// (www.kaylousberg.com), CC0 1.0. Converted by models/kaykit_convert.py:\n")
    f.write("// split into trunk and leaf parts, base at y = 0, height 1. Colors come from the game.\n")
    f.write("window.KAYKIT = " + json.dumps(result, separators=(",", ":")) + ";\n")
print(out, os.path.getsize(out) // 1024, "KB")
