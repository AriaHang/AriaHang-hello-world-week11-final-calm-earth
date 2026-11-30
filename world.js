// Calm Earth — 3D version (v2)
// Online: a friend can join from their own computer or phone (see online.js).
// v2.1: a "together stone" wonder, calling your friend, an arrow that points
// to your friend, and flying to your friend when they call (limited).
// A small earth. Two travelers walk on its surface.
// When they walk close together, flowers grow between them, and stay.
// Click or press Space to switch between the whole earth and a close view.
//
// Placeholder world: continent shapes, trees and colors are made in code
// (with AI help). They will be replaced or improved later.

/* global THREE */

// ---------------------------------------------------------------------
// 1. Basic setup: renderer, scene, camera, light
// ---------------------------------------------------------------------

const canvas = document.getElementById("world");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);

scene.add(new THREE.HemisphereLight(0xd6ecf5, 0x2f3d33, 0.6));
const sun = new THREE.DirectionalLight(0xfff0d0, 1.0);
scene.add(sun);

const extraCameras = []; // other cameras that follow the window size (the room camera)
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  extraCameras.forEach((c) => { c.aspect = w / h; c.updateProjectionMatrix(); });
}
window.addEventListener("resize", resize);
resize();

const R = 10; // planet radius in world units
// People are small compared with houses and trees. Walking, "together",
// flowers, stones and the close camera all scale with this one number.
const PEOPLE = 0.55;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------
// 2. The real earth: where is land, how high, and what kind of land?
// The land map comes from Natural Earth (see earth-data.js). Mountains,
// deserts, forests and snow are placed roughly where they really are.
// ---------------------------------------------------------------------

function fromLatLon(lat, lon) {
  const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
}
function toLatLon(n) {
  return { lat: Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) * 180 / Math.PI, lon: Math.atan2(-n.z, n.x) * 180 / Math.PI };
}

// Decode the land map once: 720 x 360 bytes -> distance to the coast in degrees.
const LAND = (() => {
  const L = window.EARTH_LAND, bin = atob(L.data), arr = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = L.min + (bin.charCodeAt(i) / 255) * (L.max - L.min);
  return { w: L.w, h: L.h, d: arr };
})();
function coastDistance(lat, lon) { // smooth (bilinear) lookup, wraps around the 180° line
  const x = (lon + 180) * 2 - 0.5, y = (90 - lat) * 2 - 0.5;
  const x0 = Math.floor(x), y0 = Math.max(0, Math.min(LAND.h - 2, Math.floor(y)));
  const fx = x - x0, fy = THREE.MathUtils.clamp(y - y0, 0, 1);
  const at = (xx, yy) => LAND.d[yy * LAND.w + ((xx % LAND.w) + LAND.w) % LAND.w];
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bot = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bot * fy;
}

// Places with a strong look: [lat, lon, radius in degrees, strength].
const MOUNTAINS = [
  [32, 86, 11, 1], [36, 76, 5, 0.9], [46, 10, 2.6, 0.75], [42.5, 44, 2.8, 0.6], [31.5, -6, 3, 0.5],
  [10, 39, 4, 0.55], [61, 60, 3.5, 0.35], [64, 14, 4, 0.45], [-26, 148, 3.5, 0.35], [43, 1, 1.6, 0.45],
  [48, -116, 6, 0.75], [40, -108, 6, 0.7], [56, -126, 6, 0.6], [62, -145, 5, 0.6], [22, -103, 4, 0.5],
  [-4, -78, 4, 0.75], [-16, -70, 5, 0.9], [-28, -69, 4, 0.8], [-40, -71, 3.5, 0.6], [-49, -73, 3, 0.5],
  [-44, 170, 2.5, 0.5], [36, 138, 2, 0.45], [44, 82, 4, 0.55], [38, 70, 4, 0.7],
];
const DESERTS = [
  [23, 10, 13], [21, 28, 9], [23, 47, 8], [-25, 131, 10], [42, 104, 7], [-23, 21, 5],
  [-23, -69, 3], [33, -112, 5], [27, 71, 4], [39, 83, 5], [31, 57, 5],
];
const LAKES = [[42, 51, 3.2], [45, -85, 2.4], [53, 108, 1.8], [-1, 33, 1.6], [46, 61, 1.2]];
const PLACE_V = (list) => list.map(([lat, lon, r, s]) => ({ dir: fromLatLon(lat, lon), r: THREE.MathUtils.degToRad(r), s: s === undefined ? 1 : s }));
const MOUNT_V = PLACE_V(MOUNTAINS), DESERT_V = PLACE_V(DESERTS), LAKE_V = PLACE_V(LAKES);
function strengthAt(n, list) {
  let best = 0;
  for (const p of list) { const k = 1 - n.angleTo(p.dir) / p.r; if (k > 0) best = Math.max(best, k * p.s); }
  return best;
}

// Small 3D value noise, so coasts, hills and colors are not too perfect.
function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const lerp = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
function fbm(n, f = 3) {
  return 0.6 * noise3(n.x * f, n.y * f, n.z * f) + 0.3 * noise3(n.x * f * 2.3, n.y * f * 2.3, n.z * f * 2.3)
    + 0.1 * noise3(n.x * f * 5.1, n.y * f * 5.1, n.z * f * 5.1);
}

function continentName(lat, lon) {
  if (lat < -58) return "Antarctica";
  if (lat > 58 && lon > -75 && lon < -10) return "Greenland";
  if (lon >= -170 && lon <= -50 && lat > 8) return "North America";
  if (lon >= -95 && lon <= -30 && lat <= 13) return "South America";
  if (lat > 35 && lon > -30 && lon < 45 && !(lat < 42 && lon > 26)) return "Europe";
  if (lat <= 37.5 && lat > -36 && lon > -20 && lon < 52 && !(lat > 12 && lon > 34)) return "Africa";
  if (lat < -9 && lon > 110) return "Oceania";
  if (lat < 0 && lon < -100) return "Oceania";
  return "Asia";
}

// Everything about the land at direction n (a unit vector from the center).
// biome: snow, taiga, forest, meadow, jungle, savanna, desert, mountain
function landAt(n) {
  const { lat, lon } = toLatLon(n);
  let coast = coastDistance(lat, lon) + (fbm(n, 9) - 0.5) * 0.9; // degrees from the coast
  const lake = strengthAt(n, LAKE_V);
  if (lake > 0) coast = Math.min(coast, -lake * 3 + 0.2);         // a few big lakes
  const land = coast > 0;
  const value = coast / 6;                                         // 0 at the coast, 1 = far inland
  const mount = land ? Math.min(1, strengthAt(n, MOUNT_V) * (0.75 + fbm(n, 14) * 0.5)) : 0;
  const alat = Math.abs(lat);
  let biome;
  const dry = strengthAt(n, DESERT_V) + (fbm(n, 5) - 0.5) * 0.5;
  if (lat < -58 || alat > 70 || (lat > 59 && lon > -75 && lon < -10)) biome = "snow";
  else if (mount > 0.55) biome = "mountain";
  else if (dry > 0.25) biome = "desert";
  else if (alat < 11) biome = "jungle";
  else if (alat < 22) biome = "savanna";
  else if (alat > 52) biome = "taiga";
  else biome = fbm(n, 6) > 0.5 ? "forest" : "meadow";
  return { land, value, coast, mount, biome, name: continentName(lat, lon) };
}

function surfaceRadius(n) { // how far the ground is from the center
  const info = landAt(n);
  if (!info.land) return R - 0.04 - Math.min(-info.coast / 4, 1) * 0.5; // shallow near the coast
  // Land rises slowly from the beach, so coasts are gentle slopes, not cliffs.
  const rise = THREE.MathUtils.smoothstep(info.coast, 0, 2.2);
  const hills = Math.max((fbm(n, 11) - 0.4) * 0.12, 0) * rise;
  return R + 0.03 + rise * 0.15 + Math.min(info.value, 1) * 0.08 + hills + info.mount * 1.25;
}

// ---------------------------------------------------------------------
// 3. Build the planet: land, water, air glow, stars
// ---------------------------------------------------------------------

const C = (h) => new THREE.Color(h);
const COLORS = {
  meadow: [C("#a6cf7d"), C("#93c26f")], forest: [C("#6ea865"), C("#5f9a5b")],
  taiga: [C("#5f8f6a"), C("#527f5e")], jungle: [C("#4f9a55"), C("#438a4b")],
  savanna: [C("#c9c27a"), C("#b9b56c")], desert: [C("#e8c98d"), C("#dcb877")],
  snow: [C("#f2f6f7"), C("#e0eaee")], mountain: [C("#9a9184"), C("#8a8276")],
  sand: C("#efdcaa"), rockSnow: C("#f4f7f8"),
  shallow: C("#7fd0d6"), deep: C("#2f6f95"),
};

function buildPlanet() {
  const geo = new THREE.IcosahedronGeometry(R, 72); // r128: detail = segments per edge
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    v.multiplyScalar(surfaceRadius(v));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const center = a.clone().add(b).add(c).normalize();
    const info = landAt(center);
    if (!info.land) {
      col.copy(COLORS.deep).lerp(COLORS.shallow, Math.max(0, 1 + info.coast / 5));
    } else if (info.coast < 0.55 && info.biome !== "snow" && info.mount < 0.3) {
      col.copy(COLORS.sand);                                              // beach
    } else if (info.mount > 0.78) {
      col.copy(COLORS.rockSnow);                                          // snowy peak
    } else {
      const pair = COLORS[info.biome];
      col.copy(fbm(center, 18) > 0.5 ? pair[0] : pair[1]);
      if (info.mount > 0.3 && info.biome !== "mountain") col.lerp(COLORS.mountain[0], (info.mount - 0.3) * 1.6);
    }
    for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

  // Water: see-through, so shallow water near coasts looks lighter. It moves a little.
  const waterMat = new THREE.MeshPhongMaterial({
    color: "#3f93b8", transparent: true, opacity: 0.72, shininess: 80, specular: "#cfefff", flatShading: true,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.time = waterTime;
    shader.vertexShader = "uniform float time;\n" + shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n  float wv = sin(position.x * 2.1 + time * 0.9) * sin(position.z * 1.7 + time * 0.7) + sin(position.y * 2.6 - time * 0.6);\n  transformed += normalize(position) * wv * 0.025;");
  };
  scene.add(new THREE.Mesh(new THREE.IcosahedronGeometry(R, 40), waterMat));

  // A soft glow of air around the planet: brighter at the edge, clear in the middle.
  glow = new THREE.Mesh(new THREE.SphereGeometry(R * 1.09, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { glowColor: { value: new THREE.Color("#7ccfff") }, strength: { value: 1 } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 glowColor; uniform float strength; varying vec3 vN; varying vec3 vV; void main(){ float rim = 1.0 - max(dot(vN, vV), 0.0); gl_FragColor = vec4(glowColor, pow(rim, 3.5) * 0.85 * strength); }",
  }));
  scene.add(glow);
}
const waterTime = { value: 0 };
let glow = null;
buildPlanet();

// Stars far away (seen in the whole-earth view).
const stars = (() => {
  const rand = seededRandom(7), pts = [];
  for (let i = 0; i < 900; i++) { const d = randomDir(rand); pts.push(d.x * 160, d.y * 160, d.z * 160); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ color: "#dfefff", size: 0.6, transparent: true, opacity: 0.7, depthWrite: false }));
  scene.add(s); return s;
})();

// ---------------------------------------------------------------------
// 3b. Things on the earth: trees, rocks, villages, lighthouses, clouds,
// and small animals. Placed with a "seeded" random, so every computer
// gets the same world. Generic shapes only: no country symbols.
// ---------------------------------------------------------------------

// A "seeded" random: the same numbers on every computer.
function seededRandom(seed) {
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const worldRandom = seededRandom(2026);

// A random point on the planet, uniformly spread.
function randomDir(rand = Math.random) {
  const u = rand() * 2 - 1, t = rand() * Math.PI * 2, s = Math.sqrt(1 - u * u);
  return new THREE.Vector3(s * Math.cos(t), u, s * Math.sin(t));
}

// Put an object on the surface at direction n, standing upright.
const tmpQ = new THREE.Quaternion();
function placeOnSurface(matrix, n, lift, scale, yaw) {
  const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, n);
  tmpQ.setFromAxisAngle(Y_AXIS, yaw);
  q.multiply(tmpQ);
  const p = n.clone().multiplyScalar(surfaceRadius(n) + lift);
  const sc = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : scale;
  matrix.compose(p, q, sc);
}

// Find a random spot that passes a test (seeded).
function findSpot(test, tries = 400) {
  for (let i = 0; i < tries; i++) {
    const n = randomDir(worldRandom);
    const info = landAt(n);
    if (test(info, n)) return { n, info };
  }
  return null;
}

// Each "part" is one instanced mesh: geometry, color, how it sits on the item.
function instanced(geo, color, max, opts = {}) {
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}
function addInstance(mesh, base, offsetMatrix, color) {
  const i = mesh.count++;
  mesh.setMatrixAt(i, offsetMatrix ? base.clone().multiply(offsetMatrix) : base);
  if (color) mesh.setColorAt(i, color);
}
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

function buildThings() {
  const m = new THREE.Matrix4();
  const trunk = instanced(new THREE.CylinderGeometry(0.045, 0.06, 0.32, 5), "#8a6a4a", 2600);
  const cone = instanced(new THREE.ConeGeometry(0.24, 0.62, 6), "#4f8f5a", 2400);           // pines
  const ball = instanced(new THREE.IcosahedronGeometry(0.27, 0), "#ffffff", 2400);         // round trees (colored)
  const flat = instanced(new THREE.CylinderGeometry(0.34, 0.26, 0.12, 7), "#7f9a4e", 200); // savanna trees
  const cactus = instanced(new THREE.CylinderGeometry(0.07, 0.085, 0.5, 6), "#7fa65e", 260);
  const rock = instanced(new THREE.DodecahedronGeometry(0.18, 0), "#ffffff", 700);
  // Prepare color buffers while count is full size (needed in r128).
  [ball, rock].forEach((mesh) => { mesh.count = mesh.instanceMatrix.count; for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, C("#ffffff")); mesh.count = 0; });

  const plan = [ // biome, how many, what grows there
    ["taiga", 380, "pine"], ["forest", 340, "round"], ["jungle", 420, "jungle"], ["meadow", 110, "round"],
    ["savanna", 170, "flat"], ["desert", 230, "cactus"], ["snow", 160, "snowpine"], ["mountain", 140, "pine"],
  ];
  const greens = [C("#5e9e58"), C("#6fae5f"), C("#4f8f4f"), C("#88b860")];
  const jungleGreens = [C("#3f8a4a"), C("#357a40"), C("#4a9a50")];
  for (const [biome, count, kind] of plan) {
    for (let k = 0; k < count; k++) {
      const spot = findSpot((info) => info.land && info.biome === biome && info.coast > 0.6 && info.mount < 0.8, 60);
      if (!spot) continue;
      const s = (kind === "jungle" ? 0.48 : 0.34) + worldRandom() * 0.24;
      placeOnSurface(m, spot.n, -0.02, s, worldRandom() * 6.28);
      if (kind === "pine" || kind === "snowpine") {
        addInstance(trunk, m, T(0, 0.14, 0));
        addInstance(cone, m, T(0, 0.5, 0));
        if (worldRandom() < 0.7) addInstance(cone, m, T(0, 0.78, 0).multiply(new THREE.Matrix4().makeScale(0.72, 0.7, 0.72))); // a second tier
      } else if (kind === "round" || kind === "jungle") {
        addInstance(trunk, m, T(0, 0.14, 0));
        const list = kind === "jungle" ? jungleGreens : greens;
        const col = list[Math.floor(worldRandom() * list.length)];
        addInstance(ball, m, T(0, 0.5, 0), col);
        if (worldRandom() < 0.5) addInstance(ball, m, T(0.12, 0.66, 0.04).multiply(new THREE.Matrix4().makeScale(0.6, 0.6, 0.6)), col); // a smaller top
      } else if (kind === "flat") {
        addInstance(trunk, m, T(0, 0.16, 0));
        addInstance(flat, m, T(0, 0.36, 0));
      } else if (kind === "cactus") {
        addInstance(cactus, m, T(0, 0.22, 0));
      }
    }
  }
  // Snowy pines get a white top (a second cone mesh would cost more; tint the whole pine mesh per biome instead).
  // Rocks: grey in mountains and deserts, a few everywhere else.
  const rockCols = [C("#9a948a"), C("#b3aca0"), C("#8a8579")];
  for (let k = 0; k < 480; k++) {
    const spot = findSpot((info) => info.land && (info.biome === "mountain" || info.biome === "desert" || info.biome === "snow" || worldRandom() < 0.04), 30);
    if (!spot) continue;
    const s = 0.25 + worldRandom() * 0.5;
    placeOnSurface(m, spot.n, -0.04, new THREE.Vector3(s, s * 0.6, s), worldRandom() * 6.28);
    addInstance(rock, m, null, rockCols[Math.floor(worldRandom() * rockCols.length)]);
  }

  // Villages: small groups of houses in green places.
  // A house: walls, a two-sided roof, a door, two lit windows, a chimney.
  const roofGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.38, 3);
  roofGeo.rotateZ(Math.PI / 2); roofGeo.rotateX(-Math.PI / 2); roofGeo.scale(1, 0.72, 1.12);
  const wall = instanced(new THREE.BoxGeometry(0.32, 0.22, 0.28), "#ffffff", 400);
  const roof = instanced(roofGeo, "#ffffff", 400);
  const door = instanced(new THREE.BoxGeometry(0.07, 0.13, 0.012), "#6b4a34", 400);
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.055, 0.012), new THREE.MeshBasicMaterial({ color: "#ffe6a6" }), 800);
  win.count = 0; scene.add(win);
  const chim = instanced(new THREE.BoxGeometry(0.05, 0.12, 0.05), "#9b6d5a", 400);
  [wall, roof].forEach((mesh) => { mesh.count = 400; for (let i = 0; i < 400; i++) mesh.setColorAt(i, C("#ffffff")); mesh.count = 0; });
  const wallCols = [C("#f3ede1"), C("#efe2c8"), C("#e9d6c4"), C("#f6f1ea"), C("#dfe7e3")];
  const roofCols = [C("#c86f5a"), C("#8a5a48"), C("#5e7f9a"), C("#7d8a5a"), C("#b88a4e")];
  const villages = [], houses = [];
  // Villages per continent (so every continent has some), plus one near the start.
  const QUOTA = [["Europe", 6], ["Asia", 10], ["Africa", 7], ["North America", 7], ["South America", 6], ["Oceania", 4]];
  const homeLike = (info) => info.land && (info.biome === "meadow" || info.biome === "forest" || info.biome === "savanna" || info.biome === "taiga" || info.biome === "jungle") && info.coast > 0.8 && info.mount < 0.3;
  const wanted = [{ near: fromLatLon(49.2, 11.2) }];
  QUOTA.forEach(([name, k]) => { for (let i = 0; i < k; i++) wanted.push({ name }); });
  for (const w of wanted) {
    let spot = null;
    if (w.near) { // the home village: a spot close to where the travelers start
      for (let t = 0; t < 400 && !spot; t++) {
        const n = w.near.clone().applyAxisAngle(randomDir(worldRandom), worldRandom() * 0.06).normalize();
        const info = landAt(n);
        if (homeLike(info)) spot = { n, info };
      }
    } else {
      spot = findSpot((info) => homeLike(info) && info.name === w.name, 3000);
    }
    if (!spot) continue;
    villages.push(spot.n);
    const count = 2 + Math.floor(worldRandom() * 3);
    for (let h = 0; h < count; h++) {
      const side = randomDir(worldRandom).cross(spot.n).normalize();
      const at = spot.n.clone().applyAxisAngle(side, (0.45 + worldRandom() * 0.75) / R).normalize();
      if (!landAt(at).land) continue;
      const yaw = worldRandom() * 6.28, sc = 1.25 + worldRandom() * 0.25;
      placeOnSurface(m, at, -0.02, sc, yaw);
      addInstance(wall, m, T(0, 0.11, 0), wallCols[Math.floor(worldRandom() * wallCols.length)]);
      addInstance(roof, m, T(0, 0.3, 0), roofCols[Math.floor(worldRandom() * roofCols.length)]);
      addInstance(door, m, T(0, 0.065, 0.141));
      addInstance(win, m, T(-0.095, 0.13, 0.141)); addInstance(win, m, T(0.095, 0.13, 0.141));
      addInstance(chim, m, T(0.09, 0.38, -0.05));
      houses.push({ dir: at, yaw, scale: sc, name: landAt(at).name, biome: landAt(at).biome });
    }
  }

  // Lighthouses on some coasts, with a light that slowly blinks.
  const tower = instanced(new THREE.CylinderGeometry(0.07, 0.1, 0.55, 8), "#f4f1ea", 30);
  const band = instanced(new THREE.CylinderGeometry(0.085, 0.09, 0.1, 8), "#c8524a", 30);
  const lampMat = new THREE.MeshBasicMaterial({ color: "#ffe9a8", transparent: true, opacity: 1 });
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), lampMat, 30);
  lamp.count = 0; scene.add(lamp);
  for (let k = 0; k < 24; k++) {
    const spot = findSpot((info) => info.land && info.coast > 0.15 && info.coast < 0.7 && info.biome !== "snow" && info.mount < 0.2, 300);
    if (!spot) continue;
    placeOnSurface(m, spot.n, -0.02, 1, 0);
    addInstance(tower, m, T(0, 0.27, 0));
    addInstance(band, m, T(0, 0.33, 0));
    addInstance(lamp, m, T(0, 0.6, 0));
  }

  [trunk, cone, ball, flat, cactus, rock, wall, roof, door, win, chim, tower, band, lamp].forEach((mesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  // Soft clouds drifting around the planet.
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true, transparent: true });
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + worldRandom() * 0.25, 0), cloudMat);
      puff.position.set(j * 0.45 - 0.45, worldRandom() * 0.15, worldRandom() * 0.2);
      c.add(puff);
    }
    const n = randomDir(worldRandom);
    c.position.copy(n.multiplyScalar(R + 3.2 + worldRandom()));
    c.lookAt(0, 0, 0);
    clouds.add(c);
  }
  scene.add(clouds);
  return { clouds, cloudMat, lampMat, villages, houses };
}
const { clouds, cloudMat, lampMat, villages, houses } = buildThings();

// Small animals that wander (sheep in meadows, deer in forests) and birds
// that circle in the sky. They are only for the feel of the world, so each
// computer moves its own (they may differ a little online).
const animals = (() => {
  const list = [];
  const sheepBody = instanced(new THREE.IcosahedronGeometry(0.07, 0), "#f5f3ee", 90);
  const sheepHead = instanced(new THREE.IcosahedronGeometry(0.035, 0), "#4a4440", 90);
  const deerBody = instanced(new THREE.BoxGeometry(0.06, 0.065, 0.15), "#a0703f", 50);
  const deerHead = instanced(new THREE.BoxGeometry(0.045, 0.075, 0.05), "#8c5f34", 50);
  const add = (kind, biomes, count, body, head) => {
    for (let k = 0; k < count; k++) {
      const spot = findSpot((info) => info.land && biomes.includes(info.biome) && info.coast > 0.8 && info.mount < 0.4, 200);
      if (!spot) continue;
      list.push({ kind, dir: spot.n.clone(), head: worldRandom() * 6.28, biomes, body, headMesh: head, i: body.count++ , pause: 0 });
      head.count++;
    }
  };
  add("sheep", ["meadow", "savanna"], 80, sheepBody, sheepHead);
  add("deer", ["forest", "taiga"], 45, deerBody, deerHead);

  const birdMat = new THREE.MeshBasicMaterial({ color: "#f4f1ea", side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.06), new THREE.Vector3(-0.22, 0.04, -0.04), new THREE.Vector3(0, 0, -0.02),
    new THREE.Vector3(0, 0, 0.06), new THREE.Vector3(0, 0, -0.02), new THREE.Vector3(0.22, 0.04, -0.04)]);
  wingGeo.computeVertexNormals();
  const flocks = [];
  for (let f = 0; f < 8; f++) {
    const center = randomDir(worldRandom), birds = [];
    for (let b = 0; b < 5; b++) { const bird = new THREE.Mesh(wingGeo, birdMat); scene.add(bird); birds.push(bird); }
    flocks.push({ center, axis: randomDir(worldRandom).cross(center).normalize(), speed: 0.05 + worldRandom() * 0.05, birds, phase: worldRandom() * 6 });
  }
  return { list, meshes: [sheepBody, sheepHead, deerBody, deerHead], flocks };
})();

const am = new THREE.Matrix4();
function updateAnimals(dt) {
  for (const a of animals.list) {
    if (a.pause > 0) { a.pause -= dt; }
    else {
      a.head += (Math.random() - 0.5) * dt * 2.2;
      const n = a.dir;
      const east = new THREE.Vector3().crossVectors(Y_AXIS, n).normalize();
      if (east.lengthSq() < 0.1) east.set(1, 0, 0);
      const north = new THREE.Vector3().crossVectors(n, east);
      const fwd = east.clone().multiplyScalar(Math.cos(a.head)).addScaledVector(north, Math.sin(a.head));
      const axis = new THREE.Vector3().crossVectors(n, fwd).normalize();
      const next = n.clone().applyAxisAngle(axis, (a.kind === "deer" ? 0.22 : 0.1) * dt / R).normalize();
      const info = landAt(next);
      if (info.land && a.biomes.includes(info.biome) && info.coast > 0.5) a.dir.copy(next);
      else a.head += Math.PI * (0.5 + Math.random() * 0.5);
      if (Math.random() < dt * 0.15) a.pause = 1 + Math.random() * 3; // stop to eat grass
      a.fwd = fwd;
    }
    const n = a.dir, fwd = (a.fwd || new THREE.Vector3(1, 0, 0)).clone().addScaledVector(n, -(a.fwd ? a.fwd.dot(n) : 0)).normalize();
    const side = new THREE.Vector3().crossVectors(n, fwd).normalize();
    const p = n.clone().multiplyScalar(surfaceRadius(n));
    const basis = new THREE.Matrix4().makeBasis(side, n, fwd).setPosition(p);
    const bob = a.pause > 0 ? 0 : Math.abs(Math.sin(clock * 10 + a.i)) * 0.015;
    if (a.kind === "sheep") {
      a.body.setMatrixAt(a.i, basis.clone().multiply(T(0, 0.07 + bob, 0)).multiply(new THREE.Matrix4().makeScale(1, 0.85, 1.25)));
      a.headMesh.setMatrixAt(a.i, basis.clone().multiply(T(0, 0.08 + bob - (a.pause > 0 ? 0.03 : 0), 0.09)));
    } else {
      a.body.setMatrixAt(a.i, basis.clone().multiply(T(0, 0.12 + bob, 0)));
      a.headMesh.setMatrixAt(a.i, basis.clone().multiply(T(0, 0.18 + bob - (a.pause > 0 ? 0.05 : 0), 0.085)));
    }
  }
  animals.meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });

  // Birds: fly in a small loop high above, flapping.
  for (const f of animals.flocks) {
    f.phase += dt * f.speed;
    f.birds.forEach((bird, k) => {
      const ang = f.phase - k * 0.012;
      const dir = f.center.clone().applyAxisAngle(f.axis, ang * 3).normalize();
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.008;
      const side = new THREE.Vector3().crossVectors(dir, f.axis).normalize();
      dir.addScaledVector(f.axis, off).normalize();
      bird.position.copy(dir).multiplyScalar(R + 2.1 + Math.sin(clock + k) * 0.05);
      const fwd = side.clone().negate();
      bird.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(dir, fwd), dir, fwd));
      bird.scale.set(1, 1 + Math.sin(clock * 12 + k) * 0.8, 1);
    });
  }
  lampMat.opacity = 0.55 + 0.45 * Math.sin(clock * 2.2); // lighthouses blink slowly
}

// ---------------------------------------------------------------------
// 4. The two travelers
// ---------------------------------------------------------------------

function makeLabel(text, color) { // a number that always faces the camera
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = color; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffffff"; g.font = "bold 34px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 32, 34);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), sizeAttenuation: false, depthTest: false }));
  sprite.scale.set(0.035, 0.035, 1);
  sprite.renderOrder = 10;
  return sprite;
}

function makeTraveler(name, color, startDir, keys) {
  const body = new THREE.Group();
  const cloth = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const dark = new THREE.MeshLambertMaterial({ color: "#3b3a3f", flatShading: true });
  const skin = new THREE.MeshLambertMaterial({ color: "#f2d7bf" });
  const bag = new THREE.MeshLambertMaterial({ color: "#a07850", flatShading: true });
  const limb = (geo, mat, x, y, pivotY) => { // a limb that swings around its top
    const pivot = new THREE.Group(); pivot.position.set(x, pivotY, 0);
    const m = new THREE.Mesh(geo, mat); m.position.y = y - pivotY; pivot.add(m); body.add(pivot); return pivot;
  };
  const legL = limb(new THREE.CylinderGeometry(0.055, 0.05, 0.24, 6), dark, -0.075, 0.12, 0.24);
  const legR = limb(new THREE.CylinderGeometry(0.055, 0.05, 0.24, 6), dark, 0.075, 0.12, 0.24);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.34, 10), cloth);
  torso.position.y = 0.4;
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cloth);
  hips.position.y = 0.24;
  const armL = limb(new THREE.CylinderGeometry(0.045, 0.04, 0.27, 6), cloth, -0.2, 0.42, 0.54);
  const armR = limb(new THREE.CylinderGeometry(0.045, 0.04, 0.27, 6), cloth, 0.2, 0.42, 0.54);
  armL.rotation.z = -0.12; armR.rotation.z = 0.12;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skin);
  head.position.y = 0.72;
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cloth);
  hat.position.y = 0.74;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshLambertMaterial({ color: "#f4f1ea" }));
  pom.position.y = 0.9;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.11), bag);
  pack.position.set(0, 0.42, -0.19);
  body.add(torso, hips, head, hat, pom, pack);
  body.userData.limbs = { legL, legR, armL, armR };
  body.scale.setScalar(PEOPLE);
  const label = makeLabel(name, color);
  label.position.y = 1.0 * PEOPLE + 0.22;
  const holder = new THREE.Group(); // the label is outside the scaled body, so it keeps its size
  // A soft circle on the ground in the traveler's color, drawn on top of
  // everything, so you can find yourself even under trees.
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.23, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthTest: false, side: THREE.DoubleSide }));
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.02;
  spot.renderOrder = 9;
  holder.add(body, label, spot);
  holder.userData = { label, spot };
  scene.add(holder);
  return { name, color, body: holder, limbs: body.userData.limbs, dir: startDir.clone().normalize(), face: new THREE.Vector3(), keys, moving: false, start: startDir.clone().normalize() };
}

const travelers = [
  makeTraveler("1", "#3d6f8f", fromLatLon(48, 8), { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" }),
  makeTraveler("2", "#b0556a", fromLatLon(48, 14), { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }),
];

// ---------------------------------------------------------------------
// 5. Keyboard
// ---------------------------------------------------------------------

const held = new Set();
const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "BUTTON" && (e.code === "Space" || e.code === "Enter")) return; // let buttons work
  startSound();
  if (GAME_KEYS.includes(e.code)) { held.add(e.code); e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === "Space") toggleView();
  if (e.code === "KeyE") callKey(net.mode === "local" ? 0 : net.me);
  if (e.code === "Enter") callKey(net.mode === "local" ? 1 : net.me);
  if (e.code === "KeyR") startOver();
  if (e.code === "KeyM") toggleSound();
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => held.clear()); // edge case: no "stuck" keys

// ---------------------------------------------------------------------
// 6. Walking on a sphere
// Up/down/left/right follow the screen, so "up" always means "away
// from me on the screen", in both the far and the close view.
// ---------------------------------------------------------------------

const SPEED = 0.9; // world units per second (slow and calm; small people, so a continent takes longer)
const camRight = new THREE.Vector3(), camUp = new THREE.Vector3();

// Who controls which traveler:
//  "local"  = both on this computer (1: WASD, 2: arrows)
//  "host"   = I am traveler 1, a friend online is traveler 2
//  "guest"  = I joined a friend online, I am traveler 2
const net = { mode: "local", me: 0 };
const BOTH_KEYS = { up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"] };

function isRemote(t) { // a traveler moved by the other computer
  return net.mode !== "local" && travelers.indexOf(t) !== net.me;
}
function keyDown(t, dirName) {
  if (net.mode === "local") return held.has(t.keys[dirName]);
  return BOTH_KEYS[dirName].some((k) => held.has(k)); // online: either set of keys
}

function walk(t, dt) {
  if (isRemote(t)) { followRemote(t, dt); return; }
  if (t.flight) { fly(t); return; } // flying to a friend
  let x = 0, y = 0;
  if (keyDown(t, "left")) x -= 1;
  if (keyDown(t, "right")) x += 1;
  if (keyDown(t, "up")) y += 1;
  if (keyDown(t, "down")) y -= 1;
  if (t.input && performance.now() - t.input.time < 300) { x += t.input.x; y += t.input.y; } // touch joystick
  const len = Math.hypot(x, y);
  t.moving = false;
  if (len < 0.1) return;
  if (len > 1) { x /= len; y /= len; }

  const n = t.dir;
  // Screen directions, flattened onto the ground under the traveler.
  const right = camRight.clone().addScaledVector(n, -camRight.dot(n)).normalize();
  const fwd = camUp.clone().addScaledVector(n, -camUp.dot(n)).normalize();
  const move = right.multiplyScalar(x).addScaledVector(fwd, y);
  const axis = new THREE.Vector3().crossVectors(n, move).normalize();
  const next = n.clone().applyAxisAngle(axis, (SPEED * Math.min(len, 1) * dt) / R).normalize();
  if (landAt(next).value < 0.06) return; // the sea (and the beach edge) stops you, for now
  t.dir.copy(next);
  t.face.copy(move).normalize();
  t.moving = true;
}

// The other computer tells us where its traveler is (about 15 times a
// second). In between, we glide toward that spot so it looks smooth.
function followRemote(t, dt) {
  if (!t.target) { t.moving = false; return; }
  const k = 1 - Math.exp(-dt * 12);
  const before = t.dir.clone();
  t.dir.lerp(t.target, k).normalize();
  if (t.targetFace) t.face.copy(t.targetFace);
  t.moving = t.remoteMoving && performance.now() - t.lastHeard < 500;
  if (before.angleTo(t.dir) < 1e-5 && !t.remoteMoving) t.moving = false;
}

// Two travelers should not stand inside each other: push them apart gently.
const PERSONAL = 0.55 * PEOPLE;
function keepApart() {
  if (net.mode !== "local") return; // online: each computer moves only its own traveler
  const [a, b] = travelers;
  const d = distOnPlanet(a.dir, b.dir);
  if (d >= PERSONAL || d < 1e-6) return;
  const axis = new THREE.Vector3().crossVectors(a.dir, b.dir).normalize();
  const push = (PERSONAL - d) / 2 / R;
  const na = a.dir.clone().applyAxisAngle(axis, -push), nb = b.dir.clone().applyAxisAngle(axis, push);
  if (landAt(na).value >= 0.06) a.dir.copy(na);
  if (landAt(nb).value >= 0.06) b.dir.copy(nb);
}

function placeTraveler(t) {
  const n = t.dir;
  t.body.position.copy(n).multiplyScalar(surfaceRadius(n));
  const fwd = t.face.lengthSq() > 0 ? t.face.clone() : new THREE.Vector3().crossVectors(n, Y_AXIS).normalize();
  fwd.addScaledVector(n, -fwd.dot(n)).normalize();
  const side = new THREE.Vector3().crossVectors(n, fwd).normalize();
  t.body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, n, fwd));
  // a tiny bounce while walking
  const bob = (t.moving ? Math.abs(Math.sin(clock * 9)) * 0.05 * PEOPLE : 0) + (t.lift || 0);
  // Swing arms and legs while walking; rest when standing.
  const L = t.limbs, swing = t.moving ? Math.sin(clock * 9) * 0.6 : 0;
  L.legL.rotation.x += (swing - L.legL.rotation.x) * 0.3;
  L.legR.rotation.x += (-swing - L.legR.rotation.x) * 0.3;
  L.armL.rotation.x += (-swing * 0.8 - L.armL.rotation.x) * 0.3;
  L.armR.rotation.x += (swing * 0.8 - L.armR.rotation.x) * 0.3;
  t.body.position.addScaledVector(n, bob);
}

// ---------------------------------------------------------------------
// 7. Walk together, grow flowers  (the core interaction)
// ---------------------------------------------------------------------

const TOGETHER = 2.2 * PEOPLE;  // closer than this (world units) = together
const STEP = 0.75 * PEOPLE;     // one flower every this many units walked together (not too many)
const GROW_TIME = 1.2;  // seconds for a flower to open
const MAX_FLOWERS = 700;
const PETALS = { // flower colors that fit each kind of land
  meadow: ["#f3d36b", "#f2a7b8", "#c9b6e8", "#ffffff"], forest: ["#f2a7b8", "#ffffff", "#f6c2cf"],
  taiga: ["#c9b6e8", "#ffffff", "#bfe0f2"], jungle: ["#ff8fa3", "#ffb347", "#f9e04b"],
  savanna: ["#f6b07a", "#f3d36b", "#ffffff"], desert: ["#f6b07a", "#e8735a", "#f3d36b"],
  snow: ["#bfe0f2", "#ffffff", "#d8c8f0"], mountain: ["#d8c8f0", "#ffffff", "#f2a7b8"],
};

const flowerGeo = new THREE.IcosahedronGeometry(0.045, 0); // small, so flowers stay smaller than trees
flowerGeo.scale(1, 0.55, 1);
const flowerMesh = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ flatShading: true }), MAX_FLOWERS);
// (r128 needs the color buffer made while count is full size)
for (let i = 0; i < MAX_FLOWERS; i++) flowerMesh.setColorAt(i, new THREE.Color("#ffffff"));
flowerMesh.count = 0;
flowerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(flowerMesh);

const flowers = []; // { dir, born, size }
let lastSpawn = null;
let clock = 0;

function distOnPlanet(a, b) { return a.angleTo(b) * R; }
function isTogether() { return distOnPlanet(travelers[0].dir, travelers[1].dir) < TOGETHER; }

function growFlowers() {
  if (net.mode === "guest") return; // the host decides; we get flowers from it
  const [a, b] = travelers;
  // "Together" = close AND both walking. One person alone grows nothing.
  if (!isTogether() || !a.moving || !b.moving || a.flight || b.flight) { lastSpawn = null; return; }
  const mid = a.dir.clone().add(b.dir).normalize();
  if (lastSpawn && distOnPlanet(mid, lastSpawn) < STEP) return;
  lastSpawn = mid;
  // A small random offset on the ground around the middle point.
  const off = randomDir().addScaledVector(mid, -randomDir().dot(mid)).normalize();
  const dir = mid.clone().applyAxisAngle(new THREE.Vector3().crossVectors(mid, off).normalize(), (Math.random() * 0.5 * PEOPLE) / R).normalize();
  const info = landAt(dir);
  if (!info.land) return;
  const list = PETALS[info.biome];
  const data = {
    dir: dir.toArray(),
    size: 0.8 + Math.random() * 0.6,
    color: list[Math.floor(Math.random() * list.length)],
    biome: info.biome,
  };
  addFlower(data);
  if (calm.onFlower) calm.onFlower(data); // online: tell the friend
}

// Add one flower (grown here, or sent by the host).
function addFlower(data, instant = false) {
  const i = flowers.length < MAX_FLOWERS ? flowers.length : Math.floor(Math.random() * MAX_FLOWERS);
  flowers[i] = { dir: new THREE.Vector3().fromArray(data.dir).normalize(), born: instant ? -99 : clock, size: data.size, color: data.color };
  flowerMesh.setColorAt(i, new THREE.Color(data.color));
  flowerMesh.instanceColor.needsUpdate = true;
  flowerMesh.count = flowers.length;
  if (!instant) playNote(data.biome);
  everGrew = true;
}

const fm = new THREE.Matrix4();
function updateFlowers() {
  let changed = false;
  flowers.forEach((f, i) => {
    const t = Math.min((clock - f.born) / GROW_TIME, 1);
    if (f.done) return;
    const grow = 1 - Math.pow(1 - t, 3); // ease out: quick start, gentle end
    placeOnSurface(fm, f.dir, 0.015, Math.max(grow * f.size, 0.001), i);
    flowerMesh.setMatrixAt(i, fm);
    if (t >= 1) f.done = true;
    changed = true;
  });
  if (changed) flowerMesh.instanceMatrix.needsUpdate = true;
}

// A soft dotted line between the two when they are close enough.
const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.12, gapSize: 0.18, transparent: true, opacity: 0.8 }));
scene.add(line);
function updateLine() {
  line.visible = isTogether();
  if (!line.visible) return;
  const [a, b] = travelers;
  lineGeo.setFromPoints([
    a.body.position.clone().addScaledVector(a.dir, 0.35 * PEOPLE),
    b.body.position.clone().addScaledVector(b.dir, 0.35 * PEOPLE)]);
  line.computeLineDistances();
}

// ---------------------------------------------------------------------
// 7b. A small wonder: two "together stones". If each traveler stands on
// one stone at the same time, a big tree grows. One person alone can't
// do it. (More wonders on other continents are planned.)
// ---------------------------------------------------------------------

const STONES = [fromLatLon(51, 9), fromLatLon(51, 15)];
const TREE_AT = fromLatLon(52.6, 12);
const STONE_REACH = 0.5 * PEOPLE;  // how close counts as "standing on it"
const WONDER_HOLD = 1.2;  // both must stand there this long (seconds)

const wonder = { done: false, hold: 0, grownAt: -1, stoneMeshes: [], tree: null };

function buildWonder() {
  STONES.forEach((dir) => {
    const g = new THREE.Group();
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * PEOPLE, 0.38 * PEOPLE, 0.12 * PEOPLE, 7),
      new THREE.MeshLambertMaterial({ color: "#d9e6e3", emissive: "#6fd3c0", emissiveIntensity: 0.15, flatShading: true }));
    stone.position.y = 0.04;
    g.add(stone);
    const m = new THREE.Matrix4(); placeOnSurface(m, dir, 0, 1, 0);
    g.applyMatrix4(m);
    scene.add(g);
    wonder.stoneMeshes.push(stone);
  });
  // The tree (hidden until it grows).
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 1.3, 7), new THREE.MeshLambertMaterial({ color: "#8a6a4a", flatShading: true }));
  trunk.position.y = 0.65;
  tree.add(trunk);
  [["#f2a7b8", 0, 1.6, 0, 0.75], ["#f3d36b", 0.45, 1.35, 0.2, 0.5], ["#f6c2cf", -0.4, 1.4, -0.15, 0.55], ["#ffe3a3", 0.05, 2.05, -0.1, 0.45]]
    .forEach(([c, x, y, z, r]) => {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
      leaf.position.set(x, y, z);
      tree.add(leaf);
    });
  const holder = new THREE.Group();
  holder.add(tree);
  const m = new THREE.Matrix4(); placeOnSurface(m, TREE_AT, -0.05, 0.55, 0.6); // about 4x a traveler: big, but still a tree
  holder.applyMatrix4(m);
  tree.scale.setScalar(0.001);
  tree.visible = false;
  scene.add(holder);
  wonder.tree = tree;
}
buildWonder();

function onStone(t, i) { return distOnPlanet(t.dir, STONES[i]) < STONE_REACH; }

function updateWonder(dt) {
  // Stones glow when someone stands on them.
  const used = [0, 1].map((i) => travelers.some((t) => onStone(t, i)));
  wonder.stoneMeshes.forEach((m, i) => {
    const goal = wonder.done ? 0.05 : used[i] ? 0.9 : 0.15 + Math.sin(clock * 2 + i) * 0.08;
    m.material.emissiveIntensity += (goal - m.material.emissiveIntensity) * Math.min(dt * 4, 1);
  });
  // Grow the tree slowly after the wonder happens.
  if (wonder.grownAt >= 0) {
    const t = Math.min((clock - wonder.grownAt) / 4, 1);
    wonder.tree.scale.setScalar(Math.max(1 - Math.pow(1 - t, 3), 0.001));
  }
  if (wonder.done || net.mode === "guest") return; // the host decides online
  const [a, b] = travelers;
  const bothOn = (onStone(a, 0) && onStone(b, 1)) || (onStone(a, 1) && onStone(b, 0));
  wonder.hold = bothOn ? wonder.hold + dt : 0;
  if (wonder.hold > WONDER_HOLD) {
    triggerWonder(false);
    if (calm.onWonder) calm.onWonder();
  } else if (used[0] !== used[1] && !wonder.toldAlone) {
    // Someone is on one stone alone: a quiet nudge, only once.
    wonder.aloneTime = (wonder.aloneTime || 0) + dt;
    if (wonder.aloneTime > 3) { showPrompt("The other stone is waiting for someone.", 5); wonder.toldAlone = true; }
  }
}

function triggerWonder(instant) {
  if (wonder.done) return;
  wonder.done = true;
  wonder.tree.visible = true;
  wonder.grownAt = instant ? clock - 4 : clock;
  if (!instant) {
    playChord();
    showPrompt("Something grew because you were both here.", 6);
  }
}

// ---------------------------------------------------------------------
// 7c. Calling your friend, and flying to them (limited)
// Press E (traveler 1) or Enter (traveler 2). Online: E or Enter is you.
// A ring of light and a chime go out. If your friend is far away, they
// get 10 seconds to answer the call and fly to you. 45 s rest after a flight.
// ---------------------------------------------------------------------

const FAR_FOR_FLIGHT = 8;    // only when this far apart (world units; the planet is ~31 around half)
const ANSWER_TIME = 10;      // seconds to answer a call
const FLIGHT_TIME = 1.6;     // seconds in the air
const FLIGHT_REST = 45;      // seconds before you can fly again
const offer = { to: -1, until: 0 }; // who may fly now, and until when

const rings = [];
const ringGeo = new THREE.RingGeometry(0.85 * PEOPLE, 1 * PEOPLE, 40);
function addRing(t) {
  const mesh = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
    color: t.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  scene.add(mesh);
  rings.push({ mesh, t, born: clock });
}
function updateRings() {
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i], age = clock - r.born;
    if (age > 2) { scene.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); continue; }
    const n = r.t.dir;
    r.mesh.position.copy(n).multiplyScalar(surfaceRadius(n) + 0.08);
    r.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    r.mesh.scale.setScalar(0.3 + age * 1.6);
    r.mesh.material.opacity = 0.9 * (1 - age / 2);
  }
}

// The call key: answer a call if one is waiting for you, otherwise call out.
function callKey(i) {
  const t = travelers[i];
  if (doorKey(i)) return;            // at a door: go in / go out
  if (room.active) return;           // no calling or flying inside a house
  if (offer.to === i && clock < offer.until) { startFlight(i); return; }
  callOut(i, false);
  if (calm.onCall) calm.onCall();
}

// Someone calls (here, or the friend online).
function callOut(i, fromNetwork) {
  const t = travelers[i], other = travelers[1 - i];
  if (!fromNetwork && clock - (t.lastCall || -9) < 1) return; // no spamming
  t.lastCall = clock;
  addRing(t);
  playCall(i);
  // Can the other traveler fly here? Only if far, and only if controlled on this screen.
  const otherHere = net.mode === "local" || travelers.indexOf(other) === net.me;
  if (!otherHere) return;
  const oi = 1 - i;
  if (distOnPlanet(t.dir, other.dir) < FAR_FOR_FLIGHT) return;
  const wait = FLIGHT_REST - (clock - (other.lastFlight || -999));
  if (wait > 0) { showPrompt(`Your friend is calling. You can fly again in ${Math.ceil(wait)} s.`, 4); return; }
  offer.to = oi; offer.until = clock + ANSWER_TIME;
  const key = net.mode === "local" ? (oi === 0 ? "E" : "Enter") : (window.matchMedia("(pointer: coarse)").matches ? "Call" : "E");
  showPrompt(net.mode === "local" ? `Traveler ${oi + 1}: press ${key} to fly to your friend.` : `Your friend is calling. Press ${key} to fly to them.`, ANSWER_TIME);
}

function startFlight(i) {
  const t = travelers[i], to = travelers[1 - i];
  offer.to = -1;
  hidePrompt();
  // Land a little beside the friend, on land.
  let land = to.dir.clone();
  for (let k = 0; k < 12; k++) {
    const side = randomDir().addScaledVector(to.dir, -randomDir().dot(to.dir)).normalize();
    const cand = to.dir.clone().applyAxisAngle(new THREE.Vector3().crossVectors(to.dir, side).normalize(), 0.9 * PEOPLE / R).normalize();
    if (landAt(cand).value >= 0.06) { land = cand; break; }
  }
  t.flight = { from: t.dir.clone(), to: land, start: clock };
  t.lastFlight = clock;
  playFlight();
}

function fly(t) {
  const f = t.flight;
  const k = Math.min((clock - f.start) / FLIGHT_TIME, 1);
  const e = k * k * (3 - 2 * k); // smooth start and end
  // Move along the surface (a great circle), and up in an arc.
  const ang = f.from.angleTo(f.to);
  if (ang > 1e-4) {
    const axis = new THREE.Vector3().crossVectors(f.from, f.to).normalize();
    t.dir.copy(f.from).applyAxisAngle(axis, ang * e).normalize();
    t.face.crossVectors(axis, t.dir).normalize();
  }
  t.lift = Math.sin(Math.PI * k) * Math.min(3, ang * R * 0.25);
  t.moving = false;
  if (k >= 1) { t.flight = null; t.lift = 0; }
}

// An arrow at the screen edge that points to a traveler you can't see.
const arrows = travelers.map((t) => {
  const el = document.createElement("div");
  el.className = "friend-arrow";
  el.innerHTML = `<span class="arrow-tip"></span><span class="arrow-num">${t.name}</span>`;
  el.style.setProperty("--c", t.color);
  el.hidden = true;
  document.body.appendChild(el);
  return el;
});
const projV = new THREE.Vector3();
function updateArrows() {
  const w = window.innerWidth, h = window.innerHeight, pad = 46;
  travelers.forEach((t, i) => {
    const el = arrows[i];
    const p = t.body.position.clone().addScaledVector(t.dir, 0.5);
    // Hidden by the planet? Check if the line from the camera hits the ground first.
    const o = camera.position, d = p.clone().sub(o), L = d.length(); d.divideScalar(L);
    const bb = o.dot(d), cc = o.lengthSq() - (R * 0.97) ** 2, disc = bb * bb - cc;
    const hidden = disc > 0 && -bb - Math.sqrt(disc) > 0 && -bb - Math.sqrt(disc) < L - 0.3;
    // The number and the ground circle are drawn on top, so hide them behind the planet.
    t.body.userData.label.visible = !hidden;
    t.body.userData.spot.visible = !hidden;
    // Online, only show the friend's arrow (you always know where you are).
    if (net.mode !== "local" && i === net.me) { el.hidden = true; return; }
    projV.copy(p).project(camera);
    let x = (projV.x + 1) / 2 * w, y = (1 - projV.y) / 2 * h;
    const onScreen = !hidden && projV.z < 1 && x > 0 && x < w && y > 0 && y < h;
    if (onScreen) { el.hidden = true; return; }
    if (projV.z > 1) { x = w - x; y = h - y; } // behind the camera: flip
    const cx = w / 2, cy = h / 2, dx = x - cx, dy = y - cy;
    const sc = Math.min((w / 2 - pad) / Math.abs(dx || 1e-6), (h / 2 - pad) / Math.abs(dy || 1e-6));
    el.hidden = false;
    el.style.left = cx + dx * sc + "px";
    el.style.top = cy + dy * sc + "px";
    el.style.setProperty("--a", Math.atan2(dy, dx) + "rad");
    el.classList.toggle("calling", clock - (t.lastCall || -9) < 3);
  });
}

// A short message for the call / wonder (separate from the one-time hint).
const promptEl = document.getElementById("prompt");
function showPrompt(text, seconds) {
  promptEl.textContent = text;
  promptEl.classList.add("show");
  clearTimeout(showPrompt.t);
  showPrompt.t = setTimeout(hidePrompt, seconds * 1000);
}
function hidePrompt() { promptEl.classList.remove("show"); }

// ---------------------------------------------------------------------
// 7d. Houses you can enter (2–3 on each continent)
// The door opens only when BOTH travelers stand at it: one more thing you
// can only do together. Inside, the view changes to a third-person view at
// eye level. Sit on the sofa together to rest; the house remembers you
// (a picture inside, a flower pot by the door outside).
// ---------------------------------------------------------------------

const DOOR_REACH = 0.42;          // how close to the door counts as "at the door"
const ENTER_COUNT = { "Europe": 3, "Asia": 3, "Africa": 3, "North America": 3, "South America": 2, "Oceania": 2 };

const doors = (() => {
  const list = [], used = {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  // houses are in placement order; the home village comes first, so Europe's first house is near the start
  for (const h of houses) {
    if ((used[h.name] || 0) >= (ENTER_COUNT[h.name] || 0)) continue;
    // not two doors in the same village: keep doors at least 2 units apart
    if (list.some((d) => d.name === h.name && distOnPlanet(d.house.dir, h.dir) < 2)) continue;
    placeOnSurface(m, h.dir, -0.02, h.scale, h.yaw);
    m.decompose(p, q, sc);
    const front = new THREE.Vector3(0, 0, 0.32 * h.scale).applyQuaternion(q).add(p).normalize(); // just outside the door
    list.push({ house: h, dir: front, name: h.name, biome: h.biome, visited: false, rested: false, q: q.clone(), p: p.clone() });
    used[h.name] = (used[h.name] || 0) + 1;
  }
  return list;
})();

// A warm lantern on a post by each door you can enter, so you can spot them.
const lanternMat = new THREE.MeshBasicMaterial({ color: "#ffd27a" });
const potMeshes = [];
doors.forEach((d) => {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.32, 5), new THREE.MeshLambertMaterial({ color: "#5b4636" }));
  post.position.set(0.2, 0.16, 0.18);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), lanternMat);
  lantern.position.set(0.2, 0.34, 0.18);
  const pot = new THREE.Group(); // appears after you visited together
  const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.05, 7), new THREE.MeshLambertMaterial({ color: "#b8684e" }));
  potBase.position.y = 0.025;
  const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshLambertMaterial({ color: "#f2a7b8", flatShading: true }));
  bloom.position.y = 0.075;
  pot.add(potBase, bloom); pot.position.set(-0.12, 0, 0.2); pot.visible = false;
  g.add(post, lantern, pot);
  g.position.copy(d.p); g.quaternion.copy(d.q); g.scale.setScalar(d.house.scale);
  scene.add(g);
  d.pot = pot;
});

// ---- the room (one scene, rebuilt for each house in its local style)
const roomScene = new THREE.Scene();
const roomCam = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 50);
extraCameras.push(roomCam);
const ROOM = { w: 3.2, d: 2.6, h: 1.0 };      // inside size (a traveler is about 0.52 tall)
const room = {
  active: false, door: null, group: null, sofa: new THREE.Vector2(0.3, -0.85),
  exit: new THREE.Vector2(-ROOM.w / 2 + 0.25, 0.4), restHold: 0, obstacles: [],
  pos: [new THREE.Vector2(-1.1, 0.55), new THREE.Vector2(-0.8, 0.85)], face: [0, 0],
  lookX: 0, picture: null,
};
const STYLES = {
  meadow: { wall: "#efe6d6", floor: "#b98b5e", rug: "#9fc28a", extra: "books" },
  forest: { wall: "#e6efe2", floor: "#a77b52", rug: "#c98f6a", extra: "plants" },
  taiga: { wall: "#e9e3da", floor: "#9a7050", rug: "#8a9fbf", extra: "fire" },
  snow: { wall: "#e3e9ef", floor: "#8f6a4c", rug: "#c95f5f", extra: "fire" },
  jungle: { wall: "#f1ead9", floor: "#a9825a", rug: "#e0a24e", extra: "plants" },
  savanna: { wall: "#f3e2c6", floor: "#b8875a", rug: "#d0683f", extra: "pots" },
  desert: { wall: "#f2dcb8", floor: "#c49a6c", rug: "#b9483a", extra: "pots" },
  mountain: { wall: "#e7e2da", floor: "#94704f", rug: "#7f9a8a", extra: "fire" },
};

function lam(color) { return new THREE.MeshLambertMaterial({ color, flatShading: true }); }
function box(w, h, d, color, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color)); b.position.set(x, y, z); return b; }

function buildRoom(door) {
  if (room.group) roomScene.remove(room.group);
  const st = STYLES[door.biome] || STYLES.meadow;
  const g = new THREE.Group();
  const W = ROOM.w, D = ROOM.d, H = ROOM.h;
  room.obstacles = [];
  // floor, back wall, side walls (the front is open, like a doll's house, so the camera can see in)
  g.add(box(W, 0.04, D, st.floor, 0, -0.02, 0));
  g.add(box(W, H, 0.05, st.wall, 0, H / 2, -D / 2));
  g.add(box(0.05, H, D, st.wall, -W / 2, H / 2, 0));
  g.add(box(0.05, H, D, st.wall, W / 2, H / 2, 0));
  g.add(box(W, 0.04, D, "#f6f1e8", 0, H + 0.02, 0));                     // ceiling
  g.add(box(0.08, 0.06, D, "#9a7a5a", 0, H - 0.03, 0));                   // a wooden beam
  // a window on the back wall, showing the sky outside
  g.add(box(0.7, 0.42, 0.02, "#bfe3f2", -0.3, 0.6, -D / 2 + 0.035));
  g.add(box(0.74, 0.04, 0.04, "#8a6a4a", -0.3, 0.39, -D / 2 + 0.05));
  g.add(box(0.03, 0.42, 0.03, "#8a6a4a", -0.3, 0.6, -D / 2 + 0.05));
  // the door you came in by (left wall), with a mat
  g.add(box(0.03, 0.62, 0.36, "#6b4a34", -W / 2 + 0.03, 0.31, 0.4));
  g.add(box(0.34, 0.01, 0.42, "#c9b48a", -W / 2 + 0.22, 0.005, 0.4));
  // a rug, a table with a lamp, two chairs, a bed, a sofa
  g.add(box(1.2, 0.01, 0.9, st.rug, 0.1, 0.006, 0.1));
  g.add(box(0.5, 0.04, 0.4, "#8a6a4a", 0.1, 0.27, 0.1));
  [[-0.12, -0.08], [0.32, -0.08], [-0.12, 0.28], [0.32, 0.28]].forEach(([x, z]) => g.add(box(0.03, 0.27, 0.03, "#7a5a3e", x, 0.135, z)));
  const lampLight = new THREE.PointLight("#ffd9a0", 0.6, 3.5);
  lampLight.position.set(0.1, 0.5, 0.1);
  g.add(lampLight);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.08, 10, 1, true), new THREE.MeshBasicMaterial({ color: "#ffe7b8", side: THREE.DoubleSide }));
  shade.position.set(0.1, 0.38, 0.1); g.add(shade);
  room.obstacles.push({ x: 0.1, z: 0.1, r: 0.33 });
  g.add(box(0.7, 0.16, 1.0, "#f4efe6", W / 2 - 0.45, 0.08, -D / 2 + 0.6));      // bed
  g.add(box(0.7, 0.06, 0.3, "#d9c7e0", W / 2 - 0.45, 0.19, -D / 2 + 0.25));     // pillow end
  room.obstacles.push({ x: W / 2 - 0.45, z: -D / 2 + 0.6, r: 0.5 });
  // the sofa (sit here together)
  g.add(box(0.8, 0.14, 0.32, "#7f9fb3", room.sofa.x, 0.12, room.sofa.y - 0.18 - 0.2));
  g.add(box(0.8, 0.28, 0.08, "#6f8fa3", room.sofa.x, 0.2, room.sofa.y - 0.18 - 0.36));
  // something that fits the place
  if (st.extra === "fire") {
    g.add(box(0.5, 0.5, 0.2, "#8d8a86", -W / 2 + 0.5, 0.25, -D / 2 + 0.12));
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), new THREE.MeshBasicMaterial({ color: "#ff9a4a" }));
    fire.position.set(-W / 2 + 0.5, 0.12, -D / 2 + 0.2); g.add(fire); room.fire = fire;
    const fl = new THREE.PointLight("#ff9a4a", 0.6, 2); fl.position.copy(fire.position).setY(0.3); g.add(fl);
  } else if (st.extra === "plants") {
    [[-W / 2 + 0.25, -D / 2 + 0.25], [W / 2 - 0.25, D / 2 - 0.3], [-0.9, -D / 2 + 0.25]].forEach(([x, z]) => {
      g.add(box(0.12, 0.12, 0.12, "#b8684e", x, 0.06, z));
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), lam("#4f9a55")); leaf.position.set(x, 0.26, z); g.add(leaf);
    });
  } else if (st.extra === "pots") {
    [[-W / 2 + 0.3, -D / 2 + 0.25, 0.16], [-W / 2 + 0.55, -D / 2 + 0.22, 0.11], [-0.95, -D / 2 + 0.25, 0.13]].forEach(([x, z, r]) => {
      const pot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.7, 8, 6), lam("#c47a4a")); pot.position.set(x, r * 0.6, z); g.add(pot);
    });
  } else {
    g.add(box(0.6, 0.7, 0.2, "#8a6a4a", -W / 2 + 0.5, 0.35, -D / 2 + 0.12));    // bookshelf
    ["#c86f5a", "#5e7f9a", "#d9b35a", "#7d8a5a"].forEach((c, k) => g.add(box(0.08, 0.16, 0.14, c, -W / 2 + 0.3 + k * 0.1, 0.5, -D / 2 + 0.14)));
  }
  room.obstacles.push({ x: room.sofa.x, z: room.sofa.y - 0.4, r: 0.32 });
  // the picture: only after you rested here together
  const pic = new THREE.Group();
  pic.add(box(0.36, 0.28, 0.02, "#6b4a34", 0, 0, 0));
  pic.add(box(0.3, 0.22, 0.01, "#f7f1e3", 0, 0, 0.012));
  const dot1 = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshBasicMaterial({ color: travelers[0].color }));
  const dot2 = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16), new THREE.MeshBasicMaterial({ color: travelers[1].color }));
  dot1.position.set(-0.05, 0, 0.02); dot2.position.set(0.05, 0, 0.02); pic.add(dot1, dot2);
  pic.position.set(0.3, 0.66, -D / 2 + 0.04);
  pic.visible = door.rested;
  g.add(pic);
  room.picture = pic;
  roomScene.add(g);
  room.group = g;
}
roomScene.background = new THREE.Color("#2a2420");
roomScene.add(new THREE.HemisphereLight(0xfff4e6, 0x6a5a4a, 0.6));
const roomSun = new THREE.DirectionalLight(0xfff0d6, 0.5); roomSun.position.set(-1, 2, 2); roomScene.add(roomSun);

function nearestDoor(t) {
  let best = null, bd = Infinity;
  for (const d of doors) { const k = distOnPlanet(t.dir, d.dir); if (k < bd) { bd = k; best = d; } }
  return bd < DOOR_REACH ? best : null;
}

// The call key does door things first: go in, go out. Returns true if it did.
function doorKey(i) {
  if (room.active) {
    const p = room.pos[i];
    if (p.distanceTo(room.exit) < 0.35) { leaveRoom(false); return true; }
    return false;
  }
  const t = travelers[i];
  const door = nearestDoor(t);
  if (!door) return false;
  const other = travelers[1 - i];
  if (distOnPlanet(other.dir, door.dir) > DOOR_REACH * 1.3 || t.flight || other.flight) {
    showPrompt("The door opens when you are both here.", 3);
    return true;
  }
  enterRoom(doors.indexOf(door), false);
  return true;
}

function enterRoom(index, fromNetwork) {
  const door = doors[index];
  if (!door || room.active) return;
  room.active = true; room.door = door; room.restHold = 0;
  buildRoom(door);
  room.pos[0].set(-0.75, 0.15); room.pos[1].set(-0.7, 0.6); // a few steps in from the door
  travelers.forEach((t) => { roomScene.add(t.body); t.body.quaternion.identity(); t.target = null; });
  room.lookX = -0.9;
  if (!door.visited) { door.visited = true; door.pot.visible = true; }
  hidePrompt();
  showPrompt(`A house in ${door.name}. Sit on the sofa together.`, 5);
  playFlight();
  if (!fromNetwork && calm.onEnter) calm.onEnter(index);
}

function leaveRoom(fromNetwork) {
  if (!room.active) return;
  room.active = false;
  travelers.forEach((t, i) => {
    scene.add(t.body);
    // stand just outside the door, side by side
    const d = room.door.dir.clone();
    const side = new THREE.Vector3().crossVectors(d, Y_AXIS).normalize();
    t.dir.copy(d.applyAxisAngle(side.lengthSq() > 0.1 ? side : new THREE.Vector3(1, 0, 0), (i ? 0.25 : -0.25) * PEOPLE / R)).normalize();
    t.target = null;
  });
  hidePrompt();
  if (!fromNetwork && calm.onExit) calm.onExit();
}

// Walking inside: the same keys, moving on the floor (left/right, toward the back wall/front).
function walkInRoom(i, dt) {
  const t = travelers[i], p = room.pos[i];
  if (isRemote(t)) {
    if (t.roomTarget) p.lerp(t.roomTarget, 1 - Math.exp(-dt * 12));
    t.moving = !!t.remoteMoving && performance.now() - (t.lastHeard || 0) < 500;
    return;
  }
  let x = 0, y = 0;
  if (keyDown(t, "left")) x -= 1;
  if (keyDown(t, "right")) x += 1;
  if (keyDown(t, "up")) y += 1;
  if (keyDown(t, "down")) y -= 1;
  if (t.input && performance.now() - t.input.time < 300) { x += t.input.x; y += t.input.y; }
  const len = Math.hypot(x, y);
  t.moving = len > 0.1;
  if (!t.moving) return;
  x /= Math.max(len, 1); y /= Math.max(len, 1);
  p.x += x * 0.55 * dt; p.y -= y * 0.55 * dt;           // "up" walks toward the back wall
  room.face[i] = Math.atan2(x, -y);
  // stay inside, and walk around furniture
  p.x = THREE.MathUtils.clamp(p.x, -ROOM.w / 2 + 0.15, ROOM.w / 2 - 0.15);
  p.y = THREE.MathUtils.clamp(p.y, -ROOM.d / 2 + 0.15, ROOM.d / 2 - 0.1);
  for (const o of room.obstacles) {
    const dx = p.x - o.x, dz = p.y - o.z, dd = Math.hypot(dx, dz);
    if (dd < o.r && dd > 1e-4) { p.x = o.x + dx / dd * o.r; p.y = o.z + dz / dd * o.r; }
  }
}

function updateRoom(dt) {
  [0, 1].forEach((i) => walkInRoom(i, dt));
  // keep the two from standing inside each other
  const [a, b] = room.pos, gap = a.distanceTo(b);
  if (gap < 0.22 && gap > 1e-4 && net.mode === "local") { const push = b.clone().sub(a).multiplyScalar((0.22 - gap) / gap / 2); a.sub(push); b.add(push); }
  travelers.forEach((t, i) => {
    const p = room.pos[i];
    t.body.position.set(p.x, Math.abs(Math.sin(clock * 9 + i)) * (t.moving ? 0.02 : 0), p.y);
    t.body.rotation.set(0, room.face[i], 0);
    const L = t.limbs, swing = t.moving ? Math.sin(clock * 9) * 0.6 : 0;
    L.legL.rotation.x += (swing - L.legL.rotation.x) * 0.3; L.legR.rotation.x += (-swing - L.legR.rotation.x) * 0.3;
    L.armL.rotation.x += (-swing * 0.8 - L.armL.rotation.x) * 0.3; L.armR.rotation.x += (swing * 0.8 - L.armR.rotation.x) * 0.3;
    t.body.userData.spot.visible = false; t.body.userData.label.visible = true; // no ground circle needed inside
  });
  // Third-person view at eye level: behind the travelers, looking into the room.
  const focus = net.mode === "local" ? a.clone().add(b).multiplyScalar(0.5) : room.pos[net.me].clone();
  room.lookX += (focus.x - room.lookX) * Math.min(dt * 3, 1);
  const camZ = Math.min(focus.y + 1.9, ROOM.d / 2 + 0.9);
  roomCam.position.set(room.lookX * 0.8, 0.6, camZ);
  roomCam.lookAt(room.lookX, 0.36, focus.y - 0.8);
  // Sit on the sofa together: rest, a soft chord, and the house remembers you.
  const onSofa = (p) => p.distanceTo(new THREE.Vector2(room.sofa.x, room.sofa.y - 0.05)) < 0.38;
  const both = onSofa(a) && onSofa(b);
  room.restHold = both ? room.restHold + dt : 0;
  if (room.restHold > 1.5 && !room.door.rested && net.mode !== "guest") { restTogether(false); }
  // Near the door: say how to go out.
  const mine = net.mode === "local" ? [0, 1] : [net.me];
  const atExit = mine.some((i) => room.pos[i].distanceTo(room.exit) < 0.35);
  if (atExit && !room.toldExit) { showPrompt(net.mode === "local" ? "Press E or Enter to go out." : "Press E to go out.", 3); room.toldExit = true; }
  if (!atExit) room.toldExit = false;
  if (room.fire) room.fire.scale.y = 1 + Math.sin(clock * 12) * 0.12;
}

function restTogether(fromNetwork) {
  if (!room.active || room.door.rested) return;
  room.door.rested = true;
  room.picture.visible = true;
  playChord();
  showPrompt("You rested here together. The house will remember you.", 5);
  if (!fromNetwork && calm.onRest) calm.onRest();
}

// Outside: tell people at a door what to do (once per door visit).
let toldDoor = null;
function updateDoorHint() {
  if (room.active) return;
  const mine = net.mode === "local" ? travelers : [travelers[net.me]];
  const d = mine.map(nearestDoor).find(Boolean) || null;
  if (d && d !== toldDoor) {
    const key = net.mode === "local" ? "E or Enter" : (window.matchMedia("(pointer: coarse)").matches ? "Call" : "E");
    showPrompt(`A house you can visit. Stand at the door together, then press ${key}.`, 4);
  }
  toldDoor = d;
  lanternMat.color.setHSL(0.11, 1, 0.68 + Math.sin(clock * 2) * 0.06);
}

// ---------------------------------------------------------------------
// 8. Camera: whole earth (far) <-> close view (near)
// ---------------------------------------------------------------------

const viewBtn = document.getElementById("viewBtn");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cam = {
  near: false,
  blend: 0,                       // 0 = far, 1 = near (animated)
  focus: travelers[0].dir.clone(),// where the camera looks
  north: new THREE.Vector3(0, 1, 0), // a stable "up" on the ground
  groundR: R + 0.4,               // ground height under the camera (smoothed)
};

function toggleView() {
  cam.near = !cam.near;
  viewBtn.textContent = cam.near ? "See the whole earth" : "Look closer";
}
viewBtn.addEventListener("click", toggleView);

// Click on the world (not a drag) also switches the view.
let downAt = null;
canvas.addEventListener("pointerdown", (e) => { downAt = [e.clientX, e.clientY]; startSound(); });
canvas.addEventListener("pointerup", (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6) toggleView();
  downAt = null;
});

function updateCamera(dt) {
  const [a, b] = travelers;
  let target = a.dir.clone().add(b.dir);
  if (target.lengthSq() < 0.01) target = a.dir.clone(); // opposite sides: follow 1
  // Online and far apart: each screen follows its own traveler.
  if (net.mode !== "local" && distOnPlanet(a.dir, b.dir) > 4) target = travelers[net.me].dir.clone();
  target.normalize();
  cam.focus.lerp(target, 1 - Math.exp(-dt * 3)).normalize();

  // Keep "north" on the ground under the focus (so the view never flips).
  cam.north.addScaledVector(cam.focus, -cam.north.dot(cam.focus)).normalize();

  const goal = cam.near ? 1 : 0;
  cam.blend += (goal - cam.blend) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.5));
  const s = cam.blend * cam.blend * (3 - 2 * cam.blend); // smooth step

  // Far: high above, looking at the planet center.
  const farPos = cam.focus.clone().multiplyScalar(R * 3.4);
  const farLook = new THREE.Vector3(0, 0, 0);
  // Near: behind and above the travelers, looking down at an angle.
  // It moves back when the two are far apart, so both stay on screen.
  const sep = Math.min(distOnPlanet(a.dir, b.dir), net.mode !== "local" ? 4 : 99);
  const d = 4.4 + Math.min(sep, 14) * 0.7;
  cam.groundR += (surfaceRadius(cam.focus) - cam.groundR) * Math.min(dt * 2, 1); // follow hills smoothly
  const ground = cam.focus.clone().multiplyScalar(cam.groundR + 0.1);
  // Looking down at about 50°: you see the horizon, and trees rarely hide the travelers.
  const nearPos = ground.clone().addScaledVector(cam.focus, d * 0.78).addScaledVector(cam.north, -d * 0.66);
  const nearLook = ground.clone().addScaledVector(cam.north, 0.6);

  camera.position.lerpVectors(farPos, nearPos, s);
  camera.up.copy(cam.north).lerp(cam.focus, s).normalize();
  camera.lookAt(farLook.lerp(nearLook, s));
  camera.updateMatrixWorld();
  camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  camUp.setFromMatrixColumn(camera.matrixWorld, 1);

  cloudMat.opacity = 1 - s; // clouds fade away in the close view
  glow.material.uniforms.strength.value = 1 - s; // the air glow is for the whole-earth view only
  glow.visible = s < 0.98;
  stars.material.opacity = 0.7 * (1 - s);
  clouds.visible = s < 0.98;

  sun.position.copy(camera.position).add(cam.north.clone().multiplyScalar(20)).add(camRight.clone().multiplyScalar(15));
}

// ---------------------------------------------------------------------
// 9. Place name, a one-time hint, start over
// ---------------------------------------------------------------------

const regionEl = document.getElementById("region");
function updateRegion() {
  const name = cam.blend > 0.6 ? landAt(cam.focus).name : "";
  if (regionEl.textContent !== name) regionEl.textContent = name;
}

// The hint shows only ONCE: if people walk for a while and nothing grows.
// After the first flower, it never comes back. Flowers are not a task.
const hintEl = document.getElementById("hint");
let everGrew = false, walkNoFlower = 0, hintDone = false, hintTime = 0;
function updateHint(dt) {
  if (hintDone || everGrew) { if (hintTime > 0 && everGrew) hide(); return; }
  if (travelers.some((t) => t.moving)) walkNoFlower += dt;
  if (walkNoFlower > 6 && hintTime === 0) {
    hintEl.textContent = "Walk close to each other, and see what happens.";
    hintEl.classList.add("show");
    hintTime = clock;
  }
  if (hintTime > 0 && clock - hintTime > 7) hide();
  function hide() { hintEl.classList.remove("show"); hintDone = true; }
}

function startOver(fromNetwork = false) {
  if (net.mode === "guest" && !fromNetwork) { if (calm.onResetRequest) calm.onResetRequest(); return; }
  if (net.mode === "host" && !fromNetwork && calm.onReset) calm.onReset();
  if (room.active) leaveRoom(true);
  doors.forEach((d) => { d.visited = false; d.rested = false; d.pot.visible = false; });
  flowers.length = 0;
  flowerMesh.count = 0;
  travelers.forEach((t) => { t.dir.copy(t.start); t.face.set(0, 0, 0); t.target = null; t.flight = null; t.lift = 0; t.lastFlight = -999; });
  wonder.done = false; wonder.hold = 0; wonder.grownAt = -1; wonder.toldAlone = false; wonder.aloneTime = 0;
  wonder.tree.visible = false; wonder.tree.scale.setScalar(0.001);
  offer.to = -1; hidePrompt();
  lastSpawn = null;
  everGrew = false; walkNoFlower = 0; hintDone = false; hintTime = 0;
  hintEl.classList.remove("show");
}

// ---------------------------------------------------------------------
// 10. Sound (made in code, no audio files)
// ---------------------------------------------------------------------

const soundBtn = document.getElementById("soundBtn");
const sound = { ctx: null, on: true, last: 0, wind: null };
const SCALES = { // pentatonic notes: any of them sound gentle together
  green: [523.25, 587.33, 659.25, 783.99, 880.0],
  desert: [440.0, 523.25, 587.33, 659.25, 783.99],
  snow: [880.0, 987.77, 1174.66, 1318.51, 1567.98],
};
const SCALE_OF = { meadow: "green", forest: "green", jungle: "green", savanna: "desert", desert: "desert", taiga: "snow", snow: "snow", mountain: "snow" };

function startSound() {
  if (sound.ctx) return;
  sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
  // Quiet "wind": soft filtered noise in the background.
  const len = sound.ctx.sampleRate * 2;
  const buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = sound.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = sound.ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 500;
  const vol = sound.ctx.createGain(); vol.gain.value = sound.on ? 0.025 : 0;
  src.connect(filter).connect(vol).connect(sound.ctx.destination);
  src.start();
  sound.wind = vol;
}

function playNote(biome) {
  if (!sound.on || !sound.ctx) return;
  const now = sound.ctx.currentTime;
  if (now - sound.last < 0.15) return;
  sound.last = now;
  const notes = SCALES[SCALE_OF[biome]] || SCALES.green;
  const osc = sound.ctx.createOscillator(), vol = sound.ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = notes[Math.floor(Math.random() * notes.length)];
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
  vol.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  osc.connect(vol).connect(sound.ctx.destination);
  osc.start(now); osc.stop(now + 1.25);
}

// A call: two notes, a little different for each traveler.
function playCall(i) {
  if (!sound.on || !sound.ctx) return;
  const base = i === 0 ? 392 : 466.16;
  [0, 0.18].forEach((delay, k) => tone(base * (k ? 1.5 : 1), delay, 0.9, 0.06, "triangle"));
}
function playFlight() {
  if (!sound.on || !sound.ctx) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => tone(f, k * 0.12, 0.8, 0.045, "sine"));
}
function playChord() { // the wonder: a slow, warm chord
  if (!sound.on || !sound.ctx) return;
  [261.63, 329.63, 392, 523.25, 659.25].forEach((f, k) => tone(f, k * 0.25, 3.5, 0.05, "sine"));
}
function tone(freq, delay, len, vol, type) {
  const now = sound.ctx.currentTime + delay;
  const osc = sound.ctx.createOscillator(), g = sound.ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(vol, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  osc.connect(g).connect(sound.ctx.destination);
  osc.start(now); osc.stop(now + len + 0.05);
}

function toggleSound() {
  sound.on = !sound.on;
  soundBtn.textContent = sound.on ? "Sound on" : "Sound off";
  soundBtn.setAttribute("aria-pressed", String(sound.on));
  if (sound.wind) sound.wind.gain.value = sound.on ? 0.025 : 0;
}
soundBtn.addEventListener("click", () => { startSound(); toggleSound(); if (!sound.on) return; });

// ---------------------------------------------------------------------
// 11. The game loop
// ---------------------------------------------------------------------

let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  clock += dt;
  if (room.active) {             // inside a house: a different scene and camera
    updateRoom(dt);
    updateRings();
    regionEl.textContent = "";
    arrows.forEach((el) => { el.hidden = true; });
    renderer.render(roomScene, roomCam);
    requestAnimationFrame(loop);
    return;
  }
  travelers.forEach((t) => walk(t, dt));
  keepApart();
  updateCamera(dt);
  travelers.forEach(placeTraveler);
  growFlowers();
  updateFlowers();
  updateLine();
  updateRegion();
  updateHint(dt);
  updateWonder(dt);
  updateRings();
  updateArrows();
  updateDoorHint();
  clouds.rotation.y += dt * 0.01;
  updateAnimals(dt);
  waterTime.value = clock;
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
document.getElementById("loading").classList.add("done"); // the earth is ready

// For testing in the browser console.
window.calm = { travelers, flowers, cam, sound, toggleView, net, addFlower, startOver, toast: null,
  wonder, triggerWonder, callOut, callKey, offer, doors, room, enterRoom, leaveRoom, restTogether };
