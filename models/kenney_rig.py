# Take only the skeleton and a few animations from one Kenney Mini Characters model
# (CC0) and save them as small JS data (models/kenney-rig.js). No meshes, no textures.
# Usage: python3 -I kenney_rig.py character-female-a.glb out.js idle walk sit
import json, struct, sys
src, out, want = sys.argv[1], sys.argv[2], sys.argv[3:]
d = open(src, "rb").read()
L = struct.unpack("<I", d[12:16])[0]; g = json.loads(d[20:20 + L])
bl = struct.unpack("<I", d[20 + L:24 + L])[0]; b = d[28 + L:28 + L + bl]
def acc(i):
    a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]
    c = {5126: "f", 5123: "H", 5121: "B", 5125: "I"}[a["componentType"]]; n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    off = v.get("byteOffset", 0) + a.get("byteOffset", 0); s = struct.calcsize(c); st = v.get("byteStride", s * n)
    return [struct.unpack_from("<" + c * n, b, off + k * st) for k in range(a["count"])]
names = ["root", "leg-left", "leg-right", "torso", "arm-left", "arm-right", "head"]
idx = {nd.get("name"): i for i, nd in enumerate(g["nodes"])}
parent = {}
for i, nd in enumerate(g["nodes"]):
    for c in nd.get("children", []): parent[c] = i
bones = []
for n in names:
    nd = g["nodes"][idx[n]]; p = g["nodes"][parent[idx[n]]]["name"] if parent.get(idx[n]) is not None else None
    bones.append({"name": n, "parent": p if p in names else None, "t": nd.get("translation", [0, 0, 0]), "r": nd.get("rotation", [0, 0, 0, 1])})
r4 = lambda xs: [round(x, 4) for x in xs]
clips = {}
for an in g["animations"]:
    if an["name"] not in want: continue
    tracks = []; dur = 0
    for ch in an["channels"]:
        node = g["nodes"][ch["target"]["node"]].get("name"); path = ch["target"]["path"]
        if node not in names or path == "scale": continue
        s = an["samplers"][ch["sampler"]]
        times = [x[0] for x in acc(s["input"])]; vals = [v for x in acc(s["output"]) for v in x]
        dur = max(dur, times[-1])
        tracks.append({"bone": node, "path": path, "times": r4(times), "values": r4(vals)})
    clips[an["name"]] = {"duration": round(dur, 4), "tracks": tracks}
    print(an["name"], round(dur, 2), "s,", len(tracks), "tracks:", sorted(set((t["bone"], t["path"]) for t in tracks)))
with open(out, "w") as f:
    f.write("// Skeleton and animations (idle, walk, sit) from Kenney Mini Characters 2.0 (www.kenney.nl), CC0 1.0.\n")
    f.write("// Only bones and keyframes, no meshes or textures. Made by models/kenney_rig.py from character-female-a.glb.\n")
    f.write("window.KENNEY_RIG = " + json.dumps({"bones": bones, "clips": clips}, separators=(",", ":")) + ";\n")
import os; print(out, os.path.getsize(out) // 1024, "KB")
