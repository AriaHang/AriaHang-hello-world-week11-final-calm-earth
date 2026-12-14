// Calm Earth — 3D version (v2)
// Online: a friend can join from their own computer or phone (see online.js).
// v2.1: a "together stone" wonder, calling your friend, an arrow that points
// to your friend, and flying to your friend when they call (limited).
// A small earth. Two travelers walk on its surface.
// When they walk close together, flowers grow between them, and stay.
// Double-click or press V to switch between the whole earth and a close view
// (Space takes you in from far away; close up, Space jumps).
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
const camera = new THREE.PerspectiveCamera(45, 1, 0.4, 220); // near/far change with the view (see updateCamera)

scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x6d6a5a, 0.55));
// A soft violet fill light everywhere (Dec 7): shadows and the night side keep some
// color instead of going black. It is a game, so dark places stay friendly.
const fill = new THREE.AmbientLight(0x8d90c8, 0.3);
scene.add(fill);
const sun = new THREE.DirectionalLight(0xfff1d8, 0.8);
renderer.shadowMap.enabled = true;               // soft shadows in the close view
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); // Dec 12 (Bruno: shadow performance; 2048 was more than needed): 1024 is enough for the small close-view area
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
scene.add(sun.target);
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
const PEOPLE = 0.29; // was 0.55, then 0.38; Dec 7: smaller again, so hills and the land feel bigger
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------
// 1b. The painted look: every surface uses a few flat color steps (toon
// shading), plus a little brush and paper grain, so the world looks painted
// rather than modeled. Placeholder until hand-painted textures.
// ---------------------------------------------------------------------

const GRAD = (() => { // 3 steps of light: shadow, middle, light
  const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); // darkest step lighter (Dec 7: no black shadows)
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();
const BRUSH_GLSL = `
  float bHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float bNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(bHash(i), bHash(i + vec3(1,0,0)), f.x), mix(bHash(i + vec3(0,1,0)), bHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(bHash(i + vec3(0,0,1)), bHash(i + vec3(1,0,1)), f.x), mix(bHash(i + vec3(0,1,1)), bHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float brush(vec3 p){ // long soft strokes + fine grain
    float s = bNoise(p * vec3(9.0, 3.0, 9.0)) * 0.6 + bNoise(p * vec3(3.0, 12.0, 3.0)) * 0.4;
    return s * 0.75 + bNoise(p * 70.0) * 0.25; }`;
function addBrush(mat, strength = 0.16) {
  if (!strength) return mat; // brush: 0 = plain paint (used inside houses, see lam())
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = "varying vec3 vWP;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n  vec4 wp4 = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  wp4 = instanceMatrix * wp4;\n  #endif\n  vWP = (modelMatrix * wp4).xyz;");
    sh.fragmentShader = "varying vec3 vWP;\n" + BRUSH_GLSL + "\n" + sh.fragmentShader.replace("#include <color_fragment>",
      `#include <color_fragment>\n  diffuseColor.rgb *= ${(1 - strength * 0.6).toFixed(3)} + ${strength.toFixed(3)} * brush(vWP);`);
  };
  mat.customProgramCacheKey = () => "brush" + strength;
  return mat;
}
// paint({ color, ... }): the material used for almost everything.
function paint(opts = {}) {
  const o = { ...opts };
  delete o.flatShading; // smooth shapes, painted shading
  const strength = o.brush === undefined ? 0.16 : o.brush; delete o.brush;
  return addBrush(new THREE.MeshToonMaterial({ gradientMap: GRAD, ...o }), strength);
}

// Put several shapes together into one shape (so one instanced mesh can draw
// e.g. a whole bush or a whole sheep). Each part: [geometry, matrix].
function mergeShapes(parts) {
  const pos = [], nor = [];
  for (const [g0, m] of parts) {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m);
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return out;
}
const M4 = (x = 0, y = 0, z = 0, s = 1, sy, sz) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(s, sy === undefined ? s : sy, sz === undefined ? s : sz));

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

// Places with a strong look. Shapes follow the real earth roughly (drawn by
// hand from a world map), a bit exaggerated so you can see them up close.

// Mountain ranges as ridge lines: [strength, width in degrees, [[lat, lon], ...]]
const RIDGES = [
  [1.0, 2.6, [[35.5, 73.5], [34, 76], [32, 78.5], [30.5, 81], [28.8, 84], [28, 86.9], [27.8, 89], [27.5, 92], [28.3, 95.5]]], // Himalaya
  [0.85, 2.2, [[36, 70], [35.8, 74], [35.5, 77.5]]],                                    // Karakoram, Hindu Kush
  [0.5, 6.0, [[33, 81], [33.5, 86], [33, 91], [32.5, 96], [35, 88]]],                    // Tibetan plateau (high, flat)
  [0.75, 2.0, [[42, 72], [42.5, 78], [43, 83], [43.5, 88]]],                            // Tian Shan
  [0.6, 1.8, [[36, 78], [35.8, 84], [35.5, 90], [35.3, 96]]],                           // Kunlun
  [0.5, 2.0, [[49.5, 86], [48, 90], [46, 95]]],                                          // Altai
  [0.95, 2.2, [[10, -72], [5, -75], [0, -78], [-5, -79], [-10, -77], [-15, -72], [-20, -68], [-25, -68.5], [-30, -70], [-35, -70.3], [-40, -71.5], [-45, -72], [-50, -73.5], [-54, -71]]], // Andes
  [0.8, 3.0, [[60, -133], [55, -124], [51, -117], [47, -113], [44, -110], [40, -106], [36, -106], [32, -108]]], // Rockies
  [0.55, 1.5, [[48, -121.5], [44, -122], [40, -121.5], [37, -119], [35.5, -118]]],       // Cascades, Sierra Nevada
  [0.5, 2.0, [[28, -107], [24, -105], [20, -103], [18, -98]]],                          // Sierra Madre
  [0.6, 2.5, [[61, -152], [62.5, -147], [61.5, -141]]],                                 // Alaska Range
  [0.35, 1.8, [[34, -84.5], [36, -82], [38, -80], [40, -78], [42, -75], [44, -72], [46, -69]]], // Appalachians
  [0.75, 1.4, [[44, 7], [45.8, 7], [46.5, 8.5], [46.7, 10.5], [47, 12.5], [47.4, 14.5]]], // Alps
  [0.55, 1.0, [[42.8, -1.5], [42.6, 0.5], [42.5, 2.5]]],                                // Pyrenees
  [0.4, 1.3, [[48.7, 18.5], [49.3, 21], [48.5, 24], [46.5, 25.5], [45.5, 24], [45, 22]]], // Carpathians
  [0.7, 1.2, [[43.5, 40], [43, 43], [42.3, 46], [41.5, 48.5]]],                         // Caucasus
  [0.4, 1.6, [[68, 66], [64, 59.5], [60, 59], [56, 59], [52, 58.5]]],                   // Urals
  [0.45, 2.0, [[69, 19], [66, 15], [63, 11], [61, 8.5], [59.5, 6.5]]],                  // Scandinavian mountains
  [0.55, 1.6, [[31, -8], [32, -5], [33.5, -2], [35, 2], [36, 6]]],                      // Atlas
  [0.6, 3.5, [[13, 38], [10, 38.5], [8, 39]]],                                          // Ethiopian highlands
  [0.6, 1.4, [[3, 36.5], [0, 37], [-3, 37.3]]],                                          // East African mountains (Kilimanjaro)
  [0.55, 1.8, [[37, 45], [34, 47], [31, 50], [28, 53], [27, 56]]],                      // Zagros
  [0.45, 1.6, [[-15, 145], [-20, 147], [-25, 150], [-30, 152], [-35, 149], [-37.5, 146]]], // Great Dividing Range
  [0.6, 1.0, [[-41.5, 172.5], [-43.5, 170.5], [-45, 168.5]]],                           // Southern Alps (New Zealand)
  [0.5, 1.0, [[36, 137.5], [38, 140], [40, 140.5]]],                                    // Japan
];

// Big rivers: [[lat, lon], ...] from the mouth to the source.
const RIVERS = [
  ["Nile", [[31.4, 31.1], [30, 31.2], [27, 31], [24, 32.9], [21, 30.5], [18.5, 31.8], [15.6, 32.5], [12, 32.7], [9.5, 30.5], [5, 31.6], [2.2, 31.4], [0.3, 33]]],
  ["Amazon", [[-0.5, -50], [-1.5, -54], [-2.5, -56], [-3.2, -60], [-3.5, -63], [-3.3, -66], [-4, -69], [-4.5, -73], [-6, -75.5]]],
  ["Mississippi", [[29.2, -89.3], [30.5, -91.2], [32.3, -91], [35, -90], [37, -89.2], [38.6, -90.2], [41.5, -91], [44, -92], [47, -95]]],
  ["Missouri", [[38.6, -90.2], [39.1, -94.6], [41.3, -96], [43, -98.5], [46.8, -100.8], [47.8, -104], [47, -110]]],
  ["Yangtze", [[31.4, 121.8], [31.8, 119], [30.5, 117], [30.3, 114.3], [29.5, 112.5], [30.3, 111], [29.6, 106.5], [28.8, 104.6], [27, 102], [29, 99], [32.5, 97], [34, 93]]],
  ["Yellow River", [[37.7, 119], [36.7, 116.8], [34.9, 113.6], [34.6, 110.3], [37, 110.4], [40.3, 110], [40.8, 107], [38.5, 106.3], [36, 103.8], [34.5, 101.5]]],
  ["Danube", [[45.2, 29.7], [44.2, 28], [43.7, 24.6], [44.8, 20.5], [45.3, 19], [47.5, 19.05], [48.1, 17.1], [48.2, 16.4], [48.3, 14.3], [48.6, 12], [48.2, 9.5], [48, 8.2]]],
  ["Rhine", [[51.9, 4.5], [51.8, 6], [50.4, 7.6], [49, 8.3], [47.6, 7.6]]],
  ["Volga", [[46, 48], [48.7, 44.5], [51.5, 46], [53.2, 50.1], [55.8, 49.1], [56.3, 44], [57.6, 39.9], [57, 35]]],
  ["Ganges", [[22.2, 88.3], [24.5, 87.9], [25.6, 85.1], [25.4, 82.9], [26.4, 80.3], [27.2, 78], [29.9, 78.2], [30.9, 78.7]]],
  ["Indus", [[24, 67.5], [25.4, 68.4], [27.7, 68.8], [30, 71], [33, 71.5], [35.5, 74.5], [34.5, 77]]],
  ["Mekong", [[10, 106.5], [11.5, 105], [14, 105.8], [16, 105.5], [18, 102.5], [20.2, 100.4], [22, 101], [26, 99], [30, 98]]],
  ["Congo", [[-6, 12.3], [-4.3, 15.3], [-2, 16.5], [0, 18], [1.5, 20.5], [1.8, 23.5], [0.5, 25.2], [-2.5, 25.8], [-5, 26.8]]],
  ["Niger", [[5.3, 6.2], [7.8, 6.7], [9.5, 4.5], [12.5, 3.3], [16.3, -0.1], [16.7, -3], [14.5, -4.5], [12.6, -8], [10.5, -10]]],
  ["Yenisei", [[71.5, 83.5], [66, 87], [61, 90], [58, 92.5], [56, 92.8]]],
  ["Murray", [[-35.5, 139.3], [-34.2, 140.7], [-34.6, 143.5], [-35.9, 144.5], [-36.1, 147]]],
];

// Big lakes, each made of a few round pieces: [lat, lon, radius in degrees].
const LAKES = [
  [47.6, -88.5, 1.3], [47.4, -86.2, 1.0],                   // Superior
  [44, -87, 0.8], [42.6, -87.2, 0.6], [45.3, -86.6, 0.6],   // Michigan
  [44.8, -82.3, 1.0], [45.6, -81, 0.6],                     // Huron
  [42.2, -81.2, 0.5], [41.9, -82.6, 0.4],                   // Erie
  [43.6, -77.8, 0.5],                                       // Ontario
  [51.9, 104.8, 0.35], [52.8, 106.6, 0.45], [53.8, 108.2, 0.45], [55.2, 109.4, 0.35], // Baikal
  [-1, 33, 1.3], [-0.6, 32.3, 0.7],                         // Victoria
  [-4.5, 29.5, 0.35], [-6.5, 30, 0.35], [-8, 30.8, 0.3],    // Tanganyika
  [-11, 34.4, 0.35], [-13, 34.6, 0.3],                      // Malawi
  [61, 31.5, 0.6],                                           // Ladoga
  [-15.8, -69.4, 0.4],                                       // Titicaca
  [66, -121, 1.0], [61.6, -114, 0.8], [52.5, -97.8, 0.6],    // Great Bear, Great Slave, Winnipeg
];

const DESERTS = [
  [23, 10, 13], [21, 28, 9], [23, 47, 8], [-25, 131, 10], [42, 104, 7], [-23, 21, 5],
  [-23, -69, 3], [33, -112, 5], [27, 71, 4], [39, 83, 5], [31, 57, 5],
];
// Other kinds of land, roughly where they really are: [lat, lon, radius].
const STEPPES = [[48, 65, 9], [47, 103, 5], [42, -101, 7], [50, -105, 4], [-34, -62, 5], [48, 33, 5], [-45, -68, 4], [-30, 26, 3]];
const MEDITERRANEAN = [[38, -5, 3], [42, 13, 3], [39, 22, 3], [36.5, 34, 2.5], [35, 9, 2], [36, -120, 3], [-33, -71, 2], [-33.8, 19, 2], [-32, 116.5, 2.5], [-35, 138.5, 2]];
const WETLANDS = [[7.5, 30.5, 2], [-17.5, -57, 3], [-19.3, 22.8, 1.5], [26, -80.8, 1], [61, 73, 5], [31, 47, 1], [22, 89.5, 1.2], [29.5, -90, 1], [45.2, 29.5, 0.7], [-3, -60, 2]];
const PLACE_V = (list) => list.map(([lat, lon, r, s]) => ({ dir: fromLatLon(lat, lon), r: THREE.MathUtils.degToRad(r), s: s === undefined ? 1 : s }));
const DESERT_V = PLACE_V(DESERTS), LAKE_V = PLACE_V(LAKES);
const STEPPE_V = PLACE_V(STEPPES), MED_V = PLACE_V(MEDITERRANEAN), WET_V = PLACE_V(WETLANDS);
function strengthAt(n, list) {
  let best = 0;
  for (const p of list) { const k = 1 - n.angleTo(p.dir) / p.r; if (k > 0) best = Math.max(best, k * p.s); }
  return best;
}

// Mountains and rivers are drawn once into small maps (0.25° cells), so
// looking them up later is fast.
const GRID = { w: 1440, h: 720, step: 0.25 };
const MOUNT_MAP = new Float32Array(GRID.w * GRID.h);
const RIVER_MAP = new Float32Array(GRID.w * GRID.h).fill(2); // distance to a river, in degrees (2 = far)
function stampLine(points, radius, write) {
  // walk along the line in small steps and touch every cell within radius
  for (let s = 0; s < points.length - 1; s++) {
    const [la0, lo0] = points[s], [la1, lo1] = points[s + 1];
    const len = Math.hypot(la1 - la0, (lo1 - lo0) * Math.cos(THREE.MathUtils.degToRad((la0 + la1) / 2)));
    const steps = Math.max(1, Math.ceil(len / 0.15));
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, la = la0 + (la1 - la0) * t, lo = lo0 + (lo1 - lo0) * t;
      const cosL = Math.max(Math.cos(THREE.MathUtils.degToRad(la)), 0.2);
      const rx = Math.ceil(radius / cosL / GRID.step), ry = Math.ceil(radius / GRID.step);
      const cx = Math.floor((lo + 180) / GRID.step), cy = Math.floor((90 - la) / GRID.step);
      for (let dy = -ry; dy <= ry; dy++) {
        const y = cy + dy; if (y < 0 || y >= GRID.h) continue;
        for (let dx = -rx; dx <= rx; dx++) {
          const x = ((cx + dx) % GRID.w + GRID.w) % GRID.w;
          const d = Math.hypot(dy * GRID.step, dx * GRID.step * cosL);
          if (d <= radius) write(y * GRID.w + x, d);
        }
      }
    }
  }
}
// Dec 7: ridges are wider (x2) and peaks lower (see surfaceRadius), so slopes are
// walkable hills, not walls (the steepest slope in the Alps was about 81 degrees).
const RIDGE_WIDEN = 2.0;
RIDGES.forEach(([str, width, pts]) => stampLine(pts, width * RIDGE_WIDEN, (i, d) => {
  const k = 1 - d / (width * RIDGE_WIDEN), v = str * k * k * (3 - 2 * k); // smooth falloff
  if (v > MOUNT_MAP[i]) MOUNT_MAP[i] = v;
}));
RIVERS.forEach(([, pts]) => stampLine(pts, 1.6, (i, d) => { if (d < RIVER_MAP[i]) RIVER_MAP[i] = d; }));
function gridAt(map, lat, lon) { // smooth lookup
  const x = (lon + 180) / GRID.step - 0.5, y = THREE.MathUtils.clamp((90 - lat) / GRID.step - 0.5, 0, GRID.h - 1.001);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const at = (xx, yy) => map[yy * GRID.w + ((xx % GRID.w) + GRID.w) % GRID.w];
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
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
function landAt(n) {
  const { lat, lon } = toLatLon(n);
  let coast = coastDistance(lat, lon) + (fbm(n, 9) - 0.5) * 0.9; // degrees from the coast
  const lake = strengthAt(n, LAKE_V);
  if (lake > 0) coast = Math.min(coast, -lake * 3 + 0.2);         // a few big lakes
  const land = coast > 0;
  const value = coast / 6;                                         // 0 at the coast, 1 = far inland
  const ridge = gridAt(MOUNT_MAP, lat, lon);
  const mount = land ? Math.min(1, ridge * (0.75 + fbm(n, 6) * 0.5)) : 0; // broad noise: round peaks, not spikes
  const river = land ? gridAt(RIVER_MAP, lat, lon) : 2;                     // degrees to the nearest big river
  const alat = Math.abs(lat);
  // 12 kinds of land (biome). The order matters: the first rule that fits wins.
  //   snow (ice), mountain, tundra, desert, wetland, jungle, savanna,
  //   mediterranean, grassland, taiga, forest, meadow
  const wobble = (fbm(n, 5) - 0.5) * 0.5;
  const dry = strengthAt(n, DESERT_V) + wobble;
  const eastAfrica = lon > 30 && lon < 45 && lat > -12 && lat < 12;
  let biome;
  if (lat < -62 || lat > 78 || (lat > 60 && lon > -60 && lon < -15 && coast > 1.0)) biome = "snow";
  else if (mount > 0.55) biome = "mountain";
  else if (lat > 66 || lat < -52 || (lat > 60 && (lon < -95 || lon > 140)) || (mount > 0.33 && alat > 25)) biome = "tundra";
  else if (dry > 0.25) biome = "desert";
  else if (strengthAt(n, WET_V) + wobble > 0.3) biome = "wetland";
  else if (alat < 10 && !eastAfrica) biome = "jungle";
  else if (alat < 23) biome = "savanna";
  else if (strengthAt(n, MED_V) + wobble > 0.25 || (lat > 35 && lat < 44 && lon > -10 && lon < 37 && coast < 3.5)) biome = "mediterranean";
  else if (strengthAt(n, STEPPE_V) + wobble > 0.25) biome = "grassland";
  else if (lat > 52) biome = "taiga";
  else biome = fbm(n, 6) > 0.5 ? "forest" : "meadow";
  // A green valley along big rivers in dry land (like the Nile).
  if (river < 0.45 && (biome === "desert" || biome === "savanna" || biome === "grassland" || biome === "mediterranean")) biome = "meadow";
  return { land, value, coast, mount, river, biome, name: continentName(lat, lon), lat, lon };
}

function surfaceRadius(n) { // how far the ground is from the center
  const info = landAt(n);
  if (!info.land) return R - 0.09 - Math.min(-info.coast / 4, 1) * 0.45; // shallow near the coast (but clearly under the water, so it does not flicker)
  // Land rises slowly from the beach, so coasts are gentle slopes, not cliffs.
  const rise = THREE.MathUtils.smoothstep(info.coast, 0, 2.2);
  const hills = Math.max((fbm(n, 11) - 0.4) * 0.12, 0) * rise;
  const ice = info.biome === "snow" && (info.lat < -62 || info.lat > 64) ? THREE.MathUtils.smoothstep(info.coast, 0.5, 10) * 0.45 : 0; // ice domes
  return R + 0.03 + rise * 0.15 + Math.min(info.value, 1) * 0.08 + hills + info.mount * 0.65 + ice; // mountains up to 0.65 (was 1.1)
}

// ---------------------------------------------------------------------
// 3. Build the planet: land, water, air glow, stars
// ---------------------------------------------------------------------

const C = (h) => new THREE.Color(h);
// Colors chosen from my references (NAIAD, Sandcastle, the Atoll): soft,
// warm and a little faded, not too bright.
const COLORS = {
  meadow: [C("#a9cc78"), C("#97c06c")], forest: [C("#73a865"), C("#669a5c")],
  taiga: [C("#6b9a72"), C("#5f8c69")], jungle: [C("#5d9e5c"), C("#518f52")],
  savanna: [C("#d3c487"), C("#c6b979")], desert: [C("#ecd3a0"), C("#e3c48c")],
  snow: [C("#f4f6f4"), C("#e4ecef")], mountain: [C("#b4a7ad"), C("#a598a0")],
  tundra: [C("#b9c29a"), C("#a9b48c")], grassland: [C("#cdd189"), C("#bfc67b")],
  mediterranean: [C("#c3c48a"), C("#b1b87d")], wetland: [C("#8fb886"), C("#7fab7d")],
  sand: C("#f0dcae"), rockSnow: C("#f6f7f6"),
  shallow: C("#9fe0d6"), deep: C("#3d7fa8"),
};

// Ground color at one point (soft mixes, so it looks painted, not tiled).
function groundColor(n, info, out) {
  if (!info.land) return out.copy(COLORS.deep).lerp(COLORS.shallow, Math.max(0, 1 + info.coast / 4));
  const pair = COLORS[info.biome];
  out.copy(pair[0]).lerp(pair[1], fbm(n, 14));
  if (info.mount > 0.3 && info.biome !== "mountain") out.lerp(COLORS.mountain[0], Math.min(1, (info.mount - 0.3) * 1.6));
  if (info.mount > 0.72) out.lerp(COLORS.rockSnow, Math.min(1, (info.mount - 0.72) * 5));
  if (info.biome !== "snow" && info.mount < 0.3) out.lerp(COLORS.sand, 1 - THREE.MathUtils.smoothstep(info.coast, 0.25, 0.9)); // beach
  return out;
}

function buildPlanet() {
  // One pass per unique point (many triangles share a point), so it is fast,
  // and normals are averaged so the ground is smooth.
  const geo = new THREE.IcosahedronGeometry(R, 72); // r128: detail = segments per edge
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cache = new Map(), keys = new Array(pos.count);
  const v = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const key = Math.round(v.x * 1e5) + "," + Math.round(v.y * 1e5) + "," + Math.round(v.z * 1e5);
    keys[i] = key;
    let c = cache.get(key);
    if (!c) {
      const info = landAt(v);
      groundColor(v, info, col);
      c = { r: surfaceRadius(v), col: [col.r, col.g, col.b], n: new THREE.Vector3() };
      cache.set(key, c);
    }
    pos.setXYZ(i, v.x * c.r, v.y * c.r, v.z * c.r);
    colors.set(c.col, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();           // face normals...
  const nor = geo.attributes.normal, t = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) cache.get(keys[i]).n.add(t.fromBufferAttribute(nor, i));
  for (let i = 0; i < pos.count; i++) { const n = cache.get(keys[i]).n; t.copy(n).normalize(); nor.setXYZ(i, t.x, t.y, t.z); } // ...averaged
  const ground = new THREE.Mesh(geo, addSeasons(paint({ vertexColors: true, brush: 0.2 }), false));
  ground.receiveShadow = true;
  scene.add(ground);

  // Water: color by depth, white foam along the coast, gentle movement.
  const wgeo = new THREE.IcosahedronGeometry(R, 56);
  const wpos = wgeo.attributes.position, coastAttr = new Float32Array(wpos.count);
  const wc = new Map();
  for (let i = 0; i < wpos.count; i++) {
    v.fromBufferAttribute(wpos, i).normalize();
    const key = Math.round(v.x * 1e5) + "," + Math.round(v.y * 1e5) + "," + Math.round(v.z * 1e5);
    let c = wc.get(key);
    if (c === undefined) { c = landAt(v).coast; wc.set(key, c); }
    coastAttr[i] = c;
  }
  wgeo.setAttribute("coast", new THREE.BufferAttribute(coastAttr, 1));
  const waterMat = new THREE.MeshToonMaterial({ gradientMap: GRAD, color: "#ffffff", transparent: true, opacity: 0.9 });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.time = waterTime;
    shader.vertexShader = "uniform float time;\nattribute float coast;\nvarying float vCoast;\nvarying vec3 vWP;\n" + shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n  vCoast = coast;\n  float wv = sin(position.x * 2.1 + time * 0.9) * sin(position.z * 1.7 + time * 0.7) + sin(position.y * 2.6 - time * 0.6);\n  transformed += normalize(position) * wv * 0.012;\n  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = "uniform float time;\nvarying float vCoast;\nvarying vec3 vWP;\n" + BRUSH_GLSL + "\n" + shader.fragmentShader.replace("#include <color_fragment>",
      `#include <color_fragment>
  float depth = clamp(-vCoast / 6.0, 0.0, 1.0);
  vec3 shallow = vec3(0.62, 0.88, 0.84), mid = vec3(0.30, 0.66, 0.76), deep = vec3(0.20, 0.42, 0.64);
  vec3 wc = depth < 0.35 ? mix(shallow, mid, depth / 0.35) : mix(mid, deep, (depth - 0.35) / 0.65);
  // painted ripples: soft lighter streaks
  float rip = bNoise(vWP * vec3(6.0, 2.0, 6.0) + vec3(time * 0.15, 0.0, time * 0.1));
  wc += smoothstep(0.72, 0.82, rip) * 0.07;
  // foam along the coast: two soft white lines that move in and out
  float near = 1.0 - smoothstep(0.0, 1.1, -vCoast);
  float wave = 0.5 + 0.5 * sin(-vCoast * 9.0 + time * 1.4);
  float foam = near * smoothstep(0.78, 0.95, wave) + (1.0 - smoothstep(0.0, 0.25, -vCoast));
  wc = mix(wc, vec3(0.98, 0.99, 0.97), clamp(foam, 0.0, 1.0) * 0.85);
  diffuseColor.rgb = wc * (0.93 + 0.1 * brush(vWP));
  diffuseColor.a = mix(0.72, 0.95, depth);`);
  };
  waterMat.customProgramCacheKey = () => "water";
  scene.add(new THREE.Mesh(wgeo, waterMat));

  // A soft glow of air around the planet: brighter at the edge, clear in the middle.
  glow = new THREE.Mesh(new THREE.SphereGeometry(R * 1.09, 64, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { glowColor: { value: new THREE.Color("#8fd8ff") }, strength: { value: 1 } },
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 glowColor; uniform float strength; varying vec3 vN; varying vec3 vV; void main(){ float rim = 1.0 - max(dot(vN, vV), 0.0); gl_FragColor = vec4(glowColor, pow(rim, 3.5) * 0.85 * strength); }",
  }));
  scene.add(glow);
}
const waterTime = { value: 0 };
let glow = null;
buildPlanet();

// Rivers: a soft ribbon lying on the ground, wider near the sea. Like the coast:
// deeper blue in the middle, light shallow water, a pale rim, then a wet sand bank
// that fades into the grass (Dec 7: the old ribbon looked like a hose).
// The ground mesh is too coarse to carve rivers, so they are drawn on top.
const riverMat = new THREE.MeshBasicMaterial({ color: "#7fc7d4", transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
riverMat.onBeforeCompile = (sh) => { // colors across the river, and a slow, faint shimmer
  sh.uniforms.time = waterTime;
  sh.vertexShader = "attribute float along;\nvarying float vAlong;\nvarying float vSide;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vAlong = along; vSide = uv.y;");
  sh.fragmentShader = "uniform float time;\nvarying float vAlong;\nvarying float vSide;\n" + sh.fragmentShader.replace("#include <color_fragment>",
    `#include <color_fragment>
  float d = abs(vSide * 2.0 - 1.0);                         // 0 in the middle, 1 at the outer edge of the bank
  float w = d / 0.56;                                       // 0..1 across the water
  vec3 water = mix(vec3(0.33, 0.64, 0.74), vec3(0.62, 0.86, 0.84), smoothstep(0.15, 1.0, w));
  water += (sin(vAlong * 9.0 - time * 0.7 + vSide * 3.0) * 0.5 + 0.5) * 0.035 * (1.0 - w); // faint moving light
  float rim = smoothstep(0.44, 0.54, d) * (1.0 - smoothstep(0.56, 0.66, d));
  vec3 bank = vec3(0.86, 0.81, 0.64);
  vec3 col = d < 0.56 ? water : bank;
  col = mix(col, vec3(0.94, 0.97, 0.93), rim * 0.8);
  diffuseColor.rgb = col;
  diffuseColor.a *= d < 0.56 ? 0.95 : 0.75 * (1.0 - smoothstep(0.62, 1.0, d));`);
};
riverMat.customProgramCacheKey = () => "river";
const riverLines = []; // dense points along each river, for sounds and the map
const RIVER_ACROSS = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1];
RIVERS.forEach(([name, pts]) => {
  const dense = [];
  for (let s = 0; s < pts.length - 1; s++) {
    const a = fromLatLon(pts[s][0], pts[s][1]), b = fromLatLon(pts[s + 1][0], pts[s + 1][1]);
    const steps = Math.max(2, Math.ceil(a.angleTo(b) / THREE.MathUtils.degToRad(0.12)));
    for (let k = 0; k < steps; k++) dense.push(a.clone().lerp(b, k / steps).normalize());
  }
  dense.push(fromLatLon(...pts[pts.length - 1]));
  riverLines.push({ name, dense });
  const pos = [], uv = [], along = [], idx = [];
  dense.forEach((n, i) => {
    const next = dense[Math.min(i + 1, dense.length - 1)], prev = dense[Math.max(i - 1, 0)];
    const dir = next.clone().sub(prev).normalize();
    const side = new THREE.Vector3().crossVectors(n, dir).normalize();
    const t = i / (dense.length - 1);
    const width = THREE.MathUtils.lerp(0.075, 0.025, t) * 1.8;  // water + bank; wide at the mouth, thin at the source
    // Seven points across, each one on the ground (so it does not float on slopes), with soft wavy edges.
    RIVER_ACROSS.forEach((a, j) => {
      const wob = 1 + (fbm(n.clone().multiplyScalar(a < 0 ? 1 : 1.7), 40) - 0.5) * 0.5 * Math.abs(a);
      const q = n.clone().addScaledVector(side, (a * width * wob) / R).normalize();
      const p = q.multiplyScalar(Math.max(surfaceRadius(q), R) + 0.02); // a little above the ground, so it does not flicker
      pos.push(p.x, p.y, p.z); uv.push(t, (a + 1) / 2); along.push(i * 0.12);
    });
    const C7 = RIVER_ACROSS.length;
    if (i > 0) for (let j = 0; j < C7 - 1; j++) { const a = (i - 1) * C7 + j, b = i * C7 + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("along", new THREE.Float32BufferAttribute(along, 1));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, riverMat);
  mesh.renderOrder = 2;
  scene.add(mesh);
});
function nearRiver(n, within = 0.35) { // is this spot near a river? (world units)
  for (const r of riverLines) for (let i = 0; i < r.dense.length; i += 3) if (r.dense[i].angleTo(n) * R < within) return r.name;
  return null;
}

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

// A clearing kept free (no houses, trees or rocks) around the together stones,
// so they are easy to see. (Bug fix: a house once stood right on top of them.)
const CLEARING = { dir: fromLatLon(51.3, 12), r: 0.45 };
// One big natural landmark per continent (Dec 6, "each continent feels different").
// Built in 7j; listed here so trees and houses keep away from them.
const LANDMARKS = [
  { name: "Europe", kind: "windmill", lat: 48.5, lon: 31.0, r: 0.8, text: "A windmill on a quiet hill." },
  { name: "Asia", kind: "blossom", lat: 31.0, lon: 112.0, r: 1.0, text: "A grove of blossom trees." },
  { name: "Africa", kind: "baobab", lat: -16.0, lon: 28.0, r: 0.8, text: "A giant baobab tree, older than anyone remembers." },
  { name: "North America", kind: "redwood", lat: 45.0, lon: -116.0, r: 0.8, text: "A redwood so tall it touches the clouds." },
  { name: "South America", kind: "waterfall", lat: -25.6, lon: -54.4, r: 0.9, text: "A waterfall in the green forest." },
  { name: "Oceania", kind: "redrock", lat: -25.3, lon: 131.0, r: 1.5, text: "A great red rock in the quiet desert." },
].map((l) => ({ ...l, dir: fromLatLon(l.lat, l.lon) }));
function inClearing(n) {
  return n.angleTo(CLEARING.dir) * R < CLEARING.r || LANDMARKS.some((l) => n.angleTo(l.dir) * R < l.r);
}

// Where the boat docks are (built in 7f). Listed here so houses can keep away from them.
const DOCK_PLACES = [ // [name, lat, lon]: near real crossings
  ["Gibraltar", 36.3, -5.6], ["Brittany", 48.4, -4.6], ["Dover", 51.1, 1.3], ["Calais", 50.95, 1.85],
  ["Tangier", 35.7, -5.9], ["Dakar", 14.7, -17.3], ["Cape Town", -33.9, 18.5],
  ["New York", 40.6, -74], ["San Francisco", 37.8, -122.5], ["Miami", 25.8, -80.2],
  ["Rio de Janeiro", -22.9, -43.2], ["Lima", -12.05, -77.15],
  ["Singapore", 1.3, 103.9], ["Busan", 35.1, 129.05], ["Kobe", 34.65, 135.2],
  ["Sydney", -33.85, 151.25], ["Darwin", -12.45, 130.85],
];
const DOCK_SHORES = DOCK_PLACES.map(([, lat, lon]) => findShore(lat, lon)); // the exact shore spot of each dock (or null)

// Find a random spot that passes a test (seeded), outside the clearing.
function findSpot(test, tries = 400) {
  for (let i = 0; i < tries; i++) {
    const n = randomDir(worldRandom);
    if (inClearing(n)) continue;
    const info = landAt(n);
    if (test(info, n)) return { n, info };
  }
  return null;
}

// Each "part" is one instanced mesh: geometry, color, how it sits on the item.
function instanced(geo, color, max, opts = {}) {
  const mat = paint({ color, ...opts });
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.count = 0;
  mesh.castShadow = true;
  mesh.frustumCulled = false; // instances are all over the planet, not near the mesh's own center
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
  // Rounder, softer plants (like the references): bushy trees made of a few
  // leaf balls, pines made of soft tiers, cacti with arms.
  const S = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
  // Performance: only the big leaf ball is round (detail 1, 80 triangles); the small ones are simple (detail 0, 20 triangles).
  const bushGeo = mergeShapes([[S(0.24), M4(0, 0.5, 0)], [S(0.18, 0), M4(0.15, 0.42, 0.05)], [S(0.17, 0), M4(-0.13, 0.44, -0.06)], [S(0.15, 0), M4(0.02, 0.66, -0.03)]]);
  const pineGeo = mergeShapes([[new THREE.ConeGeometry(0.24, 0.36, 9), M4(0, 0.36, 0)], [new THREE.ConeGeometry(0.19, 0.3, 9), M4(0, 0.55, 0)], [new THREE.ConeGeometry(0.13, 0.26, 9), M4(0, 0.72, 0)]]);
  const acaciaGeo = mergeShapes([[S(0.3, 1), M4(0, 0.4, 0, 1, 0.28, 1)], [S(0.18, 1), M4(0.18, 0.43, 0.05, 1, 0.3, 1)]]);
  const cactusGeo = mergeShapes([[new THREE.CylinderGeometry(0.06, 0.07, 0.46, 9), M4(0, 0.23, 0)], [S(0.06, 1), M4(0, 0.46, 0)],
    [new THREE.CylinderGeometry(0.035, 0.035, 0.16, 8), M4(0.1, 0.27, 0)], [new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), M4(0.06, 0.2, 0, 1, 1, 1).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))],
    [new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), M4(-0.09, 0.32, 0)], [new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), M4(-0.05, 0.27, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2))]]);
  const trunk = instanced(new THREE.CylinderGeometry(0.035, 0.055, 0.34, 7), "#9a7558", 3000);
  // Round trees and pines use KayKit shapes (models/kaykit.js, CC0), two of each, painted with our own colors.
  // Trunks are a warm brown-orange (between KayKit's orange and our old brown).
  const kay = (name, part) => {
    const d = window.KAYKIT[name + "_Color1"][part], g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(d.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(d.n, 3));
    g.setIndex(d.i);
    return g;
  };
  const KAY_TRUNK = "#b0714c", SAV_GREEN = C("#9fb064"); // savanna leaves: the old dry olive green
  const roundTrunks = ["Tree_1_A", "Tree_1_B"].map((n) => instanced(kay(n, "trunk"), "#ffffff", 700)); // colored per tree (darker in winter)
  const roundLeaves = ["Tree_1_A", "Tree_1_B"].map((n) => instanced(kay(n, "leaf"), "#ffffff", 700));
  const pineTrunks = ["Tree_4_A", "Tree_4_B"].map((n) => instanced(kay(n, "trunk"), KAY_TRUNK, 650));
  const pineLeaves = ["Tree_4_A", "Tree_4_B"].map((n) => instanced(kay(n, "leaf"), "#ffffff", 650));
  pineLeaves.forEach((mesh) => addSeasons(mesh.material, true)); // snow on pines in winter
  const ROUND_SIZE = new THREE.Matrix4().makeScale(0.8, 0.8, 0.8), PINE_SIZE = new THREE.Matrix4().makeScale(0.9, 0.9, 0.9);
  // Dec 8: jungle (KayKit Tree_2, big blocky crowns), savanna (Tree_3, a wide umbrella), tundra shrubs (Bush_1, Bush_2), rocks (Rock_1, Rock_3).
  const jungleTrunks = ["Tree_2_A", "Tree_2_B"].map((n) => instanced(kay(n, "trunk"), KAY_TRUNK, 480));
  const jungleLeaves = ["Tree_2_A", "Tree_2_B"].map((n) => instanced(kay(n, "leaf"), "#ffffff", 480));
  const savTrunk = instanced(kay("Tree_3_A", "trunk"), KAY_TRUNK, 220), savLeaf = instanced(kay("Tree_3_A", "leaf"), "#ffffff", 220);
  const byWidth = (g, w) => { g.computeBoundingBox(); const b = g.boundingBox, k = w / Math.max(b.max.x - b.min.x, b.max.z - b.min.z); g.scale(k, k, k); return g; };
  const shrubs2 = ["Bush_1_A", "Bush_2_A"].map((n) => instanced(byWidth(kay(n, "leaf"), 0.28).scale(1, 0.6, 1), "#ffffff", 240)); // low and wide, like the old tundra bushes
  const rocks = ["Rock_1_A", "Rock_3_A"].map((n) => instanced(byWidth(kay(n, "trunk"), 0.24), "#ffffff", 400)); // a little smaller than the old stones (they looked big)
  const JUNGLE_SIZE = new THREE.Matrix4().makeScale(0.78, 0.78, 0.78), SAV_SIZE = new THREE.Matrix4().makeScale(0.75, 0.75, 0.75);
  const bush = instanced(bushGeo, "#ffffff", 1600);
  const cone = instanced(pineGeo, "#ffffff", 1000);
  addSeasons(cone.material, true); // snow on pines in winter
  const flat = instanced(acaciaGeo, "#a3ad62", 220);
  const cactus = instanced(cactusGeo, "#86ad6a", 260);
  const rock = instanced(new THREE.DodecahedronGeometry(0.18, 1), "#ffffff", 700);
  const ball = bush; // older name
  // Prepare color buffers while count is full size (needed in r128).
  [bush, cone, rock, ...roundLeaves, ...roundTrunks, ...pineLeaves, ...jungleLeaves, savLeaf, ...shrubs2, ...rocks].forEach((mesh) => { mesh.count = mesh.instanceMatrix.count; for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, C("#ffffff")); mesh.count = 0; });

  const plan = [ // biome, how many, what grows there
    ["taiga", 380, "pine"], ["forest", 360, "round"], ["jungle", 440, "jungle"], ["meadow", 130, "round"],
    ["savanna", 170, "flat"], ["desert", 220, "cactus"], ["mountain", 140, "pine"],
    ["tundra", 200, "shrub"], ["tundra", 60, "snowpine"], ["grassland", 70, "round"],
    ["mediterranean", 220, "med"], ["wetland", 160, "reed"], ["wetland", 60, "round"],
  ];
  const greens = [C("#6aa35e"), C("#7db466"), C("#5d955a"), C("#94bf6e")];
  const jungleGreens = [C("#4c9156"), C("#3f8250"), C("#58a05c")];
  const pineGreens = [C("#4f8a68"), C("#5a9672"), C("#467d60")];
  const snowPines = [C("#cfe0dc"), C("#bcd3cf")];
  const shrubs = [C("#8e9c78"), C("#a0a283"), C("#9c8c6e")];       // low tundra bushes
  const olives = [C("#9fae86"), C("#aab595")];                     // silvery olive trees
  const cypress = [C("#4f7351"), C("#5a7d58")];                    // tall thin dark trees
  const reedGeo = mergeShapes([0, 1, 2, 3, 4].map((k) => [new THREE.ConeGeometry(0.012, 0.22 + (k % 3) * 0.05, 4), M4(Math.cos(k * 1.3) * 0.03, 0.12, Math.sin(k * 1.3) * 0.03)]));
  const reed = instanced(reedGeo, "#86a56a", 200, { brush: 0.06 });
  // Trees whose leaves change with the seasons (used later for autumn and winter).
  const deciduous = [];
  const treeSpots = []; // where trees stand, so they can be solid (Dec 8, class play test)
  const TREE_R = { pine: 0.07, snowpine: 0.07, round: 0.08, jungle: 0.1, flat: 0.07, cactus: 0.05, med: 0.06 }; // trunk + a little, at size 0.48
  for (const [biome, count, kind] of plan) {
    for (let k = 0; k < count; k++) {
      const spot = findSpot((info) => info.land && info.biome === biome && info.coast > 0.6 && info.mount < 0.8, 60);
      if (!spot) continue;
      const s = (kind === "jungle" ? 0.5 : 0.36) + worldRandom() * 0.24;
      placeOnSurface(m, spot.n, -0.02, s, worldRandom() * 6.28);
      if (TREE_R[kind]) treeSpots.push({ n: spot.n.clone(), r: TREE_R[kind] * (s / 0.48) });
      const pick = (list) => list[Math.floor(worldRandom() * list.length)];
      if (kind === "pine" || kind === "snowpine") {
        const v = k % 2; // A or B; no extra random call, so the rest of the world stays where it was
        addInstance(pineTrunks[v], m, PINE_SIZE);
        addInstance(pineLeaves[v], m, PINE_SIZE, pick(kind === "snowpine" ? snowPines : pineGreens));
      } else if (kind === "round") {
        const v = k % 2, col = pick(greens);
        deciduous.push({ mesh: roundLeaves[v], i: roundLeaves[v].count, trunk: roundTrunks[v], ti: roundTrunks[v].count, col: col.clone(), lat: spot.info.lat });
        addInstance(roundTrunks[v], m, ROUND_SIZE, C(KAY_TRUNK));
        addInstance(roundLeaves[v], m, ROUND_SIZE, col);
      } else if (kind === "jungle") {
        const v = k % 2, col = pick(jungleGreens);
        addInstance(jungleTrunks[v], m, JUNGLE_SIZE);
        addInstance(jungleLeaves[v], m, JUNGLE_SIZE, col);
      } else if (kind === "flat") { // savanna: a wide umbrella tree
        addInstance(savTrunk, m, SAV_SIZE);
        addInstance(savLeaf, m, SAV_SIZE, SAV_GREEN);
      } else if (kind === "cactus") {
        addInstance(cactus, m, null);
      } else if (kind === "shrub") {
        addInstance(shrubs2[k % 2], m, null, pick(shrubs));
      } else if (kind === "med") {
        if (worldRandom() < 0.5) {
          addInstance(trunk, m, T(0, 0.1, 0));
          addInstance(cone, m, T(0, -0.1, 0).multiply(new THREE.Matrix4().makeScale(0.42, 1.5, 0.42)), pick(cypress));
        } else {
          addInstance(trunk, m, T(0, 0.12, 0));
          addInstance(bush, m, T(0, -0.08, 0).multiply(new THREE.Matrix4().makeScale(0.8, 0.7, 0.8)), pick(olives));
        }
      } else if (kind === "reed") {
        addInstance(reed, m, null);
      }
    }
  }
  reed.instanceMatrix.needsUpdate = true;

  // Grass tufts and little flower bushes on green land (small, many).
  const tuftGeo = mergeShapes([
    [new THREE.ConeGeometry(0.018, 0.13, 4), M4(0, 0.065, 0).multiply(new THREE.Matrix4().makeRotationZ(0.25))],
    [new THREE.ConeGeometry(0.018, 0.16, 4), M4(0.02, 0.08, 0.01)],
    [new THREE.ConeGeometry(0.018, 0.12, 4), M4(0.04, 0.06, -0.01).multiply(new THREE.Matrix4().makeRotationZ(-0.3))]]);
  const tuft = instanced(tuftGeo, "#ffffff", 2600, { brush: 0.08 });
  const posy = instanced(mergeShapes([[S(0.045, 0), M4(0, 0.04, 0)], [S(0.035, 0), M4(0.05, 0.03, 0.02)], [S(0.03, 0), M4(-0.04, 0.03, -0.02)]]), "#ffffff", 900, { brush: 0.05 }); // tiny, so detail 0 is enough
  [tuft, posy].forEach((mesh) => { mesh.count = mesh.instanceMatrix.count; for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, C("#ffffff")); mesh.count = 0; mesh.castShadow = false; });
  const grassCols = { meadow: C("#a6cc72"), forest: C("#8dba6a"), savanna: C("#d4c47e"), jungle: C("#7cb46a"), taiga: C("#86ad7c"),
    tundra: C("#bac29c"), grassland: C("#d6d78f"), mediterranean: C("#c2c48e"), wetland: C("#8fbc7c") }; // a bit lighter than the ground
  const posyCols = [C("#f4c95d"), C("#f3a6b6"), C("#ffffff"), C("#c8b2e6"), C("#f39a7a")];
  for (let k = 0; k < 2600; k++) {
    const spot = findSpot((info) => info.land && grassCols[info.biome] && info.coast > 0.4 && info.mount < 0.5, 20);
    if (!spot) continue;
    placeOnSurface(m, spot.n, -0.01, 0.55 + worldRandom() * 0.4, worldRandom() * 6.28);
    addInstance(tuft, m, null, grassCols[spot.info.biome]);
    if (k % 3 === 0 && ["meadow", "forest", "jungle", "grassland", "tundra", "mediterranean"].includes(spot.info.biome)) {
      if (inClearing(spot.n)) continue;
      placeOnSurface(m, spot.n.clone().applyAxisAngle(Y_AXIS, 0.004).normalize(), -0.01, 0.9 + worldRandom() * 0.5, worldRandom() * 6.28);
      addInstance(posy, m, null, posyCols[Math.floor(worldRandom() * posyCols.length)]);
    }
  }

  // In shallow water: lily pads (warm and mild places).
  const pad = instanced(mergeShapes([[new THREE.CylinderGeometry(0.07, 0.07, 0.008, 12, 1, false, 0.4, Math.PI * 2 - 0.4), M4()]]), "#7fb86a", 260, { brush: 0.1 });
  pad.castShadow = false;
  for (let k = 0; k < 260; k++) {
    const spot = findSpot((info) => !info.land && info.coast > -1.2 && info.coast < -0.35 && ["meadow", "forest", "jungle", "savanna"].includes(info.biome), 200);
    if (!spot) continue;
    const mm = new THREE.Matrix4(); const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, spot.n);
    mm.compose(spot.n.clone().multiplyScalar(R + 0.015), q.multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, worldRandom() * 6.28)), new THREE.Vector3(1, 1, 1).multiplyScalar(0.7 + worldRandom() * 0.8));
    addInstance(pad, mm, null);
  }

  // Snowy pines get a white top (a second cone mesh would cost more; tint the whole pine mesh per biome instead).
  // Rocks: grey in mountains and deserts, a few everywhere else.
  const rockCols = [C("#b5a8b3"), C("#c3b7bd"), C("#a69aa6")]; // soft lilac-grey stones, like NAIAD
  for (let k = 0; k < 480; k++) {
    const spot = findSpot((info) => info.land && (info.biome === "mountain" || info.biome === "desert" || info.biome === "tundra" || worldRandom() < 0.04), 30);
    if (!spot) continue;
    const s = 0.25 + worldRandom() * 0.5;
    placeOnSurface(m, spot.n, -0.04, new THREE.Vector3(s, s * 0.6, s), worldRandom() * 6.28);
    addInstance(rocks[k % 2], m, null, rockCols[Math.floor(worldRandom() * rockCols.length)]);
  }

  // Villages: small groups of houses in green places.
  // A house: walls, a two-sided roof, a door, two lit windows, a chimney.
  const roofGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.38, 3);
  roofGeo.rotateZ(Math.PI / 2); roofGeo.rotateX(-Math.PI / 2); roofGeo.scale(1, 0.72, 1.12);
  const wall = instanced(new THREE.BoxGeometry(0.32, 0.22, 0.28), "#ffffff", 400);
  const roof = instanced(roofGeo, "#ffffff", 400);
  const door = instanced(new THREE.BoxGeometry(0.07, 0.13, 0.012), "#ffffff", 400); // color per house: plain wood, or warm yellow if you can go in (set in 7d)
  const win = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.055, 0.012), addNightLight(new THREE.MeshBasicMaterial({ color: "#ffffff" }), "0.70, 0.78, 0.80", "1.0, 0.86, 0.52"), 800);
  win.count = 0; scene.add(win);
  const chim = instanced(new THREE.BoxGeometry(0.05, 0.12, 0.05), "#c99a86", 400);
  [wall, roof, door].forEach((mesh) => { mesh.count = 400; // make the color buffer full size first (three.js r128 sizes it at the first setColorAt)
    for (let i = 0; i < 400; i++) mesh.setColorAt(i, C("#ffffff")); mesh.count = 0; });
  // Colors from my references: cream and sand walls, faded terracotta, sea teal, sage and wood roofs.
  const wallCols = [C("#f5eee0"), C("#efe4cf"), C("#f3e6d3"), C("#e9e4d8")];
  const roofCols = [C("#d9937a"), C("#e0a98c"), C("#7fb3ad"), C("#9bb592"), C("#c9a27c"), C("#e8c49a")];
  const villages = [], houses = [];
  // Villages per continent (so every continent has some), plus one near the start.
  // (Dec 6: fewer villages than before, so the world feels less repeated.)
  const QUOTA = [["Europe", 5], ["Asia", 6], ["Africa", 4], ["North America", 4], ["South America", 3], ["Oceania", 3]];
  // No overlapping houses: a new house must keep this much space from every house
  // already placed (about one house of empty ground between two houses).
  const HOUSE_GAP = 0.3; // times (scale A + scale B); a house is about 0.24 x scale wide from its center
  const STARTS = [fromLatLon(48, 8), fromLatLon(48, 14)]; // where the travelers start (see makeTraveler below)
  const nearStart = (n) => STARTS.some((d) => distOnPlanet(d, n) < 0.8); // so E at the start calls, and does not open a door
  const nearDock = (n) => DOCK_SHORES.some((d) => d && distOnPlanet(d.n, n) < 0.75); // keep docks and boats free
  const roomFor = (at, sc) => houses.every((o) => distOnPlanet(o.dir, at) >= HOUSE_GAP * (o.scale + sc));
  const homeLike = (info) => info.land && ["meadow", "forest", "savanna", "taiga", "jungle", "grassland", "mediterranean"].includes(info.biome) && info.coast > 0.8 && info.mount < 0.3;
  const wanted = [{ near: fromLatLon(48.8, 8.3) }]; // the home village: just west of the start (the stones are north, the Alps south)
  QUOTA.forEach(([name, k]) => { for (let i = 0; i < k; i++) wanted.push({ name }); });
  for (const w of wanted) {
    let spot = null;
    if (w.near) { // the home village: a spot close to where the travelers start
      for (let t = 0; t < 400 && !spot; t++) {
        const n = w.near.clone().applyAxisAngle(randomDir(worldRandom), worldRandom() * 0.02).normalize();
        const info = landAt(n);
        if (homeLike(info) && !inClearing(n)) spot = { n, info };
      }
    } else {
      spot = findSpot((info) => homeLike(info) && info.name === w.name, 3000);
    }
    if (!spot) continue;
    villages.push(spot.n);
    const count = 2 + Math.floor(worldRandom() * 3);
    for (let h = 0; h < count; h++) {
      const sc = 0.95 + worldRandom() * 0.2; // Dec 7: houses about 75% of before, like the people
      let at = null;
      for (let t = 0; t < 8 && !at; t++) { // try a few spots around the village center
        const side = randomDir(worldRandom).cross(spot.n).normalize();
        const spread = w.near ? 0.3 : 0.75; // the home village stays close together, near the start
        const n = spot.n.clone().applyAxisAngle(side, (0.45 + worldRandom() * spread) / R).normalize();
        if (landAt(n).land && !inClearing(n) && !nearStart(n) && !nearDock(n) && roomFor(n, sc)) at = n;
      }
      if (!at) continue; // no free space left: this village stays smaller
      const yaw = worldRandom() * 6.28;
      const wallCol = wallCols[Math.floor(worldRandom() * wallCols.length)], roofCol = roofCols[Math.floor(worldRandom() * roofCols.length)];
      houses.push({ dir: at, yaw, scale: sc, name: landAt(at).name, biome: landAt(at).biome, wallCol, roofCol });
    }
  }
  // Dec 13 (Bruno, Dec 7: the world is a bit crowded): keep every house you can visit,
  // and only a few others (EXTRA_HOUSES per continent, the first ones placed, so the
  // home village stays). Doors are chosen from the houses later with the same rule
  // as here, so they do not change.
  const EXTRA_HOUSES = 3, doorUsed = {}, doorList = [], extraUsed = {};
  const keep = houses.filter((h) => {
    const isDoor = (doorUsed[h.name] || 0) < (ENTER_COUNT[h.name] || 0) && !doorList.some((d) => d.name === h.name && distOnPlanet(d.dir, h.dir) < 2);
    if (isDoor) { doorUsed[h.name] = (doorUsed[h.name] || 0) + 1; doorList.push(h); return true; }
    if ((extraUsed[h.name] || 0) < EXTRA_HOUSES) { extraUsed[h.name] = (extraUsed[h.name] || 0) + 1; return true; }
    return false;
  });
  houses.length = 0;
  // Dec 13 (my feedback: the houses all look the same): each continent has its own roof and wall
  // colors (picked with the same random number as before, so nothing else changes).
  const LOOK = {
    "Europe": { roof: ["#d9937a", "#b86f5a", "#8796a8"], wall: ["#f5eee0", "#efe4cf", "#f3e6d3"] },
    "Asia": { roof: ["#4f7f7a", "#b5524a", "#3f6670"], wall: ["#f3e6d3", "#e9e4d8", "#f5eee0"] },
    "Africa": { roof: ["#c9a46a", "#b8915a", "#d4b47a"], wall: ["#e8c49a", "#e0a98c", "#ecd2a8"] },
    "North America": { roof: ["#7f9aa6", "#9bb592", "#8a6f5a"], wall: ["#eef0ec", "#dfe8ea", "#f2efe6"] },
    "South America": { roof: ["#e07a4a", "#d9937a", "#c96a44"], wall: ["#f3d36b", "#9fd2c9", "#f2b4c0"] },
    "Oceania": { roof: ["#7fb3ad", "#8fb8d4", "#6fa3c0"], wall: ["#f6f1e6", "#efe4cf", "#fbf7ee"] },
  };
  const pick = (list, col) => list[Math.abs(Math.round((col.r * 7 + col.g * 13 + col.b * 17) * 10)) % list.length];
  for (const h of keep) {
    const look = LOOK[h.name];
    if (look) { h.roofCol = C(pick(look.roof, h.roofCol)); h.wallCol = C(pick(look.wall, h.wallCol)); }
    placeOnSurface(m, h.dir, -0.02, h.scale, h.yaw);
    addInstance(wall, m, T(0, 0.11, 0), h.wallCol);
    addInstance(roof, m, T(0, 0.3, 0), h.roofCol);
    addInstance(door, m, T(0, 0.065, 0.141), C("#7a6450")); // plain wooden door
    addInstance(win, m, T(-0.095, 0.13, 0.141)); addInstance(win, m, T(0.095, 0.13, 0.141));
    addInstance(chim, m, T(0.09, 0.38, -0.05));
    houses.push(h);
  }

  // Lighthouses on some coasts, with a light that slowly blinks.
  const tower = instanced(new THREE.CylinderGeometry(0.07, 0.1, 0.55, 14), "#f6f1e6", 30);
  const band = instanced(new THREE.CylinderGeometry(0.085, 0.09, 0.1, 14), "#e07a62", 30);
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

  [trunk, ...roundTrunks, ...roundLeaves, ...pineTrunks, ...pineLeaves, ...jungleTrunks, ...jungleLeaves, savTrunk, savLeaf, ...shrubs2, ...rocks, cone, bush, flat, cactus, rock, tuft, posy, pad, wall, roof, door, win, chim, tower, band, lamp].forEach((mesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  // Soft clouds drifting around the planet.
  const clouds = new THREE.Group();
  // Dec 13 (my feedback: the clouds looked like hexagon blocks): soft, round puffs, a big one in
  // the middle and smaller ones at the sides, with a flat bottom, like a cotton cloud. (The world's
  // random numbers are used exactly as before, so everything placed after the clouds stays put;
  // the extra puffs take their sizes from a random list of their own.)
  const cloudMat = paint({ color: "#ffffff", transparent: true, brush: 0.06 });
  const puffGeo = new THREE.SphereGeometry(1, 14, 10), cloudRnd = seededRandom(77);
  const PUFFS = [[0, 0, 0.1, 0.46], [-0.42, 0.06, 0.02, 0.33], [0.44, -0.05, 0.03, 0.35], [-0.76, 0, -0.06, 0.21], [0.8, 0.04, -0.05, 0.23], [0.08, -0.16, 0.28, 0.3], [-0.2, 0.18, 0.2, 0.26]];
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    const size = (0.35 + worldRandom() * 0.25) / 0.47; worldRandom(); worldRandom(); // (the same three numbers as before, for each of the 3 old puffs)
    worldRandom(); worldRandom(); worldRandom(); worldRandom(); worldRandom(); worldRandom();
    const count = 5 + Math.floor(cloudRnd() * 3), pos = [], nor = [];
    for (let j = 0; j < count; j++) {
      const [x, y, up, r] = PUFFS[j], k = r * size * (0.9 + cloudRnd() * 0.2);
      const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x * size, y * size, -(up * size) + k * 0.35), // local -z is up (the cloud looks at the earth's center)
        new THREE.Quaternion(), new THREE.Vector3(k * 1.1, k * 1.0, k * 0.85));                                // a little flatter
      const g2 = puffGeo.clone().applyMatrix4(m4).toNonIndexed();          // (keeps the smooth normals)
      pos.push(...g2.attributes.position.array); nor.push(...g2.attributes.normal.array);
    }
    const cg = new THREE.BufferGeometry(); // all puffs of one cloud in one mesh: one draw call per cloud
    cg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    c.add(new THREE.Mesh(cg, cloudMat));
    const n = randomDir(worldRandom);
    c.position.copy(n.multiplyScalar(R + 3.2 + worldRandom()));
    c.lookAt(0, 0, 0);
    clouds.add(c);
  }
  scene.add(clouds);
  return { treeSpots, clouds, cloudMat, lampMat, villages, houses, bush, deciduous, door };
}
const ENTER_COUNT = { "Europe": 3, "Asia": 3, "Africa": 3, "North America": 3, "South America": 2, "Oceania": 2 }; // houses you can visit
const { treeSpots, clouds, cloudMat, lampMat, villages, houses, bush: bushMesh, deciduous, door: doorMesh } = buildThings();

// Small animals that wander (sheep in meadows, deer in forests) and birds
// that circle in the sky. They are only for the feel of the world, so each
// computer moves its own (they may differ a little online).
const animals = (() => {
  const list = [];
  const S = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
  const leg = (x, z, h) => [new THREE.CylinderGeometry(0.012, 0.012, h, 6), M4(x, h / 2, z)];
  // A fluffy sheep: a cloud of wool balls, a dark face and legs.
  const wool = instanced(mergeShapes([[S(0.06, 0), M4(0, 0.09, 0)], [S(0.05, 0), M4(0.03, 0.1, 0.04)], [S(0.05, 0), M4(-0.03, 0.1, -0.04)], // small balls: detail 0
    [S(0.045, 0), M4(0.03, 0.08, -0.04)], [S(0.045, 0), M4(-0.03, 0.08, 0.04)], [S(0.04, 0), M4(0, 0.13, 0.0)]]), "#f7f3ea", 90, { brush: 0.06 });
  const sheepDark = instanced(mergeShapes([[S(0.032), M4(0, 0.1, 0.085, 0.9, 1, 1.2)], leg(0.03, 0.035, 0.06), leg(-0.03, 0.035, 0.06), leg(0.03, -0.035, 0.06), leg(-0.03, -0.035, 0.06),
    [S(0.012), M4(0.03, 0.12, 0.08)], [S(0.012), M4(-0.03, 0.12, 0.08)]]), "#4a4246", 90);
  // A deer: body, neck, head, legs, a white tail and small antlers.
  const deerBody = instanced(mergeShapes([[S(0.05), M4(0, 0.11, 0, 0.9, 0.85, 1.6)], [new THREE.CylinderGeometry(0.016, 0.022, 0.08, 7), M4(0, 0.16, 0.06).multiply(new THREE.Matrix4().makeRotationX(0.5))],
    [S(0.025), M4(0, 0.2, 0.085, 0.9, 0.9, 1.3)], leg(0.025, 0.05, 0.08), leg(-0.025, 0.05, 0.08), leg(0.025, -0.05, 0.08), leg(-0.025, -0.05, 0.08)]), "#b07a4a", 50);
  const deerLight = instanced(mergeShapes([[S(0.015), M4(0, 0.13, -0.08)], [new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), M4(0.012, 0.24, 0.08).multiply(new THREE.Matrix4().makeRotationZ(-0.4))],
    [new THREE.CylinderGeometry(0.004, 0.004, 0.05, 4), M4(-0.012, 0.24, 0.08).multiply(new THREE.Matrix4().makeRotationZ(0.4))]]), "#f1e6d4", 50);
  const deerEyes = instanced(mergeShapes([[S(0.006), M4(0.017, 0.21, 0.1)], [S(0.006), M4(-0.017, 0.21, 0.1)]]), "#2a2426", 50); // Dec 13: eyes
  // Ducks floating near the shore.
  const duckBody = instanced(mergeShapes([[S(0.035), M4(0, 0.02, 0, 1, 0.7, 1.35)], [S(0.02), M4(0, 0.055, 0.035)]]), "#f4efe4", 40);
  const duckHead = instanced(mergeShapes([[S(0.021), M4(0, 0.06, 0.037)]]), "#3f8a6a", 40);
  const duckBeak = instanced(mergeShapes([[new THREE.ConeGeometry(0.008, 0.02, 6), M4(0, 0.055, 0.062).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))]]), "#f0a040", 40);
  // Little koi fish under the water.
  const fishGeo = mergeShapes([[S(0.018), M4(0, 0, 0, 0.7, 0.5, 1.6)], [new THREE.ConeGeometry(0.014, 0.025, 5), M4(0, 0, -0.035).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))]]);
  const fish = instanced(fishGeo, "#ffffff", 120, { brush: 0.04 });
  fish.count = 120; for (let i = 0; i < 120; i++) fish.setColorAt(i, C("#ffffff")); fish.count = 0;
  [duckBody, duckHead, duckBeak, fish].forEach((mm) => { mm.castShadow = false; });

  const ANIMAL_SIZE = 0.75; // Dec 7: animals smaller, like the people and houses
  const add = (kind, test, count, parts, speed, lift = 0, size = 1) => {
    for (let k = 0; k < count; k++) {
      const spot = findSpot(test, 300);
      if (!spot) continue;
      const i = parts[0].count;
      parts.forEach((mm) => mm.count++);
      list.push({ kind, dir: spot.n.clone(), home: spot.n.clone(), head: worldRandom() * 6.28, test, parts, i, pause: 0, speed: speed * 0.8, lift, size: size * ANIMAL_SIZE });
    }
  };
  add("sheep", (info) => info.land && ["meadow", "savanna", "grassland", "mediterranean"].includes(info.biome) && info.coast > 0.8 && info.mount < 0.4, 80, [wool, sheepDark], 0.1);
  add("deer", (info) => info.land && ["forest", "taiga", "tundra"].includes(info.biome) && info.coast > 0.8 && info.mount < 0.4, 45, [deerBody, deerLight, deerEyes], 0.22, 0, 1.35);
  add("duck", (info) => !info.land && info.coast > -1.0 && info.coast < -0.3 && info.biome !== "snow", 40, [duckBody, duckHead, duckBeak], 0.06, 0.01);
  const fishCols = [C("#f08a4b"), C("#f4f0e6"), C("#e85d4a"), C("#f6c05a")];
  add("fish", (info) => !info.land && info.coast > -1.6 && info.coast < -0.4 && info.biome !== "snow" && info.biome !== "taiga", 120, [fish], 0.14, -0.06);
  list.filter((a) => a.kind === "fish").forEach((a) => fish.setColorAt(a.i, fishCols[a.i % fishCols.length]));
  fish.instanceColor.needsUpdate = true;

  // Animals of each continent (Dec 7): you can say hello to them, and they go in the album.
  // Each kind is two or three instanced parts (one color each). +z is the front.
  const cyl = (r, h, x, y, z, rx = 0) => [new THREE.CylinderGeometry(r, r, h, 6), M4(x, y, z).multiply(new THREE.Matrix4().makeRotationX(rx))];
  const legs4 = (x, z, r, h) => [cyl(r, h, x, h / 2, z), cyl(r, h, -x, h / 2, z), cyl(r, h, x, h / 2, -z), cyl(r, h, -x, h / 2, -z)];
  const kind = (parts) => parts.map(([shapes, color, max]) => { const m = instanced(mergeShapes(shapes), color, max); m.castShadow = true; return m; });
  const panda = kind([
    [[[S(0.06), M4(0, 0.08, 0, 1, 0.9, 1.3)], [S(0.045), M4(0, 0.13, 0.08)]], "#f6f3ec", 10],
    [[[S(0.016), M4(0.032, 0.17, 0.08)], [S(0.016), M4(-0.032, 0.17, 0.08)], [S(0.013), M4(0.018, 0.135, 0.118)], [S(0.013), M4(-0.018, 0.135, 0.118)],
      [S(0.03), M4(0, 0.085, 0.0, 1.35, 0.55, 0.6)], ...legs4(0.035, 0.045, 0.02, 0.06)], "#2f2b2c", 10]]);
  const koala = kind([
    [[[S(0.042), M4(0, 0.06, 0, 1, 1.1, 0.95)], [S(0.036), M4(0, 0.115, 0.03)], [S(0.02), M4(0.034, 0.145, 0.03)], [S(0.02), M4(-0.034, 0.145, 0.03)]], "#9c9ca4", 10],
    [[[S(0.012), M4(0.034, 0.145, 0.04)], [S(0.012), M4(-0.034, 0.145, 0.04)], [S(0.025), M4(0, 0.06, 0.03, 0.8, 1, 0.5)]], "#e9e6e0", 10],
    [[[S(0.011), M4(0, 0.11, 0.066, 1, 1.2, 1)]], "#3a3436", 10]]);
  const kangaroo = kind([
    [[[S(0.045), M4(0, 0.09, 0, 0.9, 1.3, 1)], [S(0.024), M4(0, 0.175, 0.035, 1, 1, 1.4)], cyl(0.012, 0.12, 0, 0.05, -0.08, 1.1),
      [new THREE.BoxGeometry(0.02, 0.015, 0.06), M4(0.025, 0.008, 0.02)], [new THREE.BoxGeometry(0.02, 0.015, 0.06), M4(-0.025, 0.008, 0.02)],
      [new THREE.ConeGeometry(0.01, 0.035, 5), M4(0.012, 0.205, 0.025)], [new THREE.ConeGeometry(0.01, 0.035, 5), M4(-0.012, 0.205, 0.025)]], "#c98d5a", 12],
    [[[S(0.028), M4(0, 0.085, 0.03, 0.9, 1.3, 0.6)], [S(0.007), M4(0, 0.172, 0.07)]], "#ead0b0", 12],
    [[[S(0.0055), M4(0.013, 0.183, 0.058)], [S(0.0055), M4(-0.013, 0.183, 0.058)]], "#2a2426", 12]]); // Dec 13: eyes
  const giraffe = kind([
    [[[S(0.05), M4(0, 0.16, 0, 0.9, 0.8, 1.5)], cyl(0.015, 0.2, 0, 0.27, 0.07, 0.35), [S(0.022), M4(0, 0.37, 0.11, 1, 1, 1.5)], ...legs4(0.028, 0.05, 0.01, 0.14)], "#e9c45e", 10],
    [[[S(0.012), M4(0.03, 0.18, 0.02)], [S(0.012), M4(-0.035, 0.17, -0.03)], [S(0.012), M4(0.02, 0.2, -0.05)], [S(0.011), M4(-0.02, 0.2, 0.04)], [S(0.01), M4(0, 0.25, 0.06)],
      cyl(0.004, 0.03, 0.01, 0.4, 0.1), cyl(0.004, 0.03, -0.01, 0.4, 0.1)], "#9a5f34", 10],
    [[[S(0.006), M4(0.016, 0.38, 0.125)], [S(0.006), M4(-0.016, 0.38, 0.125)]], "#2a2426", 10]]); // Dec 13: eyes
  // Dec 13 (my feedback: the elephant looked like blocks): a rounder body, a bigger head, a trunk
  // of three pieces that curls down and forward, big thin fan ears, thick legs, tusks, a tail, eyes.
  const seg = (r0, r1, h, x, y, z, rx) => [new THREE.CylinderGeometry(r1, r0, h, 7), M4(x, y, z).multiply(new THREE.Matrix4().makeRotationX(rx))];
  const elephant = kind([
    [[[S(0.085), M4(0, 0.135, -0.01, 1, 0.92, 1.25)], [S(0.058), M4(0, 0.165, 0.1)],
      seg(0.02, 0.016, 0.05, 0, 0.13, 0.15, 0.35), seg(0.016, 0.012, 0.05, 0, 0.09, 0.165, 0.05), seg(0.012, 0.009, 0.04, 0, 0.055, 0.175, -0.45),
      ...legs4(0.045, 0.05, 0.03, 0.09), cyl(0.005, 0.05, 0, 0.12, -0.12, -0.5)], "#9c9ca6", 10],
    [[[S(0.06), M4(0.07, 0.165, 0.075, 0.16, 1.05, 0.9)], [S(0.06), M4(-0.07, 0.165, 0.075, 0.16, 1.05, 0.9)]], "#8a8a96", 10],
    [[[new THREE.ConeGeometry(0.007, 0.045, 5), M4(0.022, 0.12, 0.15).multiply(new THREE.Matrix4().makeRotationX(2.0))], [new THREE.ConeGeometry(0.007, 0.045, 5), M4(-0.022, 0.12, 0.15).multiply(new THREE.Matrix4().makeRotationX(2.0))]], "#f4efe2", 10],
    [[[S(0.008), M4(0.035, 0.18, 0.145)], [S(0.008), M4(-0.035, 0.18, 0.145)]], "#2a2426", 10]]);
  const moose = kind([
    [[[S(0.06), M4(0, 0.13, 0, 0.9, 0.85, 1.5)], [S(0.03), M4(0, 0.17, 0.1, 1, 1, 1.6)], ...legs4(0.03, 0.05, 0.011, 0.1)], "#6b4a35", 12],
    [[[S(0.035), M4(0.045, 0.22, 0.09, 1.4, 0.25, 0.9)], [S(0.035), M4(-0.045, 0.22, 0.09, 1.4, 0.25, 0.9)]], "#dcc79c", 12],
    [[[S(0.007), M4(0.02, 0.185, 0.125)], [S(0.007), M4(-0.02, 0.185, 0.125)]], "#2a2426", 12]]); // Dec 13: eyes
  const llama = kind([
    [[[S(0.05), M4(0, 0.12, 0, 0.9, 0.9, 1.3)], cyl(0.018, 0.12, 0, 0.2, 0.05), [S(0.024), M4(0, 0.27, 0.07, 1, 1, 1.4)],
      [new THREE.ConeGeometry(0.008, 0.03, 5), M4(0.012, 0.3, 0.06)], [new THREE.ConeGeometry(0.008, 0.03, 5), M4(-0.012, 0.3, 0.06)], ...legs4(0.028, 0.04, 0.011, 0.09)], "#efe3cc", 12],
    [[[new THREE.BoxGeometry(0.09, 0.03, 0.06), M4(0, 0.165, 0.0)]], "#c9573f", 12],                       // the blanket
    [[[S(0.006), M4(0.012, 0.275, 0.1)], [S(0.006), M4(-0.012, 0.275, 0.1)]], "#2a2426", 12]]); // Dec 13: dark eyes (they were the blanket's red)
  const capybara = kind([
    [[[S(0.05), M4(0, 0.06, 0, 1, 0.85, 1.55)], [S(0.032), M4(0, 0.075, 0.08, 1, 1, 1.4)], ...legs4(0.03, 0.045, 0.012, 0.03)], "#9a6b45", 12],
    [[[S(0.01), M4(0, 0.075, 0.125)], [S(0.009), M4(0.02, 0.105, 0.06)], [S(0.009), M4(-0.02, 0.105, 0.06)]], "#4a3426", 12]]);
  const penguin = kind([
    [[[S(0.035), M4(0, 0.07, 0, 1, 1.6, 0.9)], [S(0.025), M4(0, 0.14, 0)]], "#2f3238", 16],
    [[[S(0.03), M4(0, 0.07, 0.013, 0.8, 1.4, 0.7)]], "#f6f3ec", 16],
    [[[new THREE.ConeGeometry(0.007, 0.022, 5), M4(0, 0.14, 0.03).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))], [S(0.01), M4(0.012, 0.005, 0.01)], [S(0.01), M4(-0.012, 0.005, 0.01)]], "#f0a040", 16]]);
  const on = (names, biomes, extra = () => true) => (info) => info.land && names.includes(info.name) && biomes.includes(info.biome) && info.coast > 0.5 && info.mount < 0.5 && extra(info);
  add("panda", on(["Asia"], ["forest", "meadow", "mediterranean"], (i) => i.lat > 22 && i.lat < 42 && i.lon > 95 && i.lon < 122), 8, panda, 0.05, 0, 1.2);
  add("koala", on(["Oceania"], ["forest", "mediterranean", "savanna", "meadow"]), 8, koala, 0.03, 0, 1.1);
  add("kangaroo", on(["Oceania"], ["savanna", "desert", "grassland", "mediterranean"]), 10, kangaroo, 0.3, 0, 1.3);
  add("giraffe", on(["Africa"], ["savanna"]), 8, giraffe, 0.15, 0, 1.5);
  add("elephant", on(["Africa"], ["savanna", "grassland"]), 8, elephant, 0.08, 0, 1.6);
  add("moose", on(["North America"], ["taiga", "forest"]), 10, moose, 0.12, 0, 1.4);
  add("llama", on(["South America"], ["grassland", "desert", "mediterranean", "tundra", "meadow"]), 10, llama, 0.12, 0, 1.2);
  add("capybara", on(["South America"], ["wetland", "jungle", "savanna"]), 10, capybara, 0.05, 0, 1.2);
  add("penguin", (info) => info.land && info.lat < -62 && info.coast > 0.2 && info.coast < 2.5, 14, penguin, 0.05, 0, 1.2);
  const wild = [...panda, ...koala, ...kangaroo, ...giraffe, ...elephant, ...moose, ...llama, ...capybara, ...penguin];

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
  return { list, meshes: [wool, sheepDark, deerBody, deerLight, duckBody, duckHead, duckBeak, fish, ...wild], flocks };
})();

// Little birds on the ground (Dec 6, a small "point of interest" moment):
// they peck and hop. When someone comes close they all fly up together and
// land on another patch of ground nearby. Each computer does this itself
// (not sent online); both computers know where both travelers are, so it
// mostly looks the same on both.
const BIRD_SCARE = 0.8;   // how near (world units) before they fly
const BIRD_FLIGHT = 3.2;  // seconds in the air
const BIRD_HOP = 1.6;     // how far (world units) they fly to land again
const groundBirds = (() => {
  const X = (a) => new THREE.Matrix4().makeRotationX(a);
  const body = instanced(mergeShapes([
    [new THREE.IcosahedronGeometry(0.022, 0), M4(0, 0.025, 0, 1, 0.85, 1.4)],                      // body
    [new THREE.IcosahedronGeometry(0.015, 0), M4(0, 0.047, 0.026)],                                   // head
    [new THREE.ConeGeometry(0.005, 0.014, 4), M4(0, 0.046, 0.045).multiply(X(Math.PI / 2))],          // beak
    [new THREE.ConeGeometry(0.01, 0.03, 4), M4(0, 0.032, -0.036).multiply(X(-Math.PI / 2 - 0.4))]]),  // tail
    "#ffffff", 80);
  const wingGeo = new THREE.BufferGeometry().setFromPoints([ // two flat wings, only shown in the air
    new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(-0.075, 0.005, -0.01), new THREE.Vector3(0, 0, -0.02),
    new THREE.Vector3(0, 0, 0.02), new THREE.Vector3(0, 0, -0.02), new THREE.Vector3(0.075, 0.005, -0.01)]); // tips a little up: scaling y flaps them
  wingGeo.computeVertexNormals();
  const wings = instanced(wingGeo, "#ffffff", 80, { side: THREE.DoubleSide });
  [body, wings].forEach((mm) => { mm.castShadow = false; mm.count = 80; for (let i = 0; i < 80; i++) mm.setColorAt(i, C("#ffffff")); mm.count = 0; }); // full-size color buffer first
  const colors = [["#8a6a4f", "#b08a66"], ["#5d6f8a", "#8396b0"], ["#6e6a5e", "#a39d8c"]]; // sparrow, blue tit, grey
  const grassy = (info) => info.land && ["meadow", "grassland", "forest", "mediterranean", "savanna"].includes(info.biome) && info.mount < 0.4 && info.coast > 0.4;
  const flocks = [];
  const addFlock = (center) => {
    const birds = [];
    const [c1, c2] = colors[flocks.length % colors.length];
    for (let k = 0; k < 6; k++) {
      const i = body.count; body.count++; wings.count++;
      body.setColorAt(i, C(k % 2 ? c1 : c2)); wings.setColorAt(i, C(c2));
      // each bird sits a little apart from the flock center (x, z on the ground)
      birds.push({ i, x: (worldRandom() - 0.5) * 0.35, z: (worldRandom() - 0.5) * 0.35, head: worldRandom() * 6.28, peck: worldRandom() * 6 });
    }
    flocks.push({ center: center.clone(), from: center.clone(), to: center.clone(), birds, flying: -1, rest: 0 });
  };
  // One flock a short walk from the start (so you meet birds soon), then some around the world.
  const starts = [fromLatLon(48, 8), fromLatLon(48, 14)];
  const nearStart = findSpot((info, n) => grassy(info) && starts.every((d) => distOnPlanet(n, d) > 1.6) && distOnPlanet(n, starts[0]) < 2.8, 4000);
  if (nearStart) addFlock(nearStart.n);
  for (let f = 0; f < 11; f++) { const spot = findSpot(grassy, 400); if (spot) addFlock(spot.n); }
  body.instanceColor.needsUpdate = true; wings.instanceColor.needsUpdate = true;
  return { body, wings, flocks };
})();

function updateGroundBirds(dt, facing, minDot) {
  const { body, wings, flocks } = groundBirds;
  for (const f of flocks) {
    // Nobody can see them (other side, or the whole-earth view where they are too small): skip.
    if (f.flying < 0 && (cam.blend < 0.5 || f.center.dot(facing) < minDot)) continue;
    // 1. Someone close? Fly away from them.
    if (f.flying < 0) {
      f.rest -= dt;
      const t = travelers.find((tr) => distOnPlanet(tr.dir, f.center) < BIRD_SCARE);
      if (t && f.rest <= 0) {
        const away = f.center.clone().sub(t.dir).addScaledVector(f.center, -f.center.clone().sub(t.dir).dot(f.center));
        if (away.lengthSq() < 1e-8) away.copy(randomDir()).cross(f.center);
        away.normalize();
        let to = null;
        for (let tries = 0; tries < 16 && !to; tries++) { // land on open ground: first try away from the person, then any side
          const turn = tries < 6 ? (Math.random() - 0.5) * 1.6 : Math.random() * Math.PI * 2;
          const ax = new THREE.Vector3().crossVectors(f.center, away).normalize().applyAxisAngle(f.center, turn);
          const n = f.center.clone().applyAxisAngle(ax, BIRD_HOP * (0.7 + Math.random() * 0.6) / R).normalize();
          const info = landAt(n);
          if (info.land && info.biome !== "snow" && info.mount < 0.5 && distOnPlanet(n, t.dir) > BIRD_SCARE) to = n;
        }
        f.from.copy(f.center); f.to.copy(to || f.center); // no grass? circle and come back
        f.flying = 0;
      }
    }
    // 2. In the air: go from "from" to "to" in an arc, flapping.
    let lift = 0;
    if (f.flying >= 0) {
      f.flying += dt;
      const u = Math.min(f.flying / BIRD_FLIGHT, 1);
      const e = u * u * (3 - 2 * u); // smooth start and end
      const ang = f.from.angleTo(f.to);
      if (ang > 1e-6) { const ax = new THREE.Vector3().crossVectors(f.from, f.to).normalize(); f.center.copy(f.from).applyAxisAngle(ax, ang * e); }
      lift = Math.sin(Math.PI * u) * 0.9;
      if (u >= 1) { f.flying = -1; f.rest = 1.5; }
    }
    // 3. Place each bird.
    const n = f.center;
    const east = new THREE.Vector3().crossVectors(Y_AXIS, n).normalize();
    if (east.lengthSq() < 0.1) east.set(1, 0, 0);
    const north = new THREE.Vector3().crossVectors(n, east);
    for (const b of f.birds) {
      const air = f.flying >= 0;
      if (!air && Math.random() < dt * 0.3) b.head += (Math.random() - 0.5) * 2; // turn now and then
      const spread = air ? 1.6 : 1; // a looser group in the air
      const at = n.clone().addScaledVector(east, b.x * spread / R).addScaledVector(north, b.z * spread / R).normalize();
      const fwd = air ? f.to.clone().sub(f.from).addScaledVector(at, -f.to.clone().sub(f.from).dot(at))
                      : east.clone().multiplyScalar(Math.cos(b.head)).addScaledVector(north, Math.sin(b.head));
      if (fwd.lengthSq() < 1e-10) fwd.copy(north);
      fwd.normalize();
      const side = new THREE.Vector3().crossVectors(at, fwd).normalize();
      const hop = air ? 0 : Math.max(0, Math.sin(clock * 3 + b.peck * 5)) > 0.97 ? 0.015 : 0; // a little hop now and then
      const flutter = air ? Math.sin(clock * 9 + b.peck) * 0.06 : 0;
      const p = at.clone().multiplyScalar(surfaceRadius(at) + lift + hop + flutter);
      const peck = air ? -0.25 : Math.max(0, Math.sin(clock * 4 + b.peck)) * 0.6; // head down to eat
      const m = new THREE.Matrix4().makeBasis(side, at, fwd).setPosition(p)
        .multiply(new THREE.Matrix4().makeRotationX(peck)).multiply(new THREE.Matrix4().makeScale(1, 1, 1));
      body.setMatrixAt(b.i, m);
      const flap = 2 + Math.sin(clock * 22 + b.peck) * 8; // wing tips go up and down (wings only in the air)
      wings.setMatrixAt(b.i, air ? m.clone().multiply(T(0, 0.03, 0)).multiply(new THREE.Matrix4().makeScale(1, flap, 1)) : new THREE.Matrix4().makeScale(0, 0, 0));
    }
  }
  body.instanceMatrix.needsUpdate = true; wings.instanceMatrix.needsUpdate = true;
}

const am = new THREE.Matrix4();
// Dec 14 (performance check): this runs for 360 animals every frame. It used to make about
// a dozen new vectors and matrices per animal per frame (about 4,000 a frame), and the
// browser has to clean those up now and then, which shows as a small hitch. Now it reuses
// the same few scratch objects; what you see is exactly the same.
const _aFacing = new THREE.Vector3(), _aEast = new THREE.Vector3(), _aNorth = new THREE.Vector3(), _aFwd = new THREE.Vector3();
const _aAxis = new THREE.Vector3(), _aNext = new THREE.Vector3(), _aSide = new THREE.Vector3(), _aPos = new THREE.Vector3();
const _aScale = new THREE.Vector3(), _aMtx = new THREE.Matrix4(), _aTmp = new THREE.Matrix4(), _aX = new THREE.Vector3(1, 0, 0);
const _bDir = new THREE.Vector3(), _bSide = new THREE.Vector3(), _bFwd = new THREE.Vector3(), _bX = new THREE.Vector3(), _bMtx = new THREE.Matrix4();
function updateAnimals(dt) {
  // Performance: animals nobody can see wait still. Whole earth: the far side is hidden.
  // Close view: only about 7 units around the camera are on screen (0.75 = cos of 0.72 rad).
  const facing = _aFacing.copy(camera.position).normalize();
  const minDot = cam.blend > 0.5 ? 0.75 : -0.1;
  for (const a of animals.list) {
    if (a.dir.dot(facing) < minDot) continue;
    if (a.pause > 0) { a.pause -= dt; }
    else {
      a.head += (Math.random() - 0.5) * dt * (a.kind === "fish" ? 3 : 2.2);
      const n = a.dir;
      const east = _aEast.crossVectors(Y_AXIS, n).normalize();
      if (east.lengthSq() < 0.1) east.set(1, 0, 0);
      const north = _aNorth.crossVectors(n, east);
      const fwd = _aFwd.copy(east).multiplyScalar(Math.cos(a.head)).addScaledVector(north, Math.sin(a.head));
      const axis = _aAxis.crossVectors(n, fwd).normalize();
      const next = _aNext.copy(n).applyAxisAngle(axis, a.speed * dt / R).normalize();
      // stay in the right kind of place, and not too far from home
      if (a.test(landAt(next)) && distOnPlanet(next, a.home) < 1.5) a.dir.copy(next);
      else a.head += Math.PI * (0.5 + Math.random() * 0.5);
      if (a.kind !== "fish" && Math.random() < dt * 0.15) a.pause = 1 + Math.random() * 3; // stop to eat or rest
      (a.fwd || (a.fwd = new THREE.Vector3())).copy(fwd); // each animal keeps its own
    }
    const n = a.dir, fwd = _aFwd.copy(a.fwd || _aX).addScaledVector(n, -(a.fwd ? a.fwd.dot(n) : 0)).normalize();
    const side = _aSide.crossVectors(n, fwd).normalize();
    const onWater = a.kind === "duck" || a.kind === "fish";
    const p = _aPos.copy(n).multiplyScalar(onWater ? R + a.lift : surfaceRadius(n));
    const bob = a.kind === "duck" ? Math.sin(clock * 2 + a.i) * 0.006
      : a.kind === "kangaroo" && a.pause <= 0 ? Math.abs(Math.sin(clock * 6 + a.i)) * 0.06   // kangaroos hop
      : (a.pause > 0 || onWater ? 0 : Math.abs(Math.sin(clock * 10 + a.i)) * 0.01);
    const mtx = _aMtx.makeBasis(side, n, fwd).setPosition(p).multiply(_aTmp.makeTranslation(0, bob, 0));
    if (a.kind === "fish") mtx.multiply(_aTmp.makeRotationY(Math.sin(clock * 8 + a.i) * 0.25)); // fish swish
    mtx.scale(_aScale.set(a.size, a.size, a.size));
    a.parts.forEach((mesh) => mesh.setMatrixAt(a.i, mtx));
  }
  animals.meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });

  // Birds: fly in a small loop high above, flapping.
  for (const f of animals.flocks) {
    f.phase += dt * f.speed;
    f.birds.forEach((bird, k) => {
      const ang = f.phase - k * 0.012;
      const dir = _bDir.copy(f.center).applyAxisAngle(f.axis, ang * 3).normalize();
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.008;
      const side = _bSide.crossVectors(dir, f.axis).normalize();
      dir.addScaledVector(f.axis, off).normalize();
      bird.position.copy(dir).multiplyScalar(R + 2.1 + Math.sin(clock + k) * 0.05);
      const fwd = _bFwd.copy(side).negate();
      bird.quaternion.setFromRotationMatrix(_bMtx.makeBasis(_bX.crossVectors(dir, fwd), dir, fwd));
      bird.scale.set(1, 1 + Math.sin(clock * 12 + k) * 0.8, 1);
    });
  }
  updateGroundBirds(dt, facing, minDot);
  lampMat.opacity = 0.55 + 0.45 * Math.sin(clock * 2.2); // lighthouses blink slowly
}

// ---------------------------------------------------------------------
// 4. The two travelers
// ---------------------------------------------------------------------

// Dec 13 (final pass): one pair of fonts everywhere, the same as the page (style.css):
// Darumadrop One for names and titles, Nunito for everything else. Both are free (OFL)
// and come with the game (fonts/), so nothing is loaded from the internet.
const UI_FONT = '"Nunito", "Trebuchet MS", sans-serif', TITLE_FONT = '"Darumadrop One", "Nunito", sans-serif';
const fontRedraws = []; // canvas text drawn before the fonts arrived is drawn again once they are here
if (document.fonts) Promise.all(["700 20px Nunito", "400 20px Nunito", "20px \"Darumadrop One\""].map((f) => document.fonts.load(f)))
  .then(() => { fontRedraws.forEach((f) => f()); signs.forEach((s) => { s.drawn = ""; }); roomSign.drawn = ""; }).catch(() => {});
function makeLabel(text, color) { // a number that always faces the camera
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  const draw = () => {
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = color; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.font = "bold 34px " + UI_FONT; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, 32, 34);
  };
  draw();
  const tex = new THREE.CanvasTexture(c);
  fontRedraws.push(() => { draw(); tex.needsUpdate = true; });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, sizeAttenuation: false, depthTest: false, transparent: true, opacity: 0.85 }));
  sprite.scale.set(0.026, 0.026, 1); // smaller and a little see-through (Dec 7: less on top of the people)
  sprite.renderOrder = 10;
  return sprite;
}

// Hats (Dec 6, wardrobe). Each continent has one, hanging on the coat hook in
// its houses: go in together to find it. Chosen by climate, not traditional dress.
// Sizes are in "body" units: the head is a ball of radius 0.165 at height 0.7.
const HATS = [
  { id: "beanie", name: "Your own hat", from: null },
  { id: "none", name: "No hat", from: null }, // Dec 14 (a friend's note: "they always wear a hat"): you can take it off
  { id: "flowers", name: "Flower crown", from: "Europe" },
  { id: "rain", name: "Rain hat", from: "Asia" },
  { id: "sun", name: "Straw sun hat", from: "Africa" },
  { id: "knit", name: "Striped knit hat", from: "North America" },
  { id: "leaf", name: "Leaf hat", from: "South America" },
  { id: "bucket", name: "Bucket hat", from: "Oceania" },
];
const wardrobe = { found: new Set(["beanie", "none"]), extras: new Set() };

// ---------------------------------------------------------------------
// Dec 13 (my idea, from play tests: "the houses are only something you can go into"):
// a chest in each house you can visit. Open it together (both stand by it, press E).
// Each house gives one thing from its continent. Things you can wear go to the Wardrobe
// (and you can wear them anywhere); the rest go to the Bag. Both are kept in this browser.
// (Seeds and meals were ideas too: written down for later.)
// ---------------------------------------------------------------------
const FINDS = {
  "Europe": [{ id: "scarf2", name: "Knitted scarf", wear: true, line: "warm for long walks" }, { id: "musicbox", name: "Music box", line: "plays a small old song" }, { id: "snowglobe", name: "Snow globe", line: "a tiny town in falling snow" }],
  "Asia": [{ id: "lantern", name: "Paper lantern", line: "glows warm at night" }, { id: "fan", name: "Folding fan", line: "painted with blossoms" }, { id: "teacup", name: "Tea cup", line: "for slow afternoons" }],
  "Africa": [{ id: "beads", name: "Bead necklace", wear: true, line: "bright beads on a string" }, { id: "drum", name: "Little drum", line: "for a soft beat" }, { id: "basket", name: "Woven basket", line: "woven by hand" }],
  "North America": [{ id: "maple", name: "Maple leaf", line: "red from the autumn woods" }, { id: "pinecone", name: "Pine cone", line: "from a very tall tree" }, { id: "canoe", name: "Little canoe", line: "for quiet lakes" }],
  "South America": [{ id: "poncho", name: "Striped poncho", wear: true, line: "warm stripes for the mountains" }, { id: "claypot", name: "Clay pot", line: "painted with suns" }],
  "Oceania": [{ id: "shells", name: "Shell necklace", wear: true, line: "small shells from the beach" }, { id: "seashell", name: "Seashell", line: "hold it close: the sea" }],
};
const ALL_FINDS = Object.entries(FINDS).flatMap(([place, list]) => list.map((f) => ({ ...f, place })));
const EXTRAS = ALL_FINDS.filter((f) => f.wear); // things to wear (around the neck and on the body)
const bag = []; // { id, name, place, date }
const FINDS_KEY = "calm-earth-finds-v1";
function saveFinds() {
  try { localStorage.setItem(FINDS_KEY, JSON.stringify({ bag, wear: [...wardrobe.extras], hats: [...wardrobe.found] })); } catch (e) { /* the game goes on */ }
}
function hasFind(id) { return bag.some((b) => b.id === id) || wardrobe.extras.has(id); }
(function loadFinds() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(FINDS_KEY) || "null"); } catch (e) { d = null; }
  if (!d || typeof d !== "object") return;
  const known = (id) => ALL_FINDS.find((f) => f.id === id);
  if (Array.isArray(d.bag)) d.bag.forEach((b) => { const f = b && known(b.id); if (f && !f.wear && !hasFind(f.id) && typeof b.date === "string" && b.date.length < 20) bag.push({ id: f.id, name: f.name, place: f.place, date: b.date }); });
  if (Array.isArray(d.wear)) d.wear.forEach((id) => { const f = known(id); if (f && f.wear) wardrobe.extras.add(id); });
  if (Array.isArray(d.hats)) d.hats.forEach((id) => { if (typeof id === "string" && id.length < 20) wardrobe.found.add(id); }); // wear() checks hat names later
})();
// The things to wear, made of simple shapes on the torso (the thin scarf hides while one is on).
function makeExtra(id) {
  const g = new THREE.Group();
  const put = (geo, col, x, y, z) => { const m = new THREE.Mesh(geo, paint({ color: col })); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (id === "scarf2") { // a thick knitted scarf with stripes and a hanging end
    put(new THREE.TorusGeometry(0.088, 0.042, 8, 18), "#c0453a", 0, 0.165, 0.02).rotation.x = Math.PI / 2;
    [0.135, 0.195].forEach((y) => put(new THREE.TorusGeometry(0.09, 0.044, 6, 18, Math.PI * 0.9), "#f7f1e6", 0, y, 0.02).scale.set(1, 1, 0.25));
    put(new THREE.BoxGeometry(0.06, 0.13, 0.03), "#c0453a", 0.05, 0.08, 0.115);
    put(new THREE.BoxGeometry(0.062, 0.018, 0.032), "#f7f1e6", 0.05, 0.05, 0.116);
  } else if (id === "beads") { // a ring of bright beads
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; put(new THREE.SphereGeometry(k === 4 ? 0.024 : 0.017, 8, 6), ["#e8735a", "#f3d36b", "#5ab0e8", "#2f2b2c"][k % 4], Math.sin(a) * 0.1, 0.16 - Math.max(0, Math.cos(a)) * 0.04, Math.cos(a) * 0.1 + 0.02); }
  } else if (id === "poncho") { // a striped poncho over the coat
    const c = put(new THREE.CylinderGeometry(0.095, 0.2, 0.17, 14, 1, true), "#e8b04a", 0, 0.09, 0.005); c.material.side = THREE.DoubleSide;
    [0.035, 0.085].forEach((y) => { const s = put(new THREE.CylinderGeometry(0.2 - (y + 0.0) * 0.62, 0.2 - (y - 0.02) * 0.62 + 0.004, 0.02, 14, 1, true), "#c0453a", 0, y, 0.005); s.material.side = THREE.DoubleSide; });
  } else if (id === "shells") { // a string with small shells
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; const s = put(new THREE.SphereGeometry(0.018, 8, 6), k % 2 ? "#f6d7c0" : "#f2b4c0", Math.sin(a) * 0.098, 0.165 - Math.max(0, Math.cos(a)) * 0.035, Math.cos(a) * 0.098 + 0.02); s.scale.set(1, 0.55, 1); }
    put(new THREE.ConeGeometry(0.03, 0.035, 6), "#f6d7c0", 0, 0.1, 0.125).rotation.x = Math.PI;
  }
  return g;
}
function setExtra(i, id) {
  const t = travelers[i];
  if (!t || (id && !EXTRAS.some((x) => x.id === id)) || t.extraId === id) return;
  if (t.extra) { t.torso.remove(t.extra); t.extra.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); t.extra = null; }
  t.extraId = id || "";
  t.scarf.visible = !id;
  if (id) { t.extra = makeExtra(id); t.torso.add(t.extra); drawAfterCircle(t.extra); }
}
function makeHat(id, color) {
  const g = new THREE.Group();
  if (id === "none") return g; // no hat: an empty group, so the rest of the code needs no change
  const put = (geo, col, x, y, z) => { const m = new THREE.Mesh(geo, paint({ color: col })); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  const dome = (r, col, y) => put(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), col, 0, y, -0.005);
  if (id === "flowers") {
    put(new THREE.TorusGeometry(0.15, 0.018, 6, 20), "#6f9a55", 0, 0.82, 0).rotation.x = Math.PI / 2;
    ["#f2a7b8", "#f3d36b", "#ffffff", "#c9b6e8", "#f2a7b8", "#f3d36b", "#ffffff"].forEach((c, k) => {
      const a = (k / 7) * Math.PI * 2; put(new THREE.IcosahedronGeometry(0.03, 0), c, Math.cos(a) * 0.15, 0.83, Math.sin(a) * 0.15);
    });
  } else if (id === "rain") {
    dome(0.197, "#f2c94c", 0.72); // Dec 13: a little bigger than the hair (0.182), so hair does not poke through
    put(new THREE.CylinderGeometry(0.27, 0.27, 0.015, 20), "#f2c94c", 0, 0.74, -0.03).rotation.x = -0.15;
  } else if (id === "sun") {
    put(new THREE.CylinderGeometry(0.32, 0.32, 0.015, 24), "#e8c98a", 0, 0.8, 0);
    put(new THREE.CylinderGeometry(0.13, 0.155, 0.11, 16), "#e8c98a", 0, 0.86, 0);
    put(new THREE.CylinderGeometry(0.157, 0.157, 0.03, 16), "#d9937a", 0, 0.83, 0);
  } else if (id === "knit") {
    dome(0.197, "#d9534f", 0.74); // Dec 13: bigger than the hair
    put(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 18), "#f6efe2", 0, 0.77, -0.005);
    put(new THREE.CylinderGeometry(0.188, 0.192, 0.03, 18), "#f6efe2", 0, 0.85, -0.005);
    put(new THREE.SphereGeometry(0.07, 10, 8), "#f6efe2", 0, 0.96, -0.01);
  } else if (id === "leaf") {
    put(new THREE.SphereGeometry(0.2, 14, 8), "#4f9a55", 0, 0.9, 0).scale.set(1.6, 0.22, 1.25);
    put(new THREE.CylinderGeometry(0.012, 0.016, 0.12, 6), "#6b8e3a", 0, 0.98, 0);
  } else if (id === "bucket") {
    put(new THREE.CylinderGeometry(0.15, 0.172, 0.12, 18), "#9cc9e0", 0, 0.85, 0);
    put(new THREE.CylinderGeometry(0.172, 0.25, 0.05, 20, 1, true), "#8bbbd4", 0, 0.78, 0).material.side = THREE.DoubleSide;
  } else { // "beanie": the hat you start with, in your color, with a pom-pom
    dome(0.195, color, 0.72); // Dec 13: bigger than the hair, so hair does not poke through
    put(new THREE.SphereGeometry(0.05, 10, 8), "#f6efe2", 0, 0.93, -0.01);
  }
  return g;
}
// How a traveler looks (Dec 7): hair style, hair color, skin and coat color.
// No "boy / girl" choice: any mix is fine. Hair sits under the hat (Dec 13: the hats
// close to the head are now bigger than the hair, and the hair covers the top of the head).
const HAIR_STYLES = ["Short", "Bob", "Long", "Ponytail", "Two buns", "Curly"];
const HAIR_COLORS = ["#2b2426", "#5a3a28", "#8a5a36", "#e3c27a", "#c8643a", "#f2a7b8", "#7fa8d9"];
const SKINS = ["#f6e2d0", "#f3dcc7", "#e0b48f", "#c68e62", "#9a6440", "#6b4430"];
const COATS = ["#3d6f8f", "#b0556a", "#e8b04a", "#6aa36f", "#8a6fc4", "#e07b4a", "#f4efe4", "#4a4650"];
function makeHair(style, color) {
  const g = new THREE.Group(), mat = paint({ color, brush: 0.06 });
  const put = (geo, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  // a shell around the back and sides of the head (the face, at +z, stays free)
  const shell = (r, t0, t1) => new THREE.SphereGeometry(r, 16, 10, Math.PI - 0.5, Math.PI + 1.0, Math.PI * t0, Math.PI * (t1 - t0));
  if (style === 1) put(shell(0.182, 0, 0.72), 0, 0.7, -0.005);                                               // bob
  else if (style === 2) { put(shell(0.182, 0, 0.78), 0, 0.7, -0.005); put(new THREE.BoxGeometry(0.3, 0.22, 0.06), 0, 0.55, -0.13); } // long
  else if (style === 3) { put(shell(0.178, 0, 0.6), 0, 0.7, 0); put(new THREE.SphereGeometry(0.05, 10, 8), 0, 0.7, -0.2); put(new THREE.CylinderGeometry(0.035, 0.015, 0.2, 8), 0, 0.58, -0.21); } // ponytail
  else if (style === 4) { put(shell(0.178, 0, 0.6), 0, 0.7, 0); put(new THREE.SphereGeometry(0.065, 10, 8), 0.15, 0.62, -0.06); put(new THREE.SphereGeometry(0.065, 10, 8), -0.15, 0.62, -0.06); } // two buns
  else if (style === 5) { // curly: many small balls around the back and sides
    // Dec 13: the top ring sat out too far and poked through every hat; now closer and lower, with a cap on top
    for (let k = 0; k < 14; k++) { const a = Math.PI * (0.15 + 0.7 * (k % 7) / 6) + Math.PI, y = k < 7 ? 0.69 : 0.6, r = k < 7 ? 0.14 : 0.16; put(new THREE.IcosahedronGeometry(0.06, 0), Math.cos(a) * r, y, Math.sin(a) * r * 0.9); }
    put(shell(0.176, 0, 0.5), 0, 0.7, 0);
  } else { put(new THREE.SphereGeometry(0.045, 8, 6), 0.15, 0.66, -0.03); put(new THREE.SphereGeometry(0.045, 8, 6), -0.15, 0.66, -0.03); put(shell(0.176, 0, 0.55), 0, 0.7, 0); } // short
  return g;
}
function setLook(i, look) {
  const t = travelers[i];
  if (!t) return;
  const L = { ...t.look, ...look };
  const ok = (v, list) => Number.isInteger(v) && v >= 0 && v < list.length;
  if (!ok(L.hair, HAIR_STYLES) || !ok(L.hairColor, HAIR_COLORS) || !ok(L.skin, SKINS) || !ok(L.coat, COATS)) return;
  const old = t.look;
  t.look = L;
  t.mats.skin.color.set(SKINS[L.skin]);
  t.mats.cloth.color.set(COATS[L.coat]);
  if (old.hair !== L.hair || old.hairColor !== L.hairColor || !t.hair) {
    if (t.hair) { t.head.remove(t.hair); t.hair.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); }
    t.hair = makeHair(L.hair, HAIR_COLORS[L.hairColor]); t.head.add(t.hair); drawAfterCircle(t.hair);
  }
  if (t.hatId === "beanie" && old.coat !== L.coat) { t.hatId = ""; wear(i, "beanie"); } // the beanie matches the coat
}
const lookCode = (L) => [L.hair, L.hairColor, L.skin, L.coat].join(","); // sent online with the position

function wear(i, id) {
  const t = travelers[i];
  if (!t || !HATS.some((h) => h.id === id) || t.hatId === id) return;
  t.head.remove(t.hat);
  t.hat.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  t.hat = makeHat(id, t.look ? COATS[t.look.coat] : t.color);
  t.head.add(t.hat); drawAfterCircle(t.hat);
  t.hatId = id; // online: sent with the position, so the friend sees it
}

// Dec 7: the travelers use the skeleton and animations of Kenney Mini Characters
// (models/kenney-rig.js, CC0) with our own soft parts on each bone: a round head with
// our face, a rounded coat, short legs with shoes, round mittens. Walk, idle and sit come
// from Kenney's animations; jumps, waves, rowing and flying are posed by hand on top.
const drawAfterCircle = (obj) => obj.traverse((m) => { if (m.isMesh) m.renderOrder = Math.max(m.renderOrder, 2); });
const LABEL_Y = 0.78 * PEOPLE + 0.18; // the number label just above the head (Dec 8: closer, the travelers are smaller)
const RIG = window.KENNEY_RIG, RIG_SCALE = 1.05; // Kenney units -> body units (Dec 7: 20% smaller than first tried, "a bit big")
const RIG_ARM = { "arm-left": new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2),
  "arm-right": new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2) }; // our arms hang down; Kenney's point sideways
function sampleClip(clip, time, bone, path, out) { // linear keyframes (slerp for rotations)
  const tr = clip.byBone[bone + path]; if (!tr) return null;
  const T = tr.times, V = tr.values, n = path === "rotation" ? 4 : 3, tt = time % clip.duration;
  let k = 0; while (k < T.length - 2 && T[k + 1] < tt) k++;
  const a = Math.min(1, Math.max(0, (tt - T[k]) / ((T[k + 1] - T[k]) || 1)));
  if (n === 4) { const qa = new THREE.Quaternion().fromArray(V, k * 4), qb = new THREE.Quaternion().fromArray(V, Math.min(k + 1, T.length - 1) * 4); return out.copy(qa).slerp(qb, T.length > 1 ? a : 0); }
  return out.fromArray(V, k * 3).lerp(new THREE.Vector3().fromArray(V, Math.min(k + 1, T.length - 1) * 3), T.length > 1 ? a : 0);
}
Object.values(RIG.clips).forEach((c) => { c.byBone = {}; c.tracks.forEach((tr) => { c.byBone[tr.bone + tr.path] = tr; }); });
// Pose one traveler from two clips mixed by w (0 = a, 1 = b).
function poseRig(t, a, b, w, time) {
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), pa = new THREE.Vector3(), pb = new THREE.Vector3();
  for (const name in t.rig.bones) {
    const node = t.rig.bones[name], rest = t.rig.rest[name];
    const A = sampleClip(RIG.clips[a], time, name, "rotation", qa) || qa.copy(rest.r);
    const B = sampleClip(RIG.clips[b], time, name, "rotation", qb) || qb.copy(rest.r);
    node.quaternion.copy(A).slerp(B, w);
    if (RIG_ARM[name]) node.quaternion.multiply(RIG_ARM[name]);
  }
  const ra = sampleClip(RIG.clips[a], time, "root", "translation", pa), rb = sampleClip(RIG.clips[b], time, "root", "translation", pb);
  t.rig.bones.root.position.copy(ra || t.rig.rest.root.t).lerp(rb || t.rig.rest.root.t, w);
}
// Walk, idle or sit, eased so the change is soft.
function animateTraveler(t, dt, sitting, rowing) {
  t.rig.walkW += ((t.moving ? 1 : 0) - t.rig.walkW) * Math.min(1, dt * 8);
  if (sitting) poseRig(t, "idle", "sit", Math.min(1, +sitting), 0.1); // sitting: 0..1 (eased in)
  else poseRig(t, "idle", "walk", t.rig.walkW, clock);
  // Moves posed by hand (jump, dance, high five, waving, flying, rowing, fishing) swing limbs
  // forward from hanging straight down, so start those limbs from that pose, not from Kenney's.
  const L = t.limbs, emoting = t.emote && clock < t.emote.until;
  const hands = t.action || emoting || t.flight || t.fishing || rowing, feet = t.action || t.flight;
  if (hands) { L.armL.quaternion.setFromAxisAngle(Z_AXIS, -0.18); L.armR.quaternion.setFromAxisAngle(Z_AXIS, 0.18); }
  if (feet) { L.legL.quaternion.identity(); L.legR.quaternion.identity(); }
}
const Z_AXIS = new THREE.Vector3(0, 0, 1), X_AXIS = new THREE.Vector3(1, 0, 0);

function makeTraveler(name, color, startDir, keys) {
  const body = new THREE.Group();
  const cloth = paint({ color, brush: 0.1 });
  const dark = paint({ color: "#5c5866" });
  const skin = paint({ color: "#f3dcc7", brush: 0.04 });
  const shoe = paint({ color: "#6b5246" });
  const scarfCol = paint({ color: name === "1" ? "#f2c25c" : "#f6efe2" });
  // the skeleton (rest pose from Kenney)
  const rigRoot = new THREE.Group(); rigRoot.scale.setScalar(RIG_SCALE); body.add(rigRoot);
  const bones = {}, rest = {};
  RIG.bones.forEach((bn) => {
    const g = new THREE.Group(); g.name = bn.name; g.position.fromArray(bn.t); g.quaternion.fromArray(bn.r);
    (bn.parent ? bones[bn.parent] : rigRoot).add(g); bones[bn.name] = g;
    rest[bn.name] = { t: g.position.clone(), r: g.quaternion.clone() };
  });
  const RB = (w, h, d, r) => new THREE.RoundedBoxGeometry(w, h, d, 4, r);
  const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  ["leg-left", "leg-right"].forEach((b) => { add(bones[b], RB(0.085, 0.15, 0.09, 0.035), dark, 0, -0.07, 0); add(bones[b], RB(0.1, 0.06, 0.13, 0.03), shoe, 0, -0.15, 0.015); });
  add(bones.torso, RB(0.25, 0.2, 0.19, 0.09), cloth, 0, 0.075, 0.005);                                                   // a soft rounded coat
  const scarf = add(bones.torso, new THREE.TorusGeometry(0.085, 0.03, 8, 18), scarfCol, 0, 0.165, 0.02); scarf.rotation.x = Math.PI / 2; // scarf
  add(bones.torso, RB(0.17, 0.17, 0.07, 0.05), paint({ color: "#b88a5e" }), 0, 0.09, -0.11);                             // backpack
  ["arm-left", "arm-right"].forEach((b) => { add(bones[b], RB(0.07, 0.13, 0.07, 0.03), cloth, 0, -0.06, 0); add(bones[b], new THREE.SphereGeometry(0.042, 12, 8), scarfCol, 0, -0.135, 0); }); // round mittens
  // The head: a very round box with our face. Hair and hats are made in the old head units
  // (a ball of radius 0.165 at height 0.7), so they sit in groups scaled to this head.
  const HS = 0.3, hs = (HS * 0.5) / 0.165;
  add(bones.head, RB(HS * 1.08, HS, HS, HS * 0.49), skin, 0, HS / 2, 0.01); // almost a ball, so hair and hats (made for a round head) fit
  const face = new THREE.Group(); face.scale.setScalar(hs); face.position.set(0, HS / 2 - 0.7 * hs, 0.01); bones.head.add(face);
  const head = new THREE.Group(); head.scale.setScalar(hs * 1.13); head.position.set(0, HS / 2 - 0.7 * hs * 1.13 + 0.004, 0); bones.head.add(head);
  const eye = new THREE.MeshBasicMaterial({ color: "#2b2730" }), shine = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const blush = new THREE.MeshBasicMaterial({ color: "#f2a3a0", transparent: true, opacity: 0.65 });
  const put = (geo, mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); face.add(m); return m; };
  [-1, 1].forEach((sx) => {
    put(new THREE.SphereGeometry(0.022, 12, 8), eye, sx * 0.06, 0.7, 0.158, 1, 1.15, 0.5);
    put(new THREE.SphereGeometry(0.007, 6, 4), shine, sx * 0.06 + 0.007, 0.71, 0.168, 1, 1, 1);  // a small light in each eye
    put(new THREE.SphereGeometry(0.024, 8, 6), blush, sx * 0.1, 0.66, 0.15, 1.3, 0.7, 0.4);
  });
  put(new THREE.TorusGeometry(0.016, 0.0045, 4, 12, Math.PI), eye, 0, 0.662, 0.165, 1, 1, 1).rotation.z = Math.PI; // a small smile
  const hat = makeHat("beanie", color); // the hat can change (wardrobe, see below)
  head.add(hat);
  // The game swings these: armR is on the +x side (Kenney's "arm-left"), like before.
  body.userData.limbs = { legL: bones["leg-right"], legR: bones["leg-left"], armL: bones["arm-right"], armR: bones["arm-left"] };
  body.scale.setScalar(PEOPLE);
  drawAfterCircle(body); // drawn after the ground circle, so the circle stays under them
  const label = makeLabel(name, color);
  label.position.y = LABEL_Y;
  const holder = new THREE.Group(); // the label is outside the scaled body, so it keeps its size
  // A soft circle on the ground in the traveler's color. It is drawn over the ground and trees
  // (so you can find yourself under trees) but before the travelers, so it is never on top of them
  // (Dec 8 class feedback: "the circle covers the character, mostly on hills").
  // It is not "transparent" for three.js, so it is drawn in the first pass, in renderOrder; its
  // own blending still makes it see-through.
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.22 * PEOPLE, 0.31 * PEOPLE, 28),
    new THREE.MeshBasicMaterial({ color, opacity: 0.45, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  spot.material.transparent = false; // keep it in the first pass (see above); CustomBlending still blends
  spot.rotation.x = -Math.PI / 2;
  spot.position.y = 0.02;
  spot.renderOrder = 1;
  holder.add(body, label, spot);
  holder.userData = { label, spot };
  scene.add(holder);
  const hair = makeHair(0, HAIR_COLORS[name === "1" ? 1 : 3]);
  head.add(hair); drawAfterCircle(hair);
  return { name, color, hat, hatId: "beanie", hair, mats: { cloth, skin }, look: { hair: 0, hairColor: name === "1" ? 1 : 3, skin: 1, coat: name === "1" ? 0 : 1 },
    body: holder, inner: body, head, torso: bones.torso, scarf, extraId: "", extra: null, rig: { bones, rest, walkW: 0 }, limbs: body.userData.limbs, dir: startDir.clone().normalize(), face: new THREE.Vector3(), keys, moving: false, start: startDir.clone().normalize() };
}

const travelers = [
  makeTraveler("1", "#3d6f8f", fromLatLon(48, 8), { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" }),
  makeTraveler("2", "#b0556a", fromLatLon(48, 14), { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" }),
];

// Speech bubbles above a traveler's head (used by emotes and chat).
// The text is drawn on a small picture (canvas), never put into the page as HTML.
// Dec 13 (my play test: the wave and heart over the head were phone emoji, which do
// not fit the game): signs over the head use the same drawn icons as the buttons
// (the SVG symbols in index.html, with the cream sticker outline), made into pictures once.
const SIGN_ICONS = {};
function signIcon(name) {
  if (SIGN_ICONS[name]) return SIGN_ICONS[name];
  const sym = document.getElementById("i-" + name), style = document.querySelector("svg defs style");
  if (!sym) return null;
  // Dec 13 (my feedback: the cream outline looked ugly): no sticker outline here; the badge is the frame
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 48 48"><defs>${style ? style.outerHTML : ""}</defs>${sym.innerHTML}</svg>`;
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  SIGN_ICONS[name] = img;
  return img;
}
["wave", "heart", "five"].forEach(signIcon); // ready before the first emote
function say(t, text, seconds = 3) {
  if (text && text.icon) { sayIcon(t, text.icon, seconds); return; }
  if (!t.bubble) {
    const canvas = document.createElement("canvas");
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), sizeAttenuation: false, depthTest: false, transparent: true }));
    sprite.renderOrder = 13;
    sprite.position.y = LABEL_Y + 0.2; // above the number label
    // Traveler 1's bubble grows to the left, traveler 2's to the right, so two bubbles never cover each other.
    sprite.center.set(t === travelers[0] ? 0.88 : 0.12, 0.3);
    t.body.add(sprite);
    t.bubble = { canvas, sprite, until: 0 };
  }
  const { canvas, sprite } = t.bubble, g = canvas.getContext("2d");
  const plain = !/[A-Za-z]/.test(text);
  // Dec 13 (my play test: signs sat off to the side): a sign is right over the head;
  // only word bubbles go to the side, so two bubbles never cover each other.
  sprite.center.set(plain ? 0.5 : t === travelers[0] ? 0.88 : 0.12, plain ? 0.2 : 0.3); // only an emoji or "!": no frame, just the sign floating (Dec 7)
  const font = plain ? "44px " + UI_FONT : "600 26px " + UI_FONT;
  g.font = font;
  const w = Math.min(Math.ceil(g.measureText(text).width) + 44, 900);
  canvas.width = w; canvas.height = 76; // (resizing clears the canvas)
  g.font = font; g.textBaseline = "middle"; g.textAlign = "center";
  g.fillStyle = "rgba(255, 250, 240, 0.96)"; g.strokeStyle = t.color; g.lineWidth = 4;
  if (plain) { // just the sign, with a soft shadow so it reads on any ground
    g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 6; g.fillStyle = "#3f3328"; g.fillText(text, w / 2, 36); g.shadowBlur = 0;
  } else {
  g.beginPath(); g.roundRect ? g.roundRect(3, 3, w - 6, 56, 24) : g.rect(3, 3, w - 6, 56); g.fill(); g.stroke();
  const tx = t === travelers[0] ? w * 0.88 : w * 0.12; // the tail points down at the head
  g.beginPath(); g.moveTo(tx - 9, 57); g.lineTo(tx, 72); g.lineTo(tx + 9, 57); g.fill(); // the little tail
  g.fillStyle = "#3f3328"; g.fillText(text, w / 2, 32);
  }
  sprite.material.map.dispose(); sprite.material.map = new THREE.CanvasTexture(canvas);
  sprite.scale.set(0.05 * w / 76, 0.05, 1); // same size on screen, near or far
  sprite.material.opacity = 1; sprite.visible = true;
  t.bubble.until = clock + seconds;
}
function sayIcon(t, name, seconds) { // Dec 13: the same round badge as the "?" signs, with the icon (or "!") inside
  const img = name === "bang" ? null : signIcon(name);
  if (img && (!img.complete || !img.naturalWidth)) { img.addEventListener("load", () => sayIcon(t, name, seconds), { once: true }); return; }
  say(t, " ", seconds); // makes the bubble sprite, then we draw the badge on it
  const { canvas, sprite } = t.bubble, g = canvas.getContext("2d");
  canvas.width = 96; canvas.height = 96;
  g.fillStyle = "rgba(255, 250, 238, 0.95)"; g.strokeStyle = "#c99a4a"; g.lineWidth = 4; // like drawSign()
  g.beginPath(); g.arc(48, 48, 30, 0, Math.PI * 2); g.fill(); g.stroke();
  if (img) g.drawImage(img, 24, 24, 48, 48);
  else { g.fillStyle = "#b5781e"; g.font = "bold 40px " + UI_FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("!", 48, 50); }
  sprite.material.map.dispose(); sprite.material.map = new THREE.CanvasTexture(canvas);
  sprite.center.set(0.5, 0.2); sprite.scale.set(0.05, 0.05, 1); // right over the head, the size of a "?" sign
}
function updateBubbles() {
  for (const t of travelers) {
    if (!t.bubble || !t.bubble.sprite.visible) continue;
    const left = t.bubble.until - clock;
    t.bubble.sprite.material.opacity = Math.min(1, Math.max(0, left / 0.6)); // fade out at the end
    if (left <= 0) t.bubble.sprite.visible = false;
  }
}

// Emotes (Dec 6): wave, heart, "follow me". A bubble and a small arm move.
// Keys: traveler 1 uses 1 2 3, traveler 2 uses 8 9 0 (online: 1 2 3 for you).
const EMOTES = [[{ icon: "wave" }, "wave"], [{ icon: "heart" }, "heart"], ["Follow me!", "follow"]]; // Dec 13: drawn icons, not emoji
function emote(i, k, fromNetwork = false) {
  const t = travelers[i];
  if (!t || !EMOTES[k]) return;
  say(t, EMOTES[k][0], 1.5); // short: a bubble that stays feels heavy (Dec 7)
  t.emote = { kind: EMOTES[k][1], until: clock + 1.8 };
  if (!fromNetwork && calm.onEmote) calm.onEmote(k);
}

// Chat (Dec 6): short messages in a bubble above your head for 5 seconds.
// Online they go straight to the friend's computer (peer to peer). Nothing
// is saved anywhere. Only plain text, at most 60 characters.
const CHAT_MAX = 60;
let lastChat = -10;
function cleanChat(text) {
  return String(text).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, CHAT_MAX);
}
// The chat list on the left: the last 6 lines; each fades after 12 s (they come back while you type).
const chatLogEl = document.getElementById("chatLog");
function logChat(i, text) {
  if (!chatLogEl) return;
  const line = document.createElement("p"), who = document.createElement("b");
  who.textContent = travelers[i].name; who.style.background = travelers[i].color; // "1" or "2" in their color
  line.append(who, " ", text);                       // plain text only, never HTML
  chatLogEl.append(line);
  while (chatLogEl.children.length > 6) chatLogEl.firstChild.remove();
  setTimeout(() => line.classList.add("old"), 12000);
}
function chat(i, text, fromNetwork = false) {
  const t = travelers[i], clean = cleanChat(text);
  if (!t || !clean) return false;
  if (!fromNetwork) {
    if (clock - lastChat < 0.8) return false; // not too fast (no flooding)
    lastChat = clock;
  }
  logChat(i, clean); // chat goes to the list on the left, not above the head (Dec 7)
  if (!fromNetwork && calm.onSay) calm.onSay(clean);
  return true;
}

// Actions (Dec 6, like party games): the whole body moves.
// Alone: jump, spin, dance. Together: high five. One starts it and holds a
// hand up for 3 s; if the friend also chooses high five while close, both
// clap hands and sparkles fly. Each computer sees both travelers' actions
// (sent online as "act"), so each one finds the high five by itself.
const ACTIONS = [["jump", 0.7], ["spin", 0.9], ["dance", 3.2], ["highfive", 3]]; // name, seconds
const FIVE_REACH = 1.0; // how close for a high five (world units)
const sparkles = [];
const sparkTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d"), grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,250,220,1)"); grd.addColorStop(0.4, "rgba(255,220,120,0.9)"); grd.addColorStop(1, "rgba(255,200,80,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();

function act(i, k, fromNetwork = false) {
  const t = travelers[i];
  if (!t || !ACTIONS[k]) return;
  const [kind, dur] = ACTIONS[k];
  t.action = { kind: kind === "highfive" ? "wait" : kind, start: clock, dur };
  if (!fromNetwork && calm.onAct) calm.onAct(k);
}

function burst(at, parent) { // a few sparkles that fly out and fade
  for (let k = 0; k < 12; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture, transparent: true, depthTest: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(0.06); s.renderOrder = 12; s.position.copy(at);
    parent.add(s);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize().multiplyScalar(0.25 + Math.random() * 0.2);
    sparkles.push({ s, v, born: clock, parent });
  }
}

function updateActions(dt) {
  // High five: both waiting and close -> clap!
  const [a, b] = travelers;
  if (a.action && b.action && a.action.kind === "wait" && b.action.kind === "wait") {
    const close = room.active ? room.pos[0].distanceTo(room.pos[1]) < 0.8 : distOnPlanet(a.dir, b.dir) < FIVE_REACH;
    if (close) {
      [a, b].forEach((t) => { t.action = { kind: "five", start: clock, dur: 0.9 }; });
      if (!room.active) { // turn to each other
        const face = (from, to) => to.clone().sub(from).addScaledVector(from, -to.clone().sub(from).dot(from)).normalize();
        if (!isRemote(a)) a.face.copy(face(a.dir, b.dir));
        if (!isRemote(b)) b.face.copy(face(b.dir, a.dir));
      }
      const mid = new THREE.Vector3().addVectors(a.body.getWorldPosition(new THREE.Vector3()), b.body.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
      const up = room.active ? new THREE.Vector3(0, 1, 0) : mid.clone().normalize();
      burst(mid.addScaledVector(up, 0.7 * PEOPLE), a.body.parent);
      say(a, { icon: "five" }, 1.5);
    }
  }
  for (const t of travelers) {
    const inner = t.inner, L = t.limbs, A = t.action;
    inner.position.y = 0; inner.rotation.y = 0;
    if (!A) continue;
    const time = clock - A.start, u = Math.min(time / A.dur, 1);
    if (u >= 1) { t.action = null; continue; }
    if (A.kind === "hop") { // a real jump (the height is t.lift): arms up, knees bent
      const s = Math.sin(Math.PI * u);
      L.armL.rotation.x = L.armR.rotation.x = -2.2 * s;
      L.legL.rotation.x = -0.9 * s; L.legR.rotation.x = -0.5 * s;
    } else if (A.kind === "jump") {
      inner.position.y = Math.sin(Math.PI * u) * 0.18;
      L.armL.rotation.x = L.armR.rotation.x = -2.6 * Math.sin(Math.PI * u);     // arms up in the air
      L.legL.rotation.x = L.legR.rotation.x = -0.5 * Math.sin(Math.PI * u);
    } else if (A.kind === "spin") {
      inner.rotation.y = (u * u * (3 - 2 * u)) * Math.PI * 2;
      L.armL.rotation.x = L.armR.rotation.x = -1.2;                             // arms out
    } else if (A.kind === "dance") {
      inner.position.y = Math.abs(Math.sin(time * 8)) * 0.04;
      inner.rotation.y = Math.sin(time * 4) * 0.5;
      L.armL.rotation.x = -1.5 + Math.sin(time * 8) * 1.1;
      L.armR.rotation.x = -1.5 - Math.sin(time * 8) * 1.1;
      L.legL.rotation.x = Math.max(0, Math.sin(time * 8)) * -0.6;
      L.legR.rotation.x = Math.max(0, -Math.sin(time * 8)) * -0.6;
    } else if (A.kind === "wait") {
      L.armR.rotation.x = -2.7;                                                 // a hand up: "high five?"
    } else if (A.kind === "five") {
      const clap = Math.sin(Math.PI * Math.min(u * 2, 1));
      L.armR.rotation.x = -2.0 - clap * 0.5;
      inner.position.y = Math.sin(Math.PI * u) * 0.06;
    }
  }
  for (let k = sparkles.length - 1; k >= 0; k--) {
    const p = sparkles[k], age = clock - p.born;
    p.s.position.addScaledVector(p.v, dt);
    const life = p.life || 1; // (Dec 13: falling petals live longer)
    p.s.material.opacity = Math.max(0, 1 - age / life);
    if (age > life) { p.parent.remove(p.s); p.s.material.dispose(); sparkles.splice(k, 1); }
  }
}

// ---------------------------------------------------------------------
// 5. Keyboard
// ---------------------------------------------------------------------

const held = new Set();
const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"];
window.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT") return; // typing a chat message: no walking, no keys
  if (e.target.tagName === "BUTTON" && (e.code === "Space" || e.code === "Enter")) return; // let buttons work
  startSound();
  if (GAME_KEYS.includes(e.code)) { held.add(e.code); e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === "Space") { if (cam.near) jumpKey(net.mode === "local" ? 0 : net.me); else toggleView(); } // Dec 13: close up, Space jumps
  if (e.code === "KeyV") toggleView();
  if (e.code === "ShiftRight" && net.mode === "local") jumpKey(1);
  if (e.code === "KeyE") callKey(net.mode === "local" ? 0 : net.me);
  if (e.code === "Enter") callKey(net.mode === "local" ? 1 : net.me);
  if (e.code === "KeyR") startOver();
  if (e.code === "KeyM") toggleSound();
  if (e.code === "KeyC" && calm.openChat) { e.preventDefault(); calm.openChat(); }
  if (e.code === "KeyG" && calm.openBag) calm.openBag();
  if (e.code === "KeyH" && calm.openWardrobe) calm.openWardrobe();
  if (e.code === "KeyQ") (calm.openMap || toggleMap)();
  if (e.code === "KeyF") fishKey(net.mode === "local" ? 0 : net.me);
  if (e.code === "Slash" && net.mode === "local") fishKey(1);
  if (e.code === "KeyB" && calm.openAlbum) calm.openAlbum();
  if (e.code === "KeyK") snapPhoto();
  if (e.code === "KeyJ" && calm.openBagPanel) calm.openBagPanel(); // Dec 13: the Bag
  if (e.code === "Escape") toggleMap(false);
  const e1 = ["Digit1", "Digit2", "Digit3"].indexOf(e.code), e2 = ["Digit8", "Digit9", "Digit0"].indexOf(e.code);
  if (e1 >= 0) emote(net.mode === "local" ? 0 : net.me, e1);
  if (e2 >= 0) emote(net.mode === "local" ? 1 : net.me, e2);
  const a1 = ["Digit4", "Digit5", "Digit6", "Digit7"].indexOf(e.code), a2 = ["KeyU", "KeyI", "KeyO", "KeyP"].indexOf(e.code);
  if (a1 >= 0) act(net.mode === "local" ? 0 : net.me, a1);
  if (a2 >= 0) act(net.mode === "local" ? 1 : net.me, a2);
  timeKey(e);
});
window.addEventListener("keyup", (e) => held.delete(e.code));
window.addEventListener("blur", () => held.clear()); // edge case: no "stuck" keys

// ---------------------------------------------------------------------
// 6. Walking on a sphere
// Up/down/left/right follow the screen, so "up" always means "away
// from me on the screen", in both the far and the close view.
// ---------------------------------------------------------------------

const SPEED = 0.5;  // world units per second (slower with smaller people, so a hill takes a while to climb)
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
  if (t.boat != null) { if (!isRemote(t)) t.row = rowInput(t); t.moving = false; return; } // in a boat: rowing, not walking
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
  t.trying = len >= 0.1; // a walk key is held (even if the sea stops you): used to stand up (7h)
  if (len < 0.1) return;
  if (len > 1) { x /= len; y /= len; }

  const n = t.dir;
  // Screen directions, flattened onto the ground under the traveler.
  const right = camRight.clone().addScaledVector(n, -camRight.dot(n)).normalize();
  const fwd = camUp.clone().addScaledVector(n, -camUp.dot(n)).normalize();
  const move = right.multiplyScalar(x).addScaledVector(fwd, y);
  const axis = new THREE.Vector3().crossVectors(n, move).normalize();
  const step = (SPEED * Math.min(len, 1) * dt) / R;
  // Dec 7: mountains. Uphill is slower the steeper it is; where it is too steep
  // (about 55 degrees), try a little to the left or right, so you walk around it.
  const air = t.jump && t.lift > 0.03; // Dec 13: in a jump you get over steep bits and small trees
  // in the air, measure from your feet: you can step up onto ground as high as you are
  const here = surfaceRadius(n) + (air ? t.lift : 0), landHere = landAt(n).value, inside = obstacleDepth(n, air);
  const tryDir = (turn) => {
    const m = move.clone().applyAxisAngle(n, turn).normalize();
    const nx = n.clone().applyAxisAngle(new THREE.Vector3().crossVectors(n, m).normalize(), step).normalize();
    const land = landAt(nx).value;
    if (land < 0.06 && land <= landHere) return null; // the sea (and the beach edge) stops you; but you can always walk back inland (Dec 8: stuck at shores)
    const d = obstacleDepth(nx, air);
    if (d > 0 && d >= inside - 1e-6) return null;      // houses and trees are solid; if you are already inside one, you can walk out
    const slope = (surfaceRadius(nx) - here) / (step * R);
    return slope > TOO_STEEP ? null : { nx, m, slope };
  };
  let go = null;
  for (const turn of [0, 0.6, -0.6, 1.1, -1.1, 1.5, -1.5]) { go = tryDir(turn); if (go) break; } // slide along walls and coasts
  if (!go) { if (!toldSteep && landAt(n).land) { toldSteep = true; showPrompt("Too steep here. Jump (Space) or walk around.", 3); } return; }
  const slow = !air && go.slope > 0.4 ? Math.max(0.35, 1 - (go.slope - 0.4) * 0.6) : 1; // climbing is slow (not in a jump)
  t.dir.copy(n.clone().applyAxisAngle(new THREE.Vector3().crossVectors(n, go.m).normalize(), step * slow).normalize());
  t.face.copy(go.m);
  t.moving = true;
}
const TOO_STEEP = 1.4; // rise / run (about 55 degrees)
let toldSteep = false;

// Dec 13 (classmates, Dec 7: "can't I jump? … here there is a jump, but it is only an
// animation"; they wanted to get over rocks and hills): Space (close up) or right
// Shift for traveler 2 on one screen, or the Jump button on a phone. A short hop:
// while you are up, you can step onto ground as high as your feet, and small trees do not stop you.
// Houses, big trees and the sea still do. Online, the friend sees the hop.
const HOP_TIME = 0.6, HOP_HIGH = 0.24, LOW_TREE = 0.06; // (JUMP_TIME is the fish's jump)
function jumpKey(i) {
  const t = travelers[i];
  if (!t || isRemote(t) || t.jump || t.flight || t.boat != null || sit.on || room.active) return;
  if (t.fishing) stopFishing(i);
  t.jump = { start: clock };
  t.action = { kind: "hop", start: clock, dur: HOP_TIME }; // (Dec 14, my note: no jump sound)
}
function updateJumps() {
  for (const t of travelers) {
    if (isRemote(t)) { // the friend's jump: the height comes with their position; here only the pose
      if (t.remoteJump && !t.wasJumping) t.action = { kind: "hop", start: clock, dur: HOP_TIME };
      t.wasJumping = t.remoteJump; continue;
    }
    if (!t.jump) continue;
    const u = (clock - t.jump.start) / HOP_TIME;
    if (u >= 1) { t.jump = null; t.lift = 0; landingPuff(t); continue; }
    t.lift = Math.sin(Math.PI * u) * HOP_HIGH;
  }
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
  if (travelers.some((t) => t.boat != null)) return;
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
  const b = boatOf(t);
  if (b) { // sitting in the boat, rowing
    const i = travelers.indexOf(t);
    const seat = new THREE.Vector3(0, 0.03, SEATS[i] * PEOPLE / 0.38).applyQuaternion(b.mesh.group.quaternion);
    t.body.position.copy(b.mesh.group.position).add(seat);
    t.body.quaternion.copy(b.mesh.group.quaternion);
    const L = t.limbs, row = Math.sin(clock * 6) * Math.min(b.speed / BOAT_FAST, 1);
    animateTraveler(t, placeTraveler.dt || 0.016, true, true);  // sitting in the boat, arms on the oars
    L.armL.rotation.x = L.armR.rotation.x = -0.9 + row * 0.5;   // arms pull the oars
    return;
  }
  const n = t.dir;
  t.body.position.copy(n).multiplyScalar(surfaceRadius(n));
  const sitting = sit.on;  // sitting by the water together (7h): both face the water
  const fwd = sitting ? sit.seaDir.clone() : t.face.lengthSq() > 0 ? t.face.clone() : new THREE.Vector3().crossVectors(n, Y_AXIS).normalize();
  fwd.addScaledVector(n, -fwd.dot(n)).normalize();
  const side = new THREE.Vector3().crossVectors(n, fwd).normalize();
  t.body.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, n, fwd));
  // a tiny bounce while walking
  const bob = (t.moving ? Math.abs(Math.sin(clock * 9)) * 0.05 * PEOPLE : 0) + (t.lift || 0);
  // Swing arms and legs while walking; rest when standing.
  const L = t.limbs;
  animateTraveler(t, placeTraveler.dt || 0.016, sit.k > 0.01 ? sit.k : 0); // Kenney's walk / idle / sit (eased)
  t.body.position.addScaledVector(n, bob);
  if (t.emote && clock < t.emote.until) { // emote arm moves
    if (t.emote.kind === "wave") L.armR.rotation.x = -2.7 + Math.sin(clock * 12) * 0.35;  // arm up, waving
    else if (t.emote.kind === "follow") L.armR.rotation.x = -1.5;                          // arm points forward
    else { L.armL.rotation.x = L.armR.rotation.x = -0.9; }                                 // hands together (heart)
  }
  // (sitting: Kenney's sit pose already brings the body down to the ground)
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
  tundra: ["#ffffff", "#d8c8f0", "#f3d36b"], grassland: ["#f3d36b", "#f6b07a", "#c9b6e8"],
  mediterranean: ["#c9b6e8", "#f2a7b8", "#ffffff"], wetland: ["#ffffff", "#f2a7b8", "#bfe0f2"],
};

// Dec 13 (my feedback: the flowers looked like stones; they were one squashed
// icosahedron): a small flower with five round petals (in the flower's own color),
// a yellow middle, and a green stem with two leaves. Three instanced meshes that move
// together, so hundreds of flowers still draw in three calls. Still smaller than trees.
const FS = PEOPLE * 1.3; // flower size
const petal = new THREE.IcosahedronGeometry(0.03 * FS, 0), leaf = new THREE.IcosahedronGeometry(0.02 * FS, 0);
const flowerGeo = mergeShapes([0, 1, 2, 3, 4].map((k) => {
  const a = (k / 5) * Math.PI * 2;
  return [petal, new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.032 * FS, 0.095 * FS, Math.sin(a) * 0.032 * FS)
    .multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(new THREE.Matrix4().makeScale(1.15, 0.45, 0.85))];
}));
const flowerCoreGeo = mergeShapes([[new THREE.IcosahedronGeometry(0.02 * FS, 0), M4(0, 0.103 * FS, 0, 1, 0.7, 1)]]);
const flowerStemGeo = mergeShapes([
  [new THREE.CylinderGeometry(0.005 * FS, 0.006 * FS, 0.095 * FS, 5), M4(0, 0.047 * FS, 0)],
  [leaf, new THREE.Matrix4().makeTranslation(0.016 * FS, 0.035 * FS, 0).multiply(new THREE.Matrix4().makeRotationZ(-0.5)).multiply(new THREE.Matrix4().makeScale(1.4, 0.35, 0.7))],
  [leaf, new THREE.Matrix4().makeTranslation(-0.014 * FS, 0.05 * FS, 0.004 * FS).multiply(new THREE.Matrix4().makeRotationZ(0.5)).multiply(new THREE.Matrix4().makeScale(1.3, 0.35, 0.7))],
]);
const flowerMesh = new THREE.InstancedMesh(flowerGeo, paint({ flatShading: true }), MAX_FLOWERS);   // petals
const flowerCore = new THREE.InstancedMesh(flowerCoreGeo, paint({ color: "#f6cf5a", flatShading: true }), MAX_FLOWERS);
const flowerStem = new THREE.InstancedMesh(flowerStemGeo, paint({ color: "#6f9a55", flatShading: true }), MAX_FLOWERS);
const flowerParts = [flowerMesh, flowerCore, flowerStem];
// (r128 needs the color buffer made while count is full size)
for (let i = 0; i < MAX_FLOWERS; i++) flowerMesh.setColorAt(i, new THREE.Color("#ffffff"));
flowerParts.forEach((m) => { m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); });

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
  flowerParts.forEach((m) => { m.count = flowers.length; });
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
    flowerParts.forEach((m) => m.setMatrixAt(i, fm));
    if (t >= 1) f.done = true;
    changed = true;
  });
  if (changed) flowerParts.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
}

// A soft dotted line between the two when they are close enough.
const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.12, gapSize: 0.18, transparent: true, opacity: 0.8 }));
scene.add(line);
line.computeLineDistances();
const lineA = new THREE.Vector3(), lineB = new THREE.Vector3();
function updateLine() {
  line.visible = isTogether();
  if (!line.visible) return;
  const [a, b] = travelers;
  lineA.copy(a.body.position).addScaledVector(a.dir, 0.35 * PEOPLE);
  lineB.copy(b.body.position).addScaledVector(b.dir, 0.35 * PEOPLE);
  // Move the two ends of the same line. (Making a new line every frame left the old one in graphics memory.)
  lineGeo.attributes.position.setXYZ(0, lineA.x, lineA.y, lineA.z).setXYZ(1, lineB.x, lineB.y, lineB.z).needsUpdate = true;
  lineGeo.attributes.lineDistance.setX(1, lineA.distanceTo(lineB)).needsUpdate = true;
}

// ---------------------------------------------------------------------
// 7b. A small wonder: two "together stones". If each traveler stands on
// one stone at the same time, a big tree grows. One person alone can't
// do it. (More wonders on other continents are planned.)
// ---------------------------------------------------------------------

const STONES = [fromLatLon(51, 9), fromLatLon(51, 15)];
const TREE_AT = fromLatLon(52.6, 12);
const STONE_REACH = 0.3;  // how close counts as "standing on it" (the stones are bigger now)
const WONDER_HOLD = 1.2;  // both must stand there this long (seconds)

const wonder = { done: false, hold: 0, grownAt: null, stoneMeshes: [], rings: [], tree: null, toldNear: false };

function buildWonder() {
  STONES.forEach((dir) => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 40), new THREE.MeshBasicMaterial({ color: "#7fe3d2", transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring); wonder.rings.push(ring);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.09, 9),
      paint({ color: "#d9e6e3", emissive: "#6fd3c0", emissiveIntensity: 0.15, flatShading: true }));
    stone.position.y = 0.04;
    g.add(stone);
    const m = new THREE.Matrix4(); placeOnSurface(m, dir, 0, 1, 0);
    g.applyMatrix4(m);
    scene.add(g);
    wonder.stoneMeshes.push(stone);
  });
  // The tree (hidden until it grows). Dec 13 (my feedback: a stick with four
  // gems looked abstract): a blossom tree. A gently bent trunk with two branches,
  // round blossom clusters in pinks and peach, and a few small glowing gold fruits
  // for luck. Each part has a time to appear: the trunk grows up first, then the
  // branches, then the blossoms pop open one by one, then the fruits light up.
  const tree = new THREE.Group();
  wonder.parts = [];
  const bark = paint({ color: "#8a6a4a", flatShading: true });
  const part = (obj, delay, dur, pop) => { obj.userData.full = obj.scale.clone(); obj.scale.setScalar(0.0001); wonder.parts.push({ obj, delay, dur, pop }); tree.add(obj); return obj; };
  const limb = (r0, r1, len, x, y, z, rx, rz, delay) => { // a piece of trunk or branch that grows out from its base
    const g = new THREE.CylinderGeometry(r1, r0, len, 7); g.translate(0, len / 2, 0);
    const m = new THREE.Mesh(g, bark); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true;
    return part(m, delay, 0.9, false);
  };
  limb(0.2, 0.15, 0.75, 0, 0, 0, 0, 0.06, 0);                 // trunk, lower
  limb(0.15, 0.11, 0.5, -0.045, 0.73, 0, 0, -0.14, 0.6);      // trunk, upper (bends back a little; Dec 13: shorter, a lower crown)
  limb(0.09, 0.05, 0.7, 0.03, 1.0, 0.02, 0.15, -0.85, 1.1);   // branch to the right
  limb(0.08, 0.045, 0.6, 0.02, 1.05, -0.02, -0.2, 0.9, 1.25); // branch to the left
  const blossom = (c, x, y, z, r, delay) => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), paint({ color: c, flatShading: true }));
    m.position.set(x, y, z); m.scale.set(1, 0.82, 1); m.castShadow = true;
    m.userData.sway = Math.random() * 6.28;
    return part(m, delay, 0.55, true);
  };
  [["#f2a7b8", 0.0, 1.70, 0.0, 0.5, 1.8], ["#f6c2cf", 0.62, 1.47, 0.12, 0.38, 2.0], ["#f4b3a0", -0.58, 1.51, -0.1, 0.4, 2.15],
   ["#f9d3dc", 0.3, 2.00, -0.15, 0.36, 2.3], ["#ef98ab", -0.3, 1.95, 0.2, 0.34, 2.45], ["#f6c2cf", 0.12, 1.40, 0.42, 0.32, 2.6],
   ["#f4b3a0", -0.12, 1.45, -0.45, 0.3, 2.75], ["#fbe0e6", 0.85, 1.70, -0.2, 0.26, 2.9], ["#f2a7b8", -0.82, 1.77, 0.15, 0.26, 3.05]]
    .forEach(([c, x, y, z, r, d]) => blossom(c, x, y, z, r, d));
  const fruitMat = addNightLight(new THREE.MeshBasicMaterial({ color: "#ffd66b" }), "1.0, 0.84, 0.42", "1.0, 0.88, 0.5");
  [[0.42, 1.27, 0.3], [-0.4, 1.33, 0.28], [0.15, 1.25, -0.35], [0.66, 1.30, -0.15], [-0.62, 1.35, -0.22]].forEach(([x, y, z], k) => {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), fruitMat); f.position.set(x, y, z);
    part(f, 3.4 + k * 0.15, 0.4, true);
  });
  const holder = new THREE.Group();
  holder.add(tree);
  const m = new THREE.Matrix4(); placeOnSurface(m, TREE_AT, -0.05, 0.55, 0.6); // about 4x a traveler: big, but still a tree
  holder.applyMatrix4(m);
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
  // The rings breathe until the tree has grown.
  wonder.rings.forEach((r, i) => { r.visible = !wonder.done; r.scale.setScalar(1 + Math.sin(clock * 2.2 + i) * 0.12); r.material.opacity = 0.45 + Math.sin(clock * 2.2 + i) * 0.25; });
  // Say once what the stones are for, when someone comes near.
  const mid = STONES[0].clone().add(STONES[1]).normalize();
  if (!wonder.done && !wonder.toldNear && travelers.some((t) => distOnPlanet(t.dir, mid) < 1.1)) {
    wonder.toldNear = true;
    showPrompt("Two glowing stones. Stand on them together.", 5);
  }
  // Grow the tree after the wonder happens: each part at its own time (about 4 seconds in all),
  // the blossoms and fruits with a little bounce. Then the blossoms sway in the wind.
  if (wonder.grownAt !== null) { // (Dec 13: not ">= 0": the clock is below 0 during the intro)
    const t = clock - wonder.grownAt;
    for (const p of wonder.parts) {
      const u = THREE.MathUtils.clamp((t - p.delay) / p.dur, 0, 1);
      const k = p.pop ? 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2) // ease out with a little overshoot (a pop)
        : 1 - Math.pow(1 - u, 3);
      const f = p.obj.userData.full;
      p.obj.scale.set(f.x * Math.max(k, 0.0001), f.y * Math.max(k, 0.0001), f.z * Math.max(k, 0.0001));
      if (p.pop && u >= 1 && p.obj.userData.sway !== undefined) p.obj.rotation.z = Math.sin(clock * 1.2 + p.obj.userData.sway) * 0.05; // a little wind
    }
    // now and then a petal falls (only when someone is near, so it costs nothing far away)
    if (t > 4.5 && clock > (wonder.nextPetal || 0) && travelers.some((tr) => distOnPlanet(tr.dir, TREE_AT) < 3)) {
      wonder.nextPetal = clock + 0.5 + Math.random() * 0.6;
      const at = wonder.tree.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.35 + Math.random() * 0.5, (Math.random() - 0.5) * 1.2));
      const up = at.clone().normalize(), side = new THREE.Vector3().crossVectors(up, Y_AXIS).normalize();
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTexture, color: "#f7b6c6", transparent: true, depthWrite: false }));
      s.scale.setScalar(0.035); s.position.copy(at); scene.add(s);
      sparkles.push({ s, v: up.multiplyScalar(-0.18).addScaledVector(side, (Math.random() - 0.5) * 0.12), born: clock, parent: scene, life: 3 });
    }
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
  wonder.grownAt = instant ? clock - 10 : clock; // instant (joining late): already grown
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
const FLIGHT_TIME = 2.0;     // seconds in the air
const FLIGHT_CROUCH = 0.35;  // first, a little crouch (Dec 7: flying like in party games)
const FLIGHT_LAND = 0.5;     // then, after landing, a squash and bounce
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
  if (boatKey(i)) return;            // by a boat: get on / get off
  if (travelers[i].boat != null) return;
  if (doorKey(i)) return;            // at a door: go in / go out
  if (room.active) { if (!chestKey(i)) seatKey(i); return; } // inside: open the chest, sit, lie down, or get up (no calling or flying)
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
  if (t.boat != null || other.boat != null) return; // nobody flies into the sea
  const oi = 1 - i;
  // Far away, or (Dec 14, my friend's idea) simply not on the screen: then the friend can fly to you.
  if (distOnPlanet(t.dir, other.dir) < FAR_FOR_FLIGHT && !t.offScreen) return;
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
  const el = clock - f.start;
  t.moving = false;
  if (el < FLIGHT_CROUCH) { t.lift = 0; return; } // crouching, ready to jump
  const k = Math.min((el - FLIGHT_CROUCH) / FLIGHT_TIME, 1);
  const e = k * k * (3 - 2 * k); // smooth start and end
  // Move along the surface (a great circle), and up in an arc.
  const ang = f.from.angleTo(f.to);
  if (ang > 1e-4) {
    const axis = new THREE.Vector3().crossVectors(f.from, f.to).normalize();
    t.dir.copy(f.from).applyAxisAngle(axis, ang * e).normalize();
    t.face.crossVectors(axis, t.dir).normalize();
  }
  t.lift = Math.sin(Math.PI * k) * Math.min(4, ang * R * 0.3); // a high, round arc
  if (k >= 1) { t.flight = null; t.lift = 0; t.landing = clock; landingPuff(t); }
}

// How flying looks (Dec 7, like party games): crouch, curl into a ball and roll
// through the air with a trail of colored stars, then land with a squash and a
// little puff of dust. Runs after the other body moves each frame.
const TRAIL_COLORS = ["#ffd36b", "#ff9fbf", "#9fd8ff", "#bff29a"];
let lastTrail = 0;
function flightLook() {
  for (const t of travelers) {
    const inner = t.inner, L = t.limbs, f = t.flight;
    const inAir = f ? clock - f.start >= FLIGHT_CROUCH : (isRemote(t) && t.lift > 0.05 && !t.remoteJump); // the friend's flight: from the height they send (a jump is not a flight)
    if (f && !inAir) { // crouch: squash down
      const s = (clock - f.start) / FLIGHT_CROUCH;
      inner.scale.set(PEOPLE * (1 + 0.22 * s), PEOPLE * (1 - 0.32 * s), PEOPLE * (1 + 0.22 * s));
      inner.rotation.x = 0;
      L.armL.rotation.x = L.armR.rotation.x = 0.6 * s;
    } else if (inAir) { // a ball, rolling forward
      inner.scale.setScalar(PEOPLE * 0.9);
      const th = (clock * 11) % (Math.PI * 2), c = 0.42 * PEOPLE * 0.9; // spin around the middle of the body, not the feet
      inner.rotation.x = th;
      inner.position.set(0, c - c * Math.cos(th), -c * Math.sin(th));
      L.armL.rotation.x = L.armR.rotation.x = -2.4; L.legL.rotation.x = L.legR.rotation.x = -1.6;
      if (false && clock - lastTrail > 0.035) { // (Dec 14, my note: no smoke-like trails) a trail of stars
        lastTrail = clock;
        const at = t.body.getWorldPosition(new THREE.Vector3()).addScaledVector(t.dir, 0.4 * PEOPLE);
        spark(at, TRAIL_COLORS[Math.floor(clock * 20) % TRAIL_COLORS.length], 0.05 + Math.random() * 0.03, 0.08, true);
      }
    } else if (t.landing && clock - t.landing < FLIGHT_LAND) { // land: squash and bounce back
      const u = (clock - t.landing) / FLIGHT_LAND;
      const y = 1 - 0.38 * Math.exp(-5 * u) * Math.cos(11 * u);
      inner.scale.set(PEOPLE / Math.sqrt(y), PEOPLE * y, PEOPLE / Math.sqrt(y));
      inner.rotation.x = 0;
    } else if (!room.active && inner.scale.y !== PEOPLE) {
      inner.scale.setScalar(PEOPLE); inner.rotation.x = 0; inner.position.z = 0;
    } else if (!room.active) { inner.rotation.x = 0; inner.position.z = 0; }
  }
}
// Dec 14 (my note): hold hands. When the two of you stand or walk right next to each other
// (and nobody is jumping, rowing, fishing or doing a move), each one reaches the arm on the
// friend's side out to the friend. Both screens work this out from the two positions they
// already have, so nothing new is sent online.
const HOLD_DIST = 1.2 * PERSONAL, _hand = new THREE.Vector3(), _handR = new THREE.Vector3(), _handL = new THREE.Vector3(), _handTilt = new THREE.Quaternion();
function updateHands() {
  const [a, b] = travelers;
  const busy = (t) => t.boat != null || t.flight || t.jump || t.action || t.fishing || (t.emote && clock < t.emote.until);
  const holding = !room.active && !sit.on && distOnPlanet(a.dir, b.dir) < HOLD_DIST && !busy(a) && !busy(b);
  for (const [t, o] of [[a, b], [b, a]]) {
    t.holding = holding;
    if (!holding) continue;
    o.body.getWorldPosition(_hand);
    const dR = t.limbs.armR.getWorldPosition(_handR).distanceToSquared(_hand), dL = t.limbs.armL.getWorldPosition(_handL).distanceToSquared(_hand);
    const right = dR < dL; // the arm that is already nearer the friend
    const arm = right ? t.limbs.armR : t.limbs.armL;
    arm.quaternion.setFromAxisAngle(Z_AXIS, right ? 1.5 : -1.5)                   // out to the side, toward the friend
      .multiply(_handTilt.setFromAxisAngle(X_AXIS, -0.2));                        // and a little forward
  }
}
function spark(at, color, size, speed, glow) { // one small sprite that drifts and fades (uses the sparkles list)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture, color, transparent: true, depthTest: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
  s.scale.setScalar(size); s.renderOrder = 12; s.position.copy(at);
  scene.add(s);
  sparkles.push({ s, v: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(speed), born: clock, parent: scene });
}
// Dec 14 (my note: the landing dust looked like yellow smoke, and the "boing" was too much,
// above all inside the houses): landing is quiet now and leaves nothing behind. The body still
// squashes and bounces back (flightLook).
function landingPuff(t) {}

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
    projV.copy(p).project(camera);
    let x = (projV.x + 1) / 2 * w, y = (1 - projV.y) / 2 * h;
    const onScreen = !hidden && projV.z < 1 && x > 0 && x < w && y > 0 && y < h;
    t.offScreen = !onScreen; // Dec 14: used by the call (you can call when your friend can't see you)
    // Online, only show the friend's arrow (you always know where you are).
    if (net.mode !== "local" && i === net.me) { el.hidden = true; return; }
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
let heldPrompt = null; // while the opening title shows, a prompt waits (it would cover the title)
function showPrompt(text, seconds) {
  if (window.introShowing) { heldPrompt = [text, seconds]; return; }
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

const DOOR_REACH = 0.3;           // how close to the door counts as "at the door" (Dec 8: 0.25 -> 0.3; houses are solid now, so you stand in front)
// (ENTER_COUNT, how many houses you can visit on each continent, is set above buildThings(), which needs it)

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
// Houses you can visit look different (Dec 6, teacher feedback: make them easy to spot):
// a warm yellow door, a bigger lantern that glows also by day, and a sign above the
// roof when you are close (the sign is made in 7g, like the boat and stone signs).
doors.forEach((d) => doorMesh.setColorAt(houses.indexOf(d.house), C("#f2c25c"))); // door instance i belongs to house i
doorMesh.instanceColor.needsUpdate = true;
const lanternMat = addNightLight(new THREE.MeshBasicMaterial({ color: "#ffffff" }), "1.0, 0.86, 0.55", "1.0, 0.84, 0.48");
const potMeshes = [];
doors.forEach((d) => {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.32, 5), paint({ color: "#5b4636" }));
  post.position.set(0.2, 0.16, 0.18);
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), lanternMat); // 1.5x bigger than before
  lantern.position.set(0.2, 0.34, 0.18);
  const pot = new THREE.Group(); // appears after you visited together
  const potBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.05, 7), paint({ color: "#b8684e" }));
  potBase.position.y = 0.025;
  const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), paint({ color: "#f2a7b8", flatShading: true }));
  bloom.position.y = 0.075;
  pot.add(potBase, bloom); pot.position.set(-0.12, 0, 0.2); pot.visible = false;
  g.add(post, lantern, pot);
  g.position.copy(d.p); g.quaternion.copy(d.q); g.scale.setScalar(d.house.scale);
  scene.add(g);
  d.pot = pot;
  d.signAt = d.house.dir.clone().multiplyScalar(surfaceRadius(d.house.dir) + 0.6 * d.house.scale); // just above the roof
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
  meadow: { wall: "#f4ecdd", floor: "#c69a72", rug: "#a9c98f", extra: "books" },
  forest: { wall: "#eaf0e2", floor: "#b8916b", rug: "#e0a98c", extra: "plants" },
  taiga: { wall: "#efe8dc", floor: "#a98262", rug: "#9cb6c8", extra: "fire" },
  snow: { wall: "#eaeef0", floor: "#a07c5e", rug: "#d98a7c", extra: "fire" },
  jungle: { wall: "#f4ecd8", floor: "#b98f66", rug: "#e8c49a", extra: "plants" },
  savanna: { wall: "#f5e6cc", floor: "#c4966c", rug: "#d9937a", extra: "pots" },
  desert: { wall: "#f5e2c2", floor: "#cfa77c", rug: "#c97a64", extra: "pots" },
  mountain: { wall: "#eee8e0", floor: "#a58266", rug: "#9bb592", extra: "fire" },
  tundra: { wall: "#ece7df", floor: "#9c7a5c", rug: "#c98f7c", extra: "fire" },
  grassland: { wall: "#f4ead6", floor: "#c29a70", rug: "#e2b36a", extra: "books" },
  mediterranean: { wall: "#f6efe4", floor: "#c8a07a", rug: "#7fb3ad", extra: "pots" },
  wetland: { wall: "#eaf0e4", floor: "#a98a68", rug: "#9cb6c8", extra: "plants" },
};

// Dec 13 (my play test): inside a house the side walls and the ceiling beam flickered while
// walking and for about two seconds after. First try: drop the brush pattern (not enough).
// What it really was: the toon material
// lights in a few steps, and where a wall's light falls right on a step, pixels next to each other
// flip between the two steps, and they shimmer when the camera moves. Inside, a smooth (Lambert)
// material has no steps, so nothing can flip.
// The smooth material came out darker than the toon one under the same lights, so each room
// surface also gives off a little of its own color (emissive). The travelers keep the same light.
function lam(color) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.emissive.set(color).multiplyScalar(0.42);
  return m;
}
function box(w, h, d, color, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(color)); b.position.set(x, y, z); return b; }

function buildRoom(door) {
  if (room.group) roomScene.remove(room.group);
  const st = STYLES[door.biome] || STYLES.meadow;
  const g = new THREE.Group();
  const W = ROOM.w, D = ROOM.d, H = ROOM.h;
  room.obstacles = [];
  room.fire = null; room.fan = null; room.hatItem = null;
  room.door = door;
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
  const lampLight = new THREE.PointLight("#ffd9a0", 0.35, 3);
  lampLight.position.set(0.1, 0.62, 0.1); // the hanging lamp above the table (see addRoomDetails)
  g.add(lampLight);
  room.obstacles.push({ x: 0.1, z: 0.1, r: 0.33 });
  // bed (Dec 13: made smaller; it was about three travelers long. Now about 1.5 long and just wide enough for two)
  g.add(box(0.62, 0.16, 0.58, "#f4efe6", W / 2 - 0.45, 0.08, -D / 2 + 0.39));
  g.add(box(0.62, 0.05, 0.14, "#d9c7e0", W / 2 - 0.45, 0.185, -D / 2 + 0.18));    // pillow end
  room.obstacles.push({ x: W / 2 - 0.45, z: -D / 2 + 0.39, r: 0.36 });
  // the sofa (sit here together)
  g.add(box(0.8, 0.14, 0.32, "#7fb3ad", room.sofa.x, 0.12, room.sofa.y - 0.18 - 0.2));
  g.add(box(0.8, 0.28, 0.08, "#6fa39d", room.sofa.x, 0.2, room.sofa.y - 0.18 - 0.36));
  // something that fits the place
  if (st.extra === "fire") {
    g.add(box(0.5, 0.5, 0.2, "#8d8a86", -W / 2 + 0.5, 0.25, -D / 2 + 0.12));
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), new THREE.MeshBasicMaterial({ color: "#ff9a4a" }));
    fire.position.set(-W / 2 + 0.5, 0.12, -D / 2 + 0.2); g.add(fire); room.fire = fire;
    const fl = new THREE.PointLight("#ff9a4a", 0.3, 1.8); fl.position.copy(fire.position).setY(0.3); g.add(fl);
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
  // Dec 13: the chest, front right in front of the bed (see FINDS)
  {
    const find = doorFind(door), open = hasFind(find.id), cg = new THREE.Group();
    cg.position.set(CHEST.x, 0, CHEST.y);
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); cg.add(mesh); return mesh; };
    add(box(0.34, 0.18, 0.22, "#a9734a", 0, 0, 0), 0, 0.09, 0);                                            // the box
    [-0.1, 0.1].forEach((x) => add(box(0.03, 0.185, 0.225, "#d9b35a", 0, 0, 0), x, 0.09, 0));              // gold bands
    const lid = new THREE.Group(); lid.position.set(0, 0.18, -0.11); cg.add(lid);                         // turns at its back edge
    const top = box(0.35, 0.07, 0.23, "#b9804f", 0, 0.035, 0.11); lid.add(top);
    [-0.1, 0.1].forEach((x) => lid.add(box(0.032, 0.075, 0.235, "#d9b35a", x, 0.035, 0.11)));
    lid.add(box(0.05, 0.05, 0.02, "#d9b35a", 0, 0.01, 0.23));                                             // the lock
    if (open) lid.rotation.x = -1.9;
    g.add(cg);
    room.obstacles.push({ x: CHEST.x, z: CHEST.y, r: 0.24 });
    room.chest = { group: cg, lid, find, open, openAt: open ? -99 : null, told: "" };
  }
  addRoomDetails(g, st, door.biome);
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
// Small things that make a room feel lived in (Dec 6: "more detail in the rooms").
// All simple shapes, like the rest of the world. Colors follow the room style.
const WARM = ["jungle", "savanna", "desert", "mediterranean"];
function addRoomDetails(g, st, biome) {
  const W = ROOM.w, D = ROOM.d, H = ROOM.h;
  const back = -D / 2 + 0.03, left = -W / 2 + 0.03, right = W / 2 - 0.03;
  const cyl = (rt, rb, h, color, x, y, z, seg = 10) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(color)); m.position.set(x, y, z); g.add(m); return m; };
  const ball = (r, color, x, y, z) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), lam(color)); m.position.set(x, y, z); g.add(m); return m; };
  const glow = (r, color, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); g.add(m); return m; };

  // Window: curtains on both sides, a little plant on the sill.
  [-0.3 - 0.42, -0.3 + 0.42].forEach((x) => g.add(box(0.13, 0.52, 0.025, st.rug, x, 0.6, back + 0.04)));
  g.add(box(0.9, 0.025, 0.03, "#8a6a4a", -0.3, 0.86, back + 0.05));             // curtain rod
  cyl(0.03, 0.024, 0.05, "#c47a4a", -0.12, 0.44, back + 0.07);                   // sill pot
  ball(0.04, "#5e9a5a", -0.12, 0.49, back + 0.07);

  // A hanging lamp above the table (it glows).
  g.add(box(0.008, 0.25, 0.008, "#3f3328", 0.1, H - 0.125, 0.1));               // cord
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 12, 1, true), lam("#f2c25c"));
  shade.material.side = THREE.DoubleSide; shade.position.set(0.1, H - 0.28, 0.1); g.add(shade);
  glow(0.025, "#fff1c8", 0.1, H - 0.31, 0.1);

  // On the table: a vase of flowers, two cups, a bowl of fruit.
  cyl(0.025, 0.03, 0.08, "#9cb6c8", 0.0, 0.33, 0.05);
  [["#f2a7b8", -0.02, 0.0], ["#f3d36b", 0.02, 0.01], ["#ffffff", 0.0, -0.02]].forEach(([c, dx, dz]) => ball(0.02, c, 0.0 + dx, 0.39, 0.05 + dz));
  cyl(0.018, 0.015, 0.035, "#f4efe6", 0.25, 0.307, 0.2); cyl(0.018, 0.015, 0.035, "#f4efe6", -0.06, 0.307, 0.22);
  cyl(0.06, 0.035, 0.03, "#c9a27c", 0.24, 0.305, -0.0);
  [["#e8735a", 0.22, -0.01], ["#f3d36b", 0.26, 0.01], ["#9bb592", 0.24, 0.02]].forEach(([c, x, z]) => ball(0.018, c, x, 0.33, z));

  // Dec 13 (play tests: "you cannot do anything with the furniture"): places to sit or lie down.
  // rot: which way you face; lie: lie on your back, head toward the pillow (-z).
  room.seats = [
    { x: -0.32, z: 0.1, y: 0.17, rot: Math.PI / 2, word: "sit" }, { x: 0.52, z: 0.1, y: 0.17, rot: -Math.PI / 2, word: "sit" },   // the two chairs
    { x: room.sofa.x - 0.2, z: room.sofa.y - 0.36, y: 0.19, rot: 0, word: "sit" }, { x: room.sofa.x + 0.2, z: room.sofa.y - 0.36, y: 0.19, rot: 0, word: "sit" }, // the sofa
    { x: W / 2 - 0.6, z: -D / 2 + 0.5, y: 0.2, rot: 0, lie: true, word: "lie down" }, { x: W / 2 - 0.3, z: -D / 2 + 0.5, y: 0.2, rot: 0, lie: true, word: "lie down" }, // the bed
  ];
  room.seated = [-1, -1]; room.toldSeat = false;
  // Two chairs at the table.
  [[-0.32, 1], [0.52, -1]].forEach(([x, side]) => {
    g.add(box(0.2, 0.03, 0.2, "#9a7a5a", x, 0.17, 0.1));
    g.add(box(0.03, 0.24, 0.2, "#8a6a4a", x - side * 0.09, 0.3, 0.1));
    [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]].forEach(([dx, dz]) => g.add(box(0.02, 0.16, 0.02, "#7a5a3e", x + dx, 0.08, 0.1 + dz)));
    room.obstacles.push({ x, z: 0.1, r: 0.14 });
  });

  // Bed: a blanket, and a little table with a lamp next to it.
  g.add(box(0.64, 0.02, 0.32, st.rug, W / 2 - 0.45, 0.17, -D / 2 + 0.53));
  g.add(box(0.2, 0.2, 0.2, "#9a7a5a", W / 2 - 0.92, 0.1, -D / 2 + 0.2));
  cyl(0.012, 0.02, 0.1, "#5b4636", W / 2 - 0.92, 0.25, -D / 2 + 0.2);
  const bl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.05, 10, 1, true), lam("#f4e3c0")); bl.material.side = THREE.DoubleSide;
  bl.position.set(W / 2 - 0.92, 0.32, -D / 2 + 0.2); g.add(bl);
  glow(0.015, "#fff1c8", W / 2 - 0.92, 0.3, -D / 2 + 0.2);

  // Sofa cushions.
  [room.sofa.x - 0.25, room.sofa.x + 0.25].forEach((x, k) => g.add(box(0.16, 0.14, 0.05, k ? "#f3d36b" : st.rug, x, 0.28, room.sofa.y - 0.18 - 0.3)));

  // Right wall: a shelf with jars and a few books.
  g.add(box(0.08, 0.025, 0.6, "#8a6a4a", right - 0.04, 0.6, 0.45));
  [["#9cb6c8", 0.25], ["#e0a98c", 0.36], ["#c9b6e8", 0.47]].forEach(([c, z]) => cyl(0.025, 0.025, 0.07, c, right - 0.05, 0.65, z));
  [["#c86f5a", 0.6], ["#5e7f9a", 0.63], ["#d9b35a", 0.66]].forEach(([c, z]) => g.add(box(0.06, 0.12, 0.025, c, right - 0.05, 0.67, z)));

  // Left wall: two small pictures of landscapes.
  [[-0.35, "#bfe3f2", "#9bb592"], [-0.75, "#f6d6b8", "#7fb3ad"]].forEach(([z, sky, land]) => {
    g.add(box(0.02, 0.24, 0.3, "#6b4a34", left + 0.01, 0.62, z));
    g.add(box(0.012, 0.12, 0.25, sky, left + 0.022, 0.65, z));
    g.add(box(0.012, 0.07, 0.25, land, left + 0.022, 0.555, z));
  });

  // By the door: a coat hook with a scarf, and two pairs of shoes on the mat.
  g.add(box(0.03, 0.03, 0.3, "#6b4a34", left + 0.02, 0.72, 0.85));
  const hatHere = HATS.find((h) => h.from === room.door.name);
  if (hatHere && !wardrobe.found.has(hatHere.id)) { // this continent's hat hangs here until you find it
    const hat = makeHat(hatHere.id, "#ffffff");
    hat.scale.setScalar(0.5); hat.position.set(left + 0.1, 0.62 - 0.8 * 0.5, 0.85); // room size, not world size
    g.add(hat);
    room.hatItem = { id: hatHere.id, mesh: hat };
  } else {
    g.add(box(0.02, 0.3, 0.07, st.rug, left + 0.04, 0.56, 0.8)); // a scarf
  }
  [[0.3, travelers[0].color], [0.46, travelers[1].color]].forEach(([z, c]) => {
    g.add(box(0.1, 0.035, 0.05, c, left + 0.2, 0.02, z)); g.add(box(0.1, 0.035, 0.05, c, left + 0.2, 0.02, z + 0.07));
  });

  // Something that fits the place.
  if (WARM.includes(biome)) { // a slow ceiling fan
    const fan = new THREE.Group();
    fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8), lam("#8a6a4a")));
    for (let k = 0; k < 4; k++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.008, 0.07), lam("#c9a27c"));
      blade.position.set(Math.cos(k * Math.PI / 2) * 0.17, -0.02, Math.sin(k * Math.PI / 2) * 0.17);
      blade.rotation.y = -k * Math.PI / 2;
      fan.add(blade);
    }
    fan.position.set(W / 2 - 0.45, H - 0.08, -D / 2 + 0.7);
    g.add(fan); room.fan = fan;
  }
  if (st.extra === "fire") { // firewood next to the fireplace, a knitted blanket on the sofa
    for (let k = 0; k < 5; k++) { const log = cyl(0.03, 0.03, 0.2, "#8a6a4a", -W / 2 + 0.9, 0.03 + Math.floor(k / 3) * 0.055, -D / 2 + 0.12 + (k % 3) * 0.065, 7); log.rotation.x = Math.PI / 2; }
    g.add(box(0.3, 0.02, 0.28, "#c86f5a", room.sofa.x + 0.2, 0.2, room.sofa.y - 0.38));
  } else if (st.extra === "plants") { // a plant hanging from the ceiling
    g.add(box(0.006, 0.2, 0.006, "#3f3328", -0.95, H - 0.1, 0.5));
    cyl(0.06, 0.04, 0.07, "#b8684e", -0.95, H - 0.22, 0.5);
    [[0, 0], [0.04, 0.03], [-0.04, -0.02]].forEach(([dx, dz], k) => ball(0.045, "#4f9a55", -0.95 + dx, H - 0.26 - k * 0.04, 0.5 + dz));
  } else if (st.extra === "pots") { // a woven basket with a blanket
    cyl(0.1, 0.08, 0.12, "#d9b35a", -W / 2 + 0.35, 0.06, -0.2);
    g.add(box(0.14, 0.04, 0.14, st.rug, -W / 2 + 0.35, 0.13, -0.2));
  } else { // books: a globe on the shelf, a pile of books on the floor
    ball(0.06, "#7fb3ad", -W / 2 + 0.65, 0.78, -D / 2 + 0.12);
    [["#c86f5a", 0.02], ["#5e7f9a", 0.05], ["#d9b35a", 0.08]].forEach(([c, y]) => g.add(box(0.18, 0.03, 0.13, c, -W / 2 + 0.95, y, -D / 2 + 0.2)));
  }
  // Dec 13 (my feedback: the houses feel the same): one small thing that belongs to the continent.
  const where = room.door && room.door.name;
  if (where === "Europe") { // a row of small flower pots on the window sill
    [-0.55, -0.42, -0.18, -0.05].forEach((x, k) => { cyl(0.025, 0.02, 0.04, "#c8714f", x, 0.43, back + 0.07, 8); ball(0.024, ["#f2a7b8", "#f3d36b", "#ffffff", "#e8735a"][k], x, 0.475, back + 0.07); });
  } else if (where === "Asia") { // a red paper lantern hanging by the window
    g.add(box(0.006, 0.18, 0.006, "#3f3328", 0.35, H - 0.09, back + 0.25));
    cyl(0.075, 0.075, 0.14, "#d9534f", 0.35, H - 0.27, back + 0.25, 12).scale.set(1, 1, 1);
    ball(0.085, "#e0614f", 0.35, H - 0.27, back + 0.25).scale.set(1, 0.85, 1);
    cyl(0.05, 0.05, 0.02, "#d9b35a", 0.35, H - 0.19, back + 0.25); cyl(0.05, 0.05, 0.02, "#d9b35a", 0.35, H - 0.35, back + 0.25);
    glow(0.03, "#ffe1a8", 0.35, H - 0.27, back + 0.25);
  } else if (where === "Africa") { // a tall clay pot with stripes
    cyl(0.07, 0.09, 0.3, "#c47a4a", right - 0.15, 0.15, 0.55, 12); cyl(0.05, 0.07, 0.05, "#c47a4a", right - 0.15, 0.32, 0.55, 12);
    [0.08, 0.16, 0.24].forEach((y) => cyl(0.093, 0.093, 0.018, y === 0.16 ? "#3f3328" : "#f3d36b", right - 0.15, y, 0.55, 12));
  } else if (where === "North America") { // a red and black checked blanket over the sofa
    for (let k = 0; k < 6; k++) g.add(box(0.08, 0.022, 0.3, k % 2 ? "#2f2b2c" : "#c0453a", room.sofa.x - 0.2 + k * 0.08, 0.205, room.sofa.y - 0.38));
  } else if (where === "South America") { // a string of small colored flags along the top of the back wall
    g.add(box(1.6, 0.006, 0.006, "#3f3328", 0.2, H - 0.12, back + 0.05));
    ["#e8735a", "#f3d36b", "#5ab0e8", "#9cc394", "#f2a7b8", "#c9b6e8", "#e8735a", "#f3d36b"].forEach((c, k) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), lam(c)); f.rotation.x = Math.PI; f.position.set(-0.5 + k * 0.2, H - 0.18, back + 0.05); g.add(f);
    });
  } else if (where === "Oceania") { // a surfboard leaning on the wall, and two shells
    const board = cyl(0.07, 0.07, 0.62, "#5ab0e8", right - 0.08, 0.32, 0.65, 14); board.scale.set(1, 1, 0.18); board.rotation.z = 0.12;
    g.add(box(0.012, 0.6, 0.02, "#ffffff", right - 0.09, 0.32, 0.65));
    ball(0.035, "#f6d7c0", right - 0.3, 0.02, 0.75).scale.set(1, 0.5, 1); ball(0.03, "#f2b4c0", right - 0.38, 0.02, 0.68).scale.set(1, 0.5, 1);
  }
}

roomScene.background = new THREE.Color("#3a312b");
roomScene.add(new THREE.HemisphereLight(0xfff4e6, 0x6a5a4a, 0.42));
const roomSun = new THREE.DirectionalLight(0xfff0d6, 0.4); roomSun.position.set(-1, 2, 2); roomScene.add(roomSun);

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
  if (!door) {
    // by a house you can visit, but not at its door: say where the door is (Dec 8: "it often does not work")
    const h = doors.find((d) => distOnPlanet(t.dir, d.house.dir) < 0.5);
    if (h) { showPrompt("Go to the yellow door to go in.", 3); return true; }
    return false;
  }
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
  travelers.forEach((t) => {
    roomScene.add(t.body); t.body.quaternion.identity(); t.target = null;
    t.body.children[0].scale.setScalar(0.55);          // the room was made for this size
    t.body.userData.label.position.y = 0.68;
  });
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
    t.body.children[0].scale.setScalar(PEOPLE);
    t.body.userData.label.position.y = LABEL_Y;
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
  if (room.seated && room.seated[i] >= 0) room.seated[i] = -1; // walking gets you up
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

const CHEST = new THREE.Vector2(1.05, 0.7); // where the chest stands (room x, z): front right, in front of the bed, facing the camera
function doorFind(door) { // each house gives one thing from its continent (always the same one)
  const list = FINDS[door.name] || FINDS["Europe"], same = doors.filter((d) => d.name === door.name);
  return { ...list[Math.max(0, same.indexOf(door)) % list.length], place: door.name };
}
const byChest = (i) => room.chest && room.pos[i].distanceTo(CHEST) < 0.5;
function chestKey(i) { // true if E was for the chest
  const c = room.chest;
  if (!c || c.open || !byChest(i)) return false;
  if (byChest(0) && byChest(1)) { openChest(false); if (calm.onChest) calm.onChest(); }
  else showPrompt("Open it together: the other one comes to the chest too.", 3);
  return true;
}
function openChest(fromNetwork) {
  const c = room.chest;
  if (!room.active || !c || c.open) return;
  c.open = true; c.openAt = clock;
  playChord();
  burst(new THREE.Vector3(CHEST.x, 0.4, CHEST.y), room.group);
  giveFind(c.find);
}
function giveFind(f) {
  const date = new Date(gameNow()).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (f.wear) {
    wardrobe.extras.add(f.id);
    (net.mode === "local" ? [0, 1] : [net.me]).forEach((i) => setExtra(i, f.id)); // put it on right away, like a hat
  } else if (!bag.some((b) => b.id === f.id)) bag.push({ id: f.id, name: f.name, place: f.place, date });
  saveFinds();
  const btn = document.getElementById(f.wear ? "wardBtn" : "bagBtn");
  if (btn) { btn.classList.remove("glow"); void btn.offsetWidth; btn.classList.add("glow"); setTimeout(() => btn.classList.remove("glow"), 3200); }
  showFindCard(f, f.wear ? "You put it on. It is in your Wardrobe (H)" : "In your Bag (J)");
}
let findTimer = 0;
function showFindCard(f, tag) {
  const card = document.getElementById("findCard");
  if (!card) return;
  card.querySelector(".fc-ico use").setAttribute("href", "#i-f-" + f.id);
  card.querySelector(".cc-size").textContent = "";
  card.querySelector(".cc-who").textContent = `Found together in ${f.place}`;
  card.querySelector(".cc-name").textContent = f.name;
  card.querySelector(".cc-line").textContent = f.line;
  card.querySelector(".cc-tag").textContent = tag;
  card.classList.add("is-new");
  card.hidden = false; card.classList.remove("show"); void card.offsetWidth; card.classList.add("show");
  clearTimeout(findTimer);
  findTimer = setTimeout(() => { card.classList.remove("show"); findTimer = setTimeout(() => { card.hidden = true; }, 500); }, 4200);
}
// the co-op badge over the chest (the same picture as the badges outside)
const roomSign = (() => {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96;
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sprite.material.sizeAttenuation = false; sprite.renderOrder = 11; sprite.visible = false; sprite.scale.set(0.05, 0.05, 1);
  roomScene.add(sprite);
  return { sprite, canvas, tex, drawn: "" };
})();
function updateChest() {
  const c = room.chest;
  if (!c) { roomSign.sprite.visible = false; return; }
  if (c.openAt !== null) c.lid.rotation.x = -1.9 * Math.min(1, (clock - c.openAt) / 0.6) ** 0.7; // the lid swings open
  const who = [byChest(0), byChest(1)];
  roomSign.sprite.visible = !c.open && (who[0] || who[1]);
  if (roomSign.sprite.visible) {
    drawSign(roomSign, window.matchMedia("(pointer: coarse)").matches ? "\u261D" : "E", who);
    roomSign.sprite.position.set(CHEST.x, 0.5 + Math.sin(clock * 1.8) * 0.015, CHEST.y);
    const ready = who[0] && who[1], since = ready ? clock - roomSign.readyAt : 99, bounce = since < 0.6 ? 1 + Math.sin(Math.min(1, since / 0.6) * Math.PI) * 0.3 : 1;
    roomSign.sprite.scale.set(0.05 * bounce, 0.05 * bounce, 1);
    const say = ready ? "both" : "one";
    if (c.told !== say) { c.told = say; showPrompt(ready ? `Press ${net.mode === "local" ? "E (or Enter)" : "E"} to open the chest together.` : "A chest! Open it together: both stand by it.", 3); }
  } else if (!who[0] && !who[1]) c.told = "";
}

// E by a chair, the sofa or the bed: sit or lie down there. E again (or walking) gets you up.
function nearSeat(i) {
  if (!room.seats) return -1;
  let best = -1, bd = 0.42;
  room.seats.forEach((s, k) => { const d = Math.hypot(room.pos[i].x - s.x, room.pos[i].y - s.z); if (d < bd && !room.seated.includes(k)) { bd = d; best = k; } });
  return best;
}
function seatKey(i) {
  if (isRemote(travelers[i])) return;
  if (room.seated[i] >= 0) { room.seated[i] = -1; return; }
  const k = nearSeat(i);
  if (k >= 0) room.seated[i] = k;
}

const HOOK = new THREE.Vector2(-ROOM.w / 2 + 0.2, 0.85); // where the coat hook is (room x, z)
function updateRoom(dt) {
  [0, 1].forEach((i) => walkInRoom(i, dt));
  // keep the two from standing inside each other
  const [a, b] = room.pos, gap = a.distanceTo(b);
  if (gap < 0.22 && gap > 1e-4 && net.mode === "local") { const push = b.clone().sub(a).multiplyScalar((0.22 - gap) / gap / 2); a.sub(push); b.add(push); }
  travelers.forEach((t, i) => {
    const p = room.pos[i], s = room.seats && room.seated[i] >= 0 ? room.seats[room.seated[i]] : null;
    if (s) { // sitting on a chair or the sofa, or lying on the bed
      t.body.position.set(s.x, s.lie ? s.y + 0.11 : s.y + 0.02, s.lie ? s.z + 0.12 : s.z); // (measured: in the sit pose the hips are 0.015 above the feet point, so this puts them on the seat)
      t.body.rotation.set(s.lie ? -Math.PI / 2 : 0, s.rot, 0, "YXZ");
      animateTraveler(t, dt, s.lie ? false : 1);
      t.body.userData.spot.visible = false; t.body.userData.label.visible = true;
      return;
    }
    t.body.position.set(p.x, Math.abs(Math.sin(clock * 9 + i)) * (t.moving ? 0.02 : 0), p.y);
    t.body.rotation.set(0, room.face[i], 0);
    animateTraveler(t, dt, false);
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
  // Near a chair, the sofa or the bed: say how to use it (once per visit).
  if (!room.toldSeat) {
    const me = net.mode === "local" ? 0 : net.me, k = room.seated[me] < 0 ? nearSeat(me) : -1;
    if (k >= 0) { room.toldSeat = true; showPrompt(`Press E to ${room.seats[k].word}.`, 3); }
  }
  // Near the door: say how to go out.
  const mine = net.mode === "local" ? [0, 1] : [net.me];
  const atExit = mine.some((i) => room.pos[i].distanceTo(room.exit) < 0.35);
  if (atExit && !room.toldExit) { showPrompt(net.mode === "local" ? "Press E or Enter to go out." : "Press E to go out.", 3); room.toldExit = true; }
  if (!atExit) room.toldExit = false;
  // The hat on the coat hook: walk to it to take it (it is for both of you).
  if (room.hatItem && room.pos.some((p) => p.distanceTo(HOOK) < 0.4)) {
    const h = HATS.find((x) => x.id === room.hatItem.id);
    wardrobe.found.add(h.id); saveFinds(); // (Dec 13: kept after a reload)
    room.group.remove(room.hatItem.mesh); room.hatItem = null;
    playChord();
    mine.forEach((i) => wear(i, h.id)); // put it on right away (Dec 7: "Press H to try it on" opened the wardrobe, which was confusing)
    showPrompt(`You found a ${h.name.toLowerCase()} together and put it on! Press H to change clothes.`, 5);
  }
  updateChest();
  if (room.fire) room.fire.scale.y = 1 + Math.sin(clock * 12) * 0.12;
  if (room.fan) room.fan.rotation.y += 0.02; // the ceiling fan turns slowly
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
    showPrompt("A house you can visit.", 3);
  }
  toldDoor = d;
  lanternMat.color.setScalar(0.94 + Math.sin(clock * 2) * 0.06);
}

// ---------------------------------------------------------------------
// 7f. Docks and boats: crossing the sea together.
// A small dock with a boat waits on each continent (and on big islands),
// near real crossings. Both stand by the boat and press E to get on.
// Each person rows with their own keys: rowing together is fast, one
// person alone only drifts slowly. Press E near any shore to get off; the
// boat stays there, and the dock gets a new boat.
// ---------------------------------------------------------------------

const BOARD_REACH = 0.6;        // how close to the boat counts as "by the boat" (people stand on the shore, the boat is ~0.3 out)
const BOAT_FAST = 1.1;          // world units per second when both row the same way
const BOAT_SLOW = 0.22;         // one person alone: a slow drift
const SEATS = [0.11, -0.11];    // where each traveler sits (along the boat)

// Find a spot on the shore near a place, and which way the sea is.
function findShore(lat, lon) {
  const center = fromLatLon(lat, lon);
  let best = null;
  for (let ring = 0; ring <= 12 && !best; ring++) {
    for (let k = 0; k < 24 && !best; k++) {
      const a = (k / 24) * Math.PI * 2, r = ring * 0.004;
      const n = fromLatLon(lat + Math.cos(a) * r * 57.3, lon + Math.sin(a) * r * 57.3 / Math.max(Math.cos(lat * Math.PI / 180), 0.3));
      const info = landAt(n);
      if (!info.land || info.coast > 0.5 || info.coast < 0.08) continue;
      // which way is the sea? try 16 directions, 0.45 units out
      let seaDir = null, low = Infinity;
      for (let j = 0; j < 16; j++) {
        const b = (j / 16) * Math.PI * 2;
        const east = new THREE.Vector3().crossVectors(Y_AXIS, n).normalize(), north = new THREE.Vector3().crossVectors(n, east);
        const t = east.clone().multiplyScalar(Math.cos(b)).addScaledVector(north, Math.sin(b));
        const m = n.clone().applyAxisAngle(new THREE.Vector3().crossVectors(n, t).normalize(), 0.45 / R).normalize();
        const c = landAt(m).coast;
        if (c < low) { low = c; seaDir = t; }
      }
      if (low < -0.25) best = { n, seaDir };
    }
  }
  return best;
}

const docks = [];
const boats = [];
const boatWood = paint({ color: "#b98058" }), boatInside = paint({ color: "#8c5d3e" }), oarMat = paint({ color: "#d9b88c" });

function makeBoatMesh() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), boatWood);
  hull.scale.set(0.13, 0.085, 0.31); hull.position.y = 0.05; hull.castShadow = true;
  const inside = new THREE.Mesh(new THREE.CircleGeometry(1, 18), boatInside);
  inside.rotation.x = -Math.PI / 2; inside.scale.set(0.115, 0.29, 1); inside.position.y = 0.035;
  g.add(hull, inside);
  SEATS.forEach((z) => { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.015, 0.05), boatWood); seat.position.set(0, 0.06, z); g.add(seat); });
  const oars = [-1, 1].map((side) => {
    const pivot = new THREE.Group(); pivot.position.set(side * 0.12, 0.07, 0);
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.3, 5), oarMat);
    oar.rotation.z = side * 1.2; oar.position.set(side * 0.1, -0.04, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.03), oarMat);
    blade.position.set(side * 0.21, -0.1, 0);
    pivot.add(oar, blade); g.add(pivot); return pivot;
  });
  scene.add(g);
  return { group: g, oars };
}

function addBoat(dir, face, dock) {
  const b = { dir: dir.clone(), face: face.clone(), dock, speed: 0, mesh: makeBoatMesh(), wakeT: 0, target: null, targetFace: null };
  boats.push(b);
  placeBoat(b);
  return b;
}
function placeBoat(b) {
  const n = b.dir, fwd = b.face.clone().addScaledVector(n, -b.face.dot(n)).normalize();
  const side = new THREE.Vector3().crossVectors(n, fwd).normalize();
  const bob = Math.sin(clock * 1.6 + boats.indexOf(b)) * 0.006;
  b.mesh.group.position.copy(n).multiplyScalar(R - 0.02 + bob);
  b.mesh.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, n, fwd));
  b.mesh.group.scale.setScalar(PEOPLE / 0.38);
}

// Build the docks (a little wooden pier and a lantern) and one boat each.
DOCK_PLACES.forEach(([name], i) => {
  const shore = DOCK_SHORES[i];
  if (!shore) return;
  const { n, seaDir } = shore;
  const moor = n.clone().applyAxisAngle(new THREE.Vector3().crossVectors(n, seaDir).normalize(), 0.32 / R).normalize();
  const dock = { name, shore: n, moor, seaDir };
  docks.push(dock);
  const g = new THREE.Group();
  const pier = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.34), paint({ color: "#a87b55" }));
  pier.position.set(0, 0.0, 0.17); pier.castShadow = true; g.add(pier);
  [0.06, 0.2, 0.32].forEach((z) => [-0.05, 0.05].forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 5), paint({ color: "#7d5a3e" })); post.position.set(x, -0.04, z); g.add(post);
  }));
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.2, 5), paint({ color: "#5b4636" })); pole.position.set(0.06, 0.1, 0.02); g.add(pole);
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), addNightLight(new THREE.MeshBasicMaterial({ color: "#ffffff" }), "0.80, 0.72, 0.55", "1.0, 0.84, 0.48"));
  lamp.position.set(0.06, 0.21, 0.02); g.add(lamp);
  const side = new THREE.Vector3().crossVectors(n, seaDir).normalize();
  g.position.copy(n).multiplyScalar(Math.max(surfaceRadius(n), R) + 0.005);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, n, seaDir)); // the pier points out to sea
  scene.add(g);
  dock.boat = addBoat(moor, side, docks.length - 1);
});

// ---------------------------------------------------------------------
// Solid houses and trees (Dec 8, class play test: "you can walk through houses
// and trees"). Houses are boxes turned like the house; trees are circles
// around the trunk. They are kept in a grid, so a step only checks what is near.
// Trees right by a door, a dock or the start are left out, so they never block those.
// ---------------------------------------------------------------------
const TRAVELER_R = 0.05;                  // how wide a traveler is (world units)
const OB_CELL = 0.03;                     // grid cell on the unit sphere (about 0.3 world units)
const obstacleGrid = new Map();
const obCell = (n) => [Math.floor(n.x / OB_CELL), Math.floor(n.y / OB_CELL), Math.floor(n.z / OB_CELL)];
function addObstacle(o) {
  const [x, y, z] = obCell(o.n), key = x + "," + y + "," + z;
  if (!obstacleGrid.has(key)) obstacleGrid.set(key, []);
  obstacleGrid.get(key).push(o);
}
// How far a traveler standing at n would be inside a house or tree (0 = free).
const _v = new THREE.Vector3();
function obstacleDepth(n, inAir = false) {
  const [x, y, z] = obCell(n);
  let depth = 0;
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
    const list = obstacleGrid.get((x + dx) + "," + (y + dy) + "," + (z + dz));
    if (!list) continue;
    for (const o of list) {
      if (o.r) { if (!(inAir && o.r < LOW_TREE)) depth = Math.max(depth, o.r + TRAVELER_R - distOnPlanet(n, o.n)); continue; }
      _v.copy(n).sub(o.n).multiplyScalar(R).applyQuaternion(o.qInv); // in the house's own frame (x across, z to the door)
      const px = o.hx + TRAVELER_R - Math.abs(_v.x), pz = o.hz + TRAVELER_R - Math.abs(_v.z);
      if (px > 0 && pz > 0) depth = Math.max(depth, Math.min(px, pz));
    }
  }
  return depth;
}
(() => {
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  houses.forEach((h) => { // the walls are 0.32 x 0.28 (times the house size); the roof hangs over a little
    placeOnSurface(m, h.dir, -0.02, h.scale, h.yaw); m.decompose(p, q, sc);
    addObstacle({ n: h.dir.clone(), qInv: q.clone().invert(), hx: 0.17 * h.scale, hz: 0.15 * h.scale });
  });
  const keepFree = [...doors.map((d) => d.dir), ...docks.map((d) => d.shore), ...travelers.map((t) => t.start)];
  treeSpots.forEach((t) => { if (keepFree.every((k) => distOnPlanet(k, t.n) > 0.35)) addObstacle(t); });
})();

function boatOf(t) { return t.boat == null ? null : boats[t.boat]; }
function nearestBoat(t) {
  let best = -1, bd = Infinity;
  boats.forEach((b, i) => { const d = distOnPlanet(t.dir, b.dir); if (d < bd) { bd = d; best = i; } });
  if (bd < BOARD_REACH) return best;
  // Dec 8 (class play test: boarding often did not work): standing at the land end of a dock also counts
  const dk = docks.find((d) => d.boat && distOnPlanet(t.dir, d.shore) < DOCK_REACH);
  return dk ? boats.indexOf(dk.boat) : -1;
}
const DOCK_REACH = 0.4;
function byBoat(t, bi) { // is this traveler by this boat (or at the land end of its dock)?
  if (distOnPlanet(t.dir, boats[bi].dir) <= BOARD_REACH) return true;
  return docks.some((d) => d.boat === boats[bi] && distOnPlanet(t.dir, d.shore) < DOCK_REACH);
}
function nearShore(b) { // is there land close ahead or around? returns a landing spot or null
  for (let r = 0.15; r <= 0.6; r += 0.15) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const fwd = b.face.clone().addScaledVector(b.dir, -b.face.dot(b.dir)).normalize();
      const side = new THREE.Vector3().crossVectors(b.dir, fwd);
      const t = fwd.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      const m = b.dir.clone().applyAxisAngle(new THREE.Vector3().crossVectors(b.dir, t).normalize(), r / R).normalize();
      if (landAt(m).value >= 0.08) return m;
    }
  }
  return null;
}

// The E key does boat things first. Returns true if it did something.
function boatKey(i) {
  if (room.active) return false;
  const t = travelers[i], other = travelers[1 - i];
  const b = boatOf(t);
  if (b) {
    const land = nearShore(b);
    if (!land) { showPrompt("Row to a shore, then press E to get off.", 3); return true; }
    getOff(boats.indexOf(b), land, false);
    return true;
  }
  const bi = nearestBoat(t);
  if (bi < 0) return false;
  if (!byBoat(other, bi) || other.flight || t.flight) {
    showPrompt("The boat needs both of you.", 3);
    return true;
  }
  getOn(bi, false);
  return true;
}

function getOn(bi, fromNetwork) {
  const b = boats[bi];
  if (!b || travelers.some((t) => t.boat != null)) return;
  travelers.forEach((t) => { t.boat = bi; t.target = null; t.flight = null; t.lift = 0; });
  // The dock this boat came from gets a new boat. Old boats left on shores
  // are kept, but not too many.
  if (b.dock != null) {
    const d = docks[b.dock];
    b.dock = null;
    d.boat = addBoat(d.moor, new THREE.Vector3().crossVectors(d.shore, d.seaDir).normalize(), docks.indexOf(d));
  }
  boatHints.toldAlone = false;
  playFlight();
  showPrompt("Row together: both of you walk the same way.", 4);
  if (!fromNetwork && calm.onBoard) calm.onBoard(bi);
}

function getOff(bi, land, fromNetwork, spots) {
  const b = boats[bi];
  if (!b) return;
  const side = new THREE.Vector3().crossVectors(land, b.face).normalize();
  travelers.forEach((t, i) => {
    t.boat = null;
    t.dir.copy(spots ? spots[i] : land.clone().applyAxisAngle(b.face.clone().normalize(), (i ? 0.12 : -0.12) / R).normalize());
    if (landAt(t.dir).value < 0.06) t.dir.copy(land);
    t.target = null;
  });
  b.speed = 0;
  if (!fromNetwork && calm.onUnboard) calm.onUnboard(bi, travelers.map((t) => t.dir.toArray()));
}

// Each person's rowing direction (a direction on the ground, or nothing).
function rowInput(t) {
  let x = 0, y = 0;
  if (keyDown(t, "left")) x -= 1;
  if (keyDown(t, "right")) x += 1;
  if (keyDown(t, "up")) y += 1;
  if (keyDown(t, "down")) y -= 1;
  if (t.input && performance.now() - t.input.time < 300) { x += t.input.x; y += t.input.y; }
  const len = Math.hypot(x, y);
  if (len < 0.1) return new THREE.Vector3();
  const n = t.dir;
  const right = camRight.clone().addScaledVector(n, -camRight.dot(n)).normalize();
  const fwd = camUp.clone().addScaledVector(n, -camUp.dot(n)).normalize();
  return right.multiplyScalar(x / Math.max(len, 1)).addScaledVector(fwd, y / Math.max(len, 1));
}

const boatHints = { toldAlone: false, toldShore: false };
const wakes = [];
function updateBoats(dt) {
  boats.forEach((b) => {
    const riding = travelers[0].boat === boats.indexOf(b);
    if (riding && net.mode !== "guest") {
      // Two rowing directions: the boat goes where they point together.
      const rows = travelers.map((t) => (isRemote(t) ? (t.row && performance.now() - t.rowTime < 400 ? t.row : new THREE.Vector3()) : t.row || new THREE.Vector3()));
      const active = rows.filter((r) => r.length() > 0.1);
      let goal = 0;
      const sum = rows[0].clone().add(rows[1]);
      if (active.length === 2 && rows[0].clone().normalize().dot(rows[1].clone().normalize()) > 0.2) goal = BOAT_FAST;
      else if (active.length >= 1 && sum.length() > 0.1) goal = BOAT_SLOW;
      if (active.length === 1 && !boatHints.toldAlone) { boatHints.toldAlone = true; showPrompt("Row together to go faster.", 3); }
      b.speed += (goal - b.speed) * Math.min(dt * 2, 1);
      if (sum.length() > 0.1) {
        const want = sum.addScaledVector(b.dir, -sum.dot(b.dir)).normalize();
        b.face.lerp(want, Math.min(dt * 3, 1)).addScaledVector(b.dir, -b.face.dot(b.dir)).normalize();
      }
      if (b.speed > 0.01) {
        const axis = new THREE.Vector3().crossVectors(b.dir, b.face).normalize();
        const next = b.dir.clone().applyAxisAngle(axis, (b.speed * dt) / R).normalize();
        if (landAt(next).coast < -0.08) b.dir.copy(next); else b.speed = 0; // the shore stops the boat
      }
      b.wakeT += dt;
      if (b.speed > 0.4 && b.wakeT > 0.3) { b.wakeT = 0; addWake(b); }
    } else if (riding && b.target) { // guest: follow the host's boat
      b.dir.lerp(b.target, 1 - Math.exp(-dt * 10)).normalize();
      if (b.targetFace) b.face.lerp(b.targetFace, 1 - Math.exp(-dt * 10)).normalize();
      b.speed = b.targetSpeed || 0;
    }
    placeBoat(b);
    // oars swing while rowing
    const row = riding ? Math.sin(clock * 6) * Math.min(b.speed / BOAT_FAST, 1) : 0;
    b.mesh.oars.forEach((o, k) => { o.rotation.y = row * 0.6 * (k ? -1 : 1); });
  });
  // Seats: travelers in a boat sit in it.
  travelers.forEach((t, i) => {
    const b = boatOf(t);
    if (!b) return;
    const seat = new THREE.Vector3(0, 0, SEATS[i] * PEOPLE / 0.38).applyQuaternion(b.mesh.group.quaternion);
    t.dir.copy(b.mesh.group.position.clone().add(seat)).normalize();
    t.face.copy(b.face);
  });
  // Near a shore: say how to get off (once per visit to a shore).
  const riding = travelers.find((t) => t.boat != null);
  if (riding) {
    const near = nearShore(boatOf(riding));
    if (near && !boatHints.toldShore) { boatHints.toldShore = true; showPrompt(net.mode === "local" ? "Land! Press E or Enter to get off." : "Land! Press E to get off.", 4); }
    if (!near) boatHints.toldShore = false;
  }
  // Wakes fade out.
  for (let k = wakes.length - 1; k >= 0; k--) {
    const w = wakes[k], age = clock - w.born;
    if (age > 1.8) { scene.remove(w.mesh); wakes.splice(k, 1); continue; }
    w.mesh.scale.setScalar(1 + age * 2.2);
    w.mesh.material.opacity = 0.55 * (1 - age / 1.8);
  }
}
const wakeGeo = new THREE.RingGeometry(0.05, 0.07, 24);
function addWake(b) {
  const m = new THREE.Mesh(wakeGeo, new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  const back = b.dir.clone().applyAxisAngle(new THREE.Vector3().crossVectors(b.dir, b.face).normalize(), -0.2 / R).normalize();
  m.position.copy(back).multiplyScalar(R + 0.012);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), back);
  scene.add(m);
  wakes.push({ mesh: m, born: clock });
}

// Outside: tell people at a dock what to do (once per dock visit).
let toldBoat = -1;
function updateBoatHint() {
  if (room.active || travelers.some((t) => t.boat != null)) { toldBoat = -1; return; }
  const mine = net.mode === "local" ? travelers : [travelers[net.me]];
  const bi = mine.map(nearestBoat).find((x) => x >= 0);
  if (bi != null && bi >= 0 && bi !== toldBoat) {
    showPrompt("A boat to cross the sea.", 3);
  }
  toldBoat = bi != null ? bi : -1;
}

function resetBoats() {
  travelers.forEach((t) => { t.boat = null; });
  boats.forEach((b) => scene.remove(b.mesh.group));
  boats.length = 0;
  docks.forEach((d, i) => { d.boat = addBoat(d.moor, new THREE.Vector3().crossVectors(d.shore, d.seaDir).normalize(), i); });
}

// ---------------------------------------------------------------------
// 7h. Sit by the water together (Dec 6, a quiet "point of interest" moment).
// When both stand still by the sea or a lake, close to each other, for 2
// seconds, they sit down and look at the water; the camera moves slowly
// behind them. When one of them walks, both stand up.
// Online: no new message. Both computers know where both travelers are and
// whether they walk, so each one decides the same thing by itself.
// ---------------------------------------------------------------------

const SIT_STILL = 2;      // seconds standing still together before sitting
const SHORE = 1.2;        // "by the water" = land less than this many degrees from the coast
const sit = { on: false, still: 0, k: 0, seaDir: new THREE.Vector3(), told: false };
const byWater = (dir) => { const i = landAt(dir); return i.land && i.coast < SHORE; };

function waterDirection(at, reach = [0.2, 0.4, 0.7]) { // which way is the water from here? (average of the nearby water spots)
  const east = new THREE.Vector3().crossVectors(Y_AXIS, at).normalize();
  if (east.lengthSq() < 0.1) east.set(1, 0, 0);
  const north = new THREE.Vector3().crossVectors(at, east);
  const sum = new THREE.Vector3();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const way = east.clone().multiplyScalar(Math.cos(a)).addScaledVector(north, Math.sin(a));
    for (const r of reach) {
      const p = at.clone().addScaledVector(way, r / R).normalize();
      if (!landAt(p).land) { sum.add(way); break; }
    }
  }
  return sum.lengthSq() > 1e-6 ? sum.normalize() : north;
}

function updateSit(dt) {
  const [a, b] = travelers;
  const together = !room.active && a.boat == null && b.boat == null && !a.flight && !b.flight
    && distOnPlanet(a.dir, b.dir) < TOGETHER && byWater(a.dir) && byWater(b.dir);
  if (together && !sit.told && !sit.on) { sit.told = true; showPrompt("By the water. Stand still together to sit.", 5); }
  if (!together || a.moving || b.moving || a.trying || b.trying) {
    if (sit.on) { sit.on = false; }
    sit.still = 0;
    return;
  }
  sit.still += dt;
  if (!sit.on && sit.still > SIT_STILL) {
    const mid = a.dir.clone().add(b.dir).normalize();
    sit.seaDir.copy(waterDirection(mid));
    sit.on = true;
    showPrompt("You sit by the water together. Walk to stand up.", 5);
  }
}

// ---------------------------------------------------------------------
// 7i. Say hello to an animal (Dec 6): click or tap a sheep, deer or duck
// near you. It stops, turns to you, and a little heart floats up. Online,
// the friend sees the heart too ("pet" message with the animal's number).
// ---------------------------------------------------------------------

const PET_REACH = 1.0; // how near your traveler must be (world units)
const PET_MESHES = animals.meshes.filter((m) => m !== animals.meshes[7]); // every animal part except the koi fish
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const hearts = [];
let downAt = null, hoverTime = 0;
const heartTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#f2788f";
  g.beginPath(); g.moveTo(32, 54);
  g.bezierCurveTo(6, 36, 8, 12, 24, 12); g.bezierCurveTo(30, 12, 32, 18, 32, 20);
  g.bezierCurveTo(32, 18, 34, 12, 40, 12); g.bezierCurveTo(56, 12, 58, 36, 32, 54);
  g.fill();
  return new THREE.CanvasTexture(c);
})();

function animalUnder(e) { // which animal is under the mouse / finger? (or null)
  if (room.active || cam.blend < 0.5) return null;
  const r = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(PET_MESHES, false)[0];
  if (!hit || hit.instanceId == null) return null;
  return animals.list.find((a) => a.parts.includes(hit.object) && a.i === hit.instanceId) || null;
}
function petter(a) { // who says hello: online, me; on one screen, the traveler nearest to the animal
  if (net.mode !== "local") return net.me;
  return distOnPlanet(travelers[0].dir, a.dir) <= distOnPlanet(travelers[1].dir, a.dir) ? 0 : 1;
}
// Click a "?" sign: a small card says what it is and what to do (Dec 7).
const SIGN_INFO = {
  "Go in together": ["A house you can visit", "Stand at the door together, then press E (traveler 2: Enter). Inside, look for a hat on the coat hook."],
  "Get on together": ["A boat", "Stand by the boat together, then press E. Row together to cross the sea."],
  "Stand on both stones": ["Two glowing stones", "Stand on one stone each, at the same time. Something will grow."],
};
const signCard = document.getElementById("signCard");
function signUnder(e) { // which visible sign is under the mouse / finger? (or null)
  if (room.active || cam.blend < 0.5) return null;
  const r = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  raycaster.camera = camera; // sprites need the camera to be hit
  const shown = [...signs.values()].filter((s) => s.sprite.visible).map((s) => s.sprite);
  const hit = raycaster.intersectObjects(shown, false)[0];
  return hit ? [...signs.values()].find((s) => s.sprite === hit.object) : null;
}
function openSignCard(sign, e) {
  const info = SIGN_INFO[sign.text];
  if (!signCard || !info) return;
  signCard.querySelector("h3").textContent = info[0];
  signCard.querySelector("p").textContent = info[1];
  signCard.hidden = false;
  const w = 280, x = Math.min(Math.max(e.clientX - w / 2, 12), innerWidth - w - 12), y = Math.max(e.clientY - 150, 12);
  signCard.style.left = x + "px"; signCard.style.top = y + "px";
  clearTimeout(openSignCard.t);
  openSignCard.t = setTimeout(() => { signCard.hidden = true; }, 6000);
}
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && signCard) signCard.hidden = true; });

function clickWorld(e) {
  const sign = signUnder(e);
  if (sign) { openSignCard(sign, e); return; }
  if (signCard) signCard.hidden = true; // a click somewhere else closes the card
  const a = animalUnder(e);
  if (!a) return;
  const who = petter(a);
  if (distOnPlanet(travelers[who].dir, a.dir) > PET_REACH) { showPrompt("Walk closer to say hello.", 2); return; }
  petAnimal(animals.list.indexOf(a), who, false);
}
function hoverWorld(e) { // a hand cursor over an animal you can reach
  const now = performance.now();
  if (now - hoverTime < 100) return; // not every mouse move (it costs a little)
  hoverTime = now;
  if (signUnder(e)) { canvas.style.cursor = "pointer"; return; } // a sign you can click
  const a = animalUnder(e);
  canvas.style.cursor = a && distOnPlanet(travelers[petter(a)].dir, a.dir) <= PET_REACH ? "pointer" : "";
}

// The album (Dec 7): the first time you say hello to a kind of animal, it gets a
// page with a small photo of that moment, where you met, and the date. There is
// no total and no "complete": it is a memory, not a task. Dec 13: the album is
// kept in this browser (localStorage), so it is still there after a reload.
const ANIMAL_NAMES = { sheep: "Sheep", deer: "Deer", duck: "Duck", panda: "Panda", koala: "Koala", kangaroo: "Kangaroo", giraffe: "Giraffe",
  elephant: "Elephant", moose: "Moose", llama: "Llama", capybara: "Capybara", penguin: "Penguin" };
const album = []; // { kind, name, place, date, photo, taken? }
const ALBUM_KEY = "calm-earth-album-v1";
let albumWarned = false;
function saveAlbum() { // only in this browser; nothing goes online
  try { localStorage.setItem(ALBUM_KEY, JSON.stringify(album)); }
  catch (e) { // full, or the browser does not allow it (a private window): the game goes on
    if (!albumWarned) { albumWarned = true; showPrompt("This browser cannot keep more album pages after a reload.", 4); }
  }
}
function removeAlbumPage(kind) { // Dec 13 (my request): the × on a page removes it
  const k = album.findIndex((p) => p.kind === kind);
  if (k < 0) return false;
  album.splice(k, 1);
  saveAlbum();
  return true;
}
(function loadAlbum() {
  let pages = [];
  try { pages = JSON.parse(localStorage.getItem(ALBUM_KEY) || "[]"); } catch (e) { pages = []; }
  if (!Array.isArray(pages)) return;
  const text = (s) => typeof s === "string" && s.length < 80;
  for (const p of pages.slice(0, 300)) { // check each page, in case the saved data is broken
    if (!p || !text(p.kind) || !text(p.name) || !text(p.place) || !text(p.date) || album.some((q) => q.kind === p.kind)) continue;
    const photo = typeof p.photo === "string" && p.photo.startsWith("data:image/jpeg") ? p.photo : null;
    album.push({ kind: p.kind, name: p.name, place: p.place, date: p.date, photo, taken: p.taken === true });
  }
})();
let pendingPhoto = null; // the animal to photograph right after the next picture is drawn
function addToAlbum(kind, dir, name = ANIMAL_NAMES[kind] || kind, quiet = false) { // quiet: no prompt (the catch card says it)
  if (album.some((p) => p.kind === kind)) return false;
  const place = landAt(dir).name;
  const date = new Date(Date.now() + timeState.offset).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  album.push({ kind, name, place, date, photo: null });
  pendingPhoto = { kind, dir: dir.clone() };
  if (!quiet) showPrompt(`A new page in your album: ${name}. (B to open)`, 4);
  glowAlbum();
  saveAlbum();
  return true;
}
document.getElementById("photoBtn")?.addEventListener("click", (e) => { snapPhoto(); e.currentTarget.blur(); });
function glowAlbum() { // Dec 13: the Album button glows when a page is added
  const btn = document.getElementById("albumBtn");
  if (btn) { btn.classList.remove("glow"); void btn.offsetWidth; btn.classList.add("glow"); setTimeout(() => btn.classList.remove("glow"), 3200); }
}
// Dec 13 (classmates: "photo check-in"): K or the Photo button saves what you
// see now as an album page, named by the place and the local time.
const skyNow = ["#cfe3ea", "#a9c9d6"]; // the sky color now (set with the sun, below)
function snapPhoto() {
  if (pendingPhoto) return;
  const me = travelers[net.mode === "local" ? 0 : net.me];
  const place = room.active ? "Inside a house" : landAt(me.dir).name;
  const d = new Date(gameNow()), { lon } = toLatLon(me.dir);
  const localH = ((d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15) % 24 + 24) % 24;
  const time = `${String(Math.floor(localH)).padStart(2, "0")}:${String(Math.floor((localH % 1) * 60)).padStart(2, "0")}`;
  const kind = "photo-" + Date.now(); // unique, also next to photos saved before
  album.push({ kind, name: `${place}, ${time}`, place, date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), photo: null, taken: true });
  pendingPhoto = { kind, whole: true };
  const flash = document.getElementById("photoFlash");
  if (flash) { flash.classList.remove("go"); void flash.offsetWidth; flash.classList.add("go"); }
  tone(1800, 0, 0.04, 0.05, "square"); tone(1200, 0.06, 0.05, 0.04, "square"); // a small shutter click
  showPrompt("Photo saved to your album. (B to open)", 2.5);
  glowAlbum();
}
function takePhoto() { // crop a small picture around the animal from what was just drawn
  const page = album.find((p) => p.kind === pendingPhoto.kind);
  const src = renderer.domElement, w = src.width, h = src.height;
  if (pendingPhoto.whole) { // a photo you took: the middle of the screen, 4:3
    pendingPhoto = null;
    if (!page) return;
    const ch = Math.min(h, w * 0.75), cw = ch / 0.75;
    const c = document.createElement("canvas"); c.width = 320; c.height = 240;
    const g = c.getContext("2d");
    const sky = g.createRadialGradient(160, 96, 0, 160, 96, 260); // the sky is the page behind the canvas, so paint it in first
    sky.addColorStop(0, skyNow[0]); sky.addColorStop(0.7, skyNow[1]);
    g.fillStyle = sky; g.fillRect(0, 0, 320, 240);
    g.drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, 320, 240);
    try { page.photo = c.toDataURL("image/jpeg", 0.8); } catch (e) { page.photo = null; }
    saveAlbum();
    return;
  }
  const at = pendingPhoto.dir.clone().multiplyScalar(surfaceRadius(pendingPhoto.dir) + 0.08).project(camera);
  pendingPhoto = null;
  if (!page || room.active) return;
  const cw = Math.round(Math.min(w, h) * 0.45), ch = Math.round(cw * 0.75);
  const x = THREE.MathUtils.clamp((at.x + 1) / 2 * w - cw / 2, 0, w - cw), y = THREE.MathUtils.clamp((1 - at.y) / 2 * h - ch / 2, 0, h - ch);
  const c = document.createElement("canvas"); c.width = 240; c.height = 180;
  c.getContext("2d").drawImage(src, x, y, cw, ch, 0, 0, 240, 180);
  try { page.photo = c.toDataURL("image/jpeg", 0.8); } catch (e) { page.photo = null; }
  saveAlbum();
}

function petAnimal(index, who, fromNetwork) {
  const a = animals.list[index], t = travelers[who];
  if (!a || !t) return;
  addToAlbum(a.kind, a.dir);
  const toward = (from, to) => to.clone().sub(from).addScaledVector(from, -to.clone().sub(from).dot(from)).normalize();
  a.pause = 3;                      // stop for a moment...
  a.fwd = toward(a.dir, t.dir);     // ...and look at you
  if (t.boat == null && !isRemote(t)) t.face.copy(toward(t.dir, a.dir)); // you turn to it
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTexture, transparent: true, depthTest: false }));
  heart.scale.set(0.12, 0.12, 1); heart.renderOrder = 12;
  heart.position.copy(a.dir).multiplyScalar(surfaceRadius(a.dir) + 0.2 * a.size);
  scene.add(heart);
  hearts.push({ sprite: heart, up: a.dir.clone(), born: clock });
  if (!fromNetwork && calm.onPet) calm.onPet(index);
}

function updateHearts(dt) {
  for (let k = hearts.length - 1; k >= 0; k--) {
    const h = hearts[k], age = clock - h.born;
    h.sprite.position.addScaledVector(h.up, dt * 0.15); // float up
    h.sprite.material.opacity = Math.max(0, 1 - age / 1.6);
    if (age > 1.6) { scene.remove(h.sprite); h.sprite.material.dispose(); hearts.splice(k, 1); }
  }
}

// ---------------------------------------------------------------------
// 7j. Each continent feels different (Dec 6, like the maps in a racing game):
// a big landmark, a light color mood, and things floating in the air.
// ---------------------------------------------------------------------

function buildLandmark(l) {
  const g = new THREE.Group();
  const put = (geo, color, x, y, z, flat = true) => { const m = new THREE.Mesh(geo, paint({ color, flatShading: flat })); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // Dec 13 (my feedback: the landmarks looked rough): each one remade with more shape,
  // still low-poly like the rest of the world.
  const rnd = seededRandom(Math.round(l.lat * 1000 + l.lon * 7)); // its own random numbers, so the world after it does not change
  const blob = (r, detail, color, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = put(new THREE.IcosahedronGeometry(r, detail), color, x, y, z); m.scale.set(sx, sy, sz); return m; };
  if (l.kind === "windmill") {
    put(new THREE.SphereGeometry(1, 16, 10), "#9bc47a", 0, -0.62, 0).scale.set(1, 0.7, 1);         // the hill
    put(new THREE.CylinderGeometry(0.17, 0.25, 0.9, 10), "#f4ecdd", 0, 0.45, 0);                    // the tower
    put(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 14), "#9a6a4a", 0, 0.66, 0);                   // a little balcony ring
    put(new THREE.ConeGeometry(0.25, 0.32, 10), "#9a6a4a", 0, 1.06, 0);                             // the cap
    put(new THREE.BoxGeometry(0.1, 0.18, 0.04), "#7a5a3e", 0, 0.09, 0.235);                         // a door
    put(new THREE.BoxGeometry(0.07, 0.08, 0.03), "#bfe3f2", 0, 0.42, 0.2);                          // a window
    put(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 8), "#7a5a3e", 0, 0.85, 0.2).rotation.x = Math.PI / 2; // the axle
    const sails = new THREE.Group(); sails.position.set(0, 0.85, 0.27);
    const wood = paint({ color: "#8a6a4a" }), cloth = paint({ color: "#f3ead8" });
    for (let k = 0; k < 4; k++) { // classic sails: a long spar with a lattice frame on one side
      const arm = new THREE.Group(); arm.rotation.z = k * Math.PI / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.66, 0.02), wood); spar.position.y = 0.33; arm.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.5, 0.008), cloth); sail.position.set(0.075, 0.4, -0.005); arm.add(sail);
      for (let r = 0; r < 5; r++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.016), wood); bar.position.set(0.075, 0.18 + r * 0.11, 0.004); arm.add(bar); }
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.5, 0.016), wood); edge.position.set(0.145, 0.4, 0.004); arm.add(edge);
      sails.add(arm);
    }
    g.add(sails); l.spin = sails;
  } else if (l.kind === "blossom") {
    // a grove of small blossom trees, like the lucky tree, with fallen petals around
    [[0, 0, 1.2], [0.62, 0.32, 0.9], [-0.58, 0.26, 1.0], [0.22, -0.62, 0.85], [-0.42, -0.52, 0.95]].forEach(([x, z, s]) => {
      put(new THREE.CylinderGeometry(0.035 * s, 0.065 * s, 0.55 * s, 7), "#7a5a4a", x, 0.27 * s, z).rotation.z = (rnd() - 0.5) * 0.25;
      [["#f6c2cf", 0, 0.66, 0, 0.26], ["#f2a7b8", 0.2, 0.58, 0.08, 0.19], ["#fbe0e6", -0.18, 0.6, -0.06, 0.2], ["#f4b3a0", 0.04, 0.78, -0.12, 0.17], ["#ef98ab", -0.06, 0.56, 0.18, 0.16]]
        .forEach(([c, dx, dy, dz, r]) => blob(r * s, 1, c, x + dx * s, dy * s, z + dz * s, 1, 0.82, 1));
    });
    for (let k = 0; k < 40; k++) { // petals on the grass
      const a = rnd() * Math.PI * 2, d = 0.2 + rnd() * 1.1;
      put(new THREE.CircleGeometry(0.035, 5), ["#f6c2cf", "#fbe0e6", "#f2a7b8"][k % 3], Math.cos(a) * d, 0.012, Math.sin(a) * d).rotation.x = -Math.PI / 2;
    }
  } else if (l.kind === "baobab") {
    // the bottle-shaped trunk of a real baobab: wide in the middle, narrow at the top
    const prof = [[0.0, 0], [0.42, 0], [0.5, 0.15], [0.52, 0.4], [0.46, 0.7], [0.32, 0.95], [0.2, 1.12], [0.16, 1.2]].map(([r, y]) => new THREE.Vector2(r, y));
    const trunk = put(new THREE.LatheGeometry(prof, 11), "#b39272", 0, 0, 0);
    trunk.scale.set(1, 1, 0.92);
    for (let k = 0; k < 7; k++) { // short, thick branches at the top, each with a small crown of leaves
      const a = (k / 7) * Math.PI * 2 + rnd() * 0.4, tilt = 0.7 + rnd() * 0.35, len = 0.32 + rnd() * 0.18;
      const br = put(new THREE.CylinderGeometry(0.035, 0.075, len, 6), "#a98262", 0, 0, 0);
      br.geometry.translate(0, len / 2, 0); br.position.set(Math.cos(a) * 0.1, 1.15, Math.sin(a) * 0.1);
      br.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      const tip = new THREE.Vector3(0, len, 0).applyEuler(br.rotation).add(br.position);
      blob(0.13 + rnd() * 0.05, 1, k % 2 ? "#8aa65a" : "#7f9a55", tip.x, tip.y + 0.04, tip.z, 1.2, 0.5, 1.2);
    }
  } else if (l.kind === "redwood") {
    put(new THREE.CylinderGeometry(0.12, 0.24, 2.6, 9), "#8a4f3a", 0, 1.3, 0);
    [[0.75, 1.3, 0.7], [0.62, 1.8, 0.6], [0.48, 2.25, 0.5], [0.32, 2.65, 0.45]].forEach(([r, y, h]) => put(new THREE.ConeGeometry(r, h, 9), "#2f5d43", 0, y, 0));
  } else if (l.kind === "waterfall") {
    // a U-shaped cliff of stacked rocks, moss and bushes on top, water falling in a curtain
    // that bends out at the top, white foam where it lands, and a round pool with stones
    const rock = ["#9aa58a", "#8d987e", "#a7b096"];
    for (let k = 0; k < 14; k++) {
      const a = Math.PI * (0.05 + 0.9 * (k % 7) / 6), row = k < 7 ? 0 : 1;
      const mid = Math.abs(Math.cos(a)) < 0.3;                       // leave a notch in the middle for the water
      const r = 0.82 + rnd() * 0.12 + (mid ? 0.32 : 0), y = row ? 0.75 : 0.32;
      blob(0.34 + rnd() * 0.1, 0, rock[k % 3], Math.cos(a) * r, y, -Math.sin(a) * r * 0.75, 1.1, row ? 0.75 : 1.0, 1);
    }
    for (let k = 0; k < 9; k++) { // moss and small bushes along the top
      const a = Math.PI * (0.05 + 0.9 * k / 8);
      blob(0.16 + rnd() * 0.08, 1, k % 2 ? "#6f9a55" : "#5e8a4a", Math.cos(a) * 0.82, 1.08 + rnd() * 0.06, -Math.sin(a) * 0.62, 1.2, 0.6, 1.2);
    }
    const canvas = document.createElement("canvas"); canvas.width = 32; canvas.height = 128;
    const c = canvas.getContext("2d");
    for (let y = 0; y < 128; y += 8) { c.fillStyle = y % 16 ? "rgba(235,248,252,0.95)" : "rgba(160,215,236,0.9)"; c.fillRect(0, y, 32, 8); }
    const tex = new THREE.CanvasTexture(canvas); tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 3);
    const curtain = new THREE.PlaneGeometry(0.5, 1.0, 1, 8), cp = curtain.attributes.position;
    for (let i = 0; i < cp.count; i++) { const v = cp.getY(i) + 0.5; cp.setZ(i, Math.pow(v, 3) * 0.18); } // bends out at the top
    curtain.computeVertexNormals();
    const fall = new THREE.Mesh(curtain, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    fall.position.set(0, 0.6, -0.58); g.add(fall); l.flow = tex;
    const poolGeo = new THREE.CircleGeometry(0.6, 14), pp = poolGeo.attributes.position;
    for (let i = 1; i < pp.count; i++) { const k = 0.85 + rnd() * 0.25; pp.setX(i, pp.getX(i) * k); pp.setY(i, pp.getY(i) * k); }
    const pool = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ color: "#9fd8ea" }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.03, -0.05); g.add(pool);
    l.foam = [];
    for (let k = 0; k < 6; k++) l.foam.push(blob(0.06 + rnd() * 0.04, 1, "#ffffff", (rnd() - 0.5) * 0.4, 0.06, -0.42 + rnd() * 0.15));
    for (let k = 0; k < 7; k++) { const a = Math.PI * 0.15 + k * 0.45; blob(0.07 + rnd() * 0.05, 0, rock[k % 3], Math.cos(a) * 0.66, 0.04, Math.sin(a) * 0.5); }
  } else if (l.kind === "redrock") {
    // a long rock with a flat top and grooves down its sides (like Uluru), on red sand
    const geo = new THREE.SphereGeometry(1, 28, 12), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      y = Math.min(y, 0.55) * (1 + 0.05 * Math.sin(x * 9));          // flat top
      const groove = 1 - 0.06 * Math.max(0, Math.sin(Math.atan2(z, x) * 11)) * Math.max(0, y); // grooves down the sides
      p.setXYZ(i, x * groove, y, z * groove);
    }
    geo.computeVertexNormals();
    put(geo, "#c4643c", 0, 0.02, 0).scale.set(1.2, 0.95, 0.62);
    put(new THREE.CircleGeometry(1.5, 22), "#e2b48a", 0, 0.012, 0).rotation.x = -Math.PI / 2;      // red sand around it
    for (let k = 0; k < 12; k++) { // tufts of desert grass
      const a = rnd() * Math.PI * 2, d = 1.15 + rnd() * 0.35;
      put(new THREE.ConeGeometry(0.06, 0.12, 5), k % 2 ? "#b5a25a" : "#9a9a52", Math.cos(a) * d, 0.06, Math.sin(a) * d);
    }
  }
  const m = new THREE.Matrix4(); placeOnSurface(m, l.dir, -0.02, 1, 0.5);
  g.applyMatrix4(m);
  scene.add(g);
  l.group = g;
}
LANDMARKS.forEach(buildLandmark);

// Color mood: a soft colored layer over the world (CSS, so it costs nothing), close view only.
const MOODS = { "Europe": "#ffd6e0", "Asia": "#f3c4e8", "Africa": "#ffb347", "North America": "#f08a4b", "South America": "#7fd18b", "Oceania": "#7fc8f0" };
const moodEl = document.getElementById("mood");

// Things in the air, around the camera: petals, fireflies, dust, leaves, butterflies, sparkles.
const AIR = {
  "Europe": { kind: "petal", colors: ["#f6c2cf", "#ffffff", "#f2a7b8"], size: 0.09, fall: 0.12, glow: false },
  "Asia": { kind: "dot", colors: ["#fff3a0", "#ffe27a"], size: 0.07, fall: -0.02, glow: true, blink: true },
  "Africa": { kind: "dot", colors: ["#f6d08a", "#f1b86a"], size: 0.04, fall: 0.0, glow: true },
  "North America": { kind: "petal", colors: ["#e8735a", "#f3b13c", "#c9502f"], size: 0.12, fall: 0.22, glow: false },
  "South America": { kind: "wing", colors: ["#5ab0e8", "#f3d36b", "#f08a4b"], size: 0.13, fall: -0.01, glow: false },
  "Oceania": { kind: "dot", colors: ["#ffffff", "#bfe8ff"], size: 0.05, fall: 0.0, glow: true, blink: true },
};
const SEASON_AIR = {
  winter: { kind: "dot", colors: ["#ffffff", "#eef6ff"], size: 0.06, fall: 0.25, glow: false },
  spring: { kind: "petal", colors: ["#f6c2cf", "#ffffff", "#f2a7b8"], size: 0.09, fall: 0.12, glow: false },
  autumn: { kind: "petal", colors: ["#e8735a", "#f3b13c", "#c9502f"], size: 0.12, fall: 0.22, glow: false },
};
const AIR_N = 70, AIR_BOX = 3.2;
const air = (() => {
  const shapes = {};
  const draw = (kind) => {
    const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    if (kind === "petal") { g.beginPath(); g.ellipse(16, 16, 13, 7, 0.6, 0, Math.PI * 2); g.fill(); }
    else if (kind === "wing") { g.beginPath(); g.ellipse(9, 14, 8, 11, -0.4, 0, Math.PI * 2); g.ellipse(23, 14, 8, 11, 0.4, 0, Math.PI * 2); g.fill(); }
    else { const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = grd; g.fillRect(0, 0, 32, 32); }
    return new THREE.CanvasTexture(c);
  };
  ["petal", "wing", "dot"].forEach((k) => { shapes[k] = draw(k); });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(AIR_N * 3), 3));
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(AIR_N * 3), 3));
  const mat = new THREE.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, depthWrite: false, map: shapes.dot, opacity: 0 });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  const p = []; // each particle: x, y, z around the camera focus (east, up, north), and a phase
  for (let i = 0; i < AIR_N; i++) p.push({ x: (Math.random() - 0.5) * 2 * AIR_BOX, y: Math.random() * 2, z: (Math.random() - 0.5) * 2 * AIR_BOX, ph: Math.random() * 6.28, c: Math.random() });
  return { points, geo, mat, p, shapes, name: "" };
})();

let toldLandmark = null;
function updateContinent(dt) {
  const name = landAt(cam.focus).name, close = cam.blend > 0.6 && !room.active;
  if (close && MOODS[name]) visit(name); // for the stars on the map (kept, see VISITED_KEY)
  // 1. mood color (CSS fades it)
  const mood = close && MOODS[name] ? MOODS[name] : "transparent";
  if (moodEl && moodEl.dataset.mood !== mood) { moodEl.dataset.mood = mood; moodEl.style.backgroundColor = mood; }
  // 2. things in the air: where there are seasons, winter brings snow, spring petals, autumn leaves
  const lat = toLatLon(cam.focus).lat, sNow = seasonAt(lat);
  const airKey = Math.abs(lat) >= 30 && SEASON_AIR[sNow] ? sNow : name;
  const cfg = SEASON_AIR[airKey] || AIR[airKey];
  air.mat.opacity += ((close && cfg ? 0.9 : 0) - air.mat.opacity) * Math.min(dt * 1.5, 1);
  air.points.visible = air.mat.opacity > 0.02;
  if (cfg && air.name !== airKey) { // a new continent or season: new shape and colors
    air.name = airKey;
    air.mat.map = air.shapes[cfg.kind]; air.mat.size = cfg.size;
    air.mat.blending = cfg.glow ? THREE.AdditiveBlending : THREE.NormalBlending; air.mat.needsUpdate = true;
  }
  if (air.points.visible && (SEASON_AIR[air.name] || AIR[air.name])) {
    const c = SEASON_AIR[air.name] || AIR[air.name], n = cam.focus;
    const east = new THREE.Vector3().crossVectors(Y_AXIS, n).normalize(); if (east.lengthSq() < 0.1) east.set(1, 0, 0);
    const north = new THREE.Vector3().crossVectors(n, east);
    const base = n.clone().multiplyScalar(cam.groundR);
    const pos = air.geo.attributes.position.array, col = air.geo.attributes.color.array, tmp = new THREE.Color();
    air.p.forEach((q, i) => {
      q.ph += dt;
      q.y -= c.fall * dt;
      q.x += Math.sin(q.ph * 0.9) * dt * 0.15 + (c.kind === "wing" ? Math.sin(q.ph * 3) * dt * 0.3 : 0);
      q.z += Math.cos(q.ph * 0.7) * dt * 0.12;
      if (c.kind === "wing" || c.kind === "dot") q.y += Math.sin(q.ph * 2) * dt * 0.08;
      if (q.y < 0) q.y += 2; if (q.y > 2) q.y -= 2;
      if (q.x > AIR_BOX) q.x -= 2 * AIR_BOX; if (q.x < -AIR_BOX) q.x += 2 * AIR_BOX;
      if (q.z > AIR_BOX) q.z -= 2 * AIR_BOX; if (q.z < -AIR_BOX) q.z += 2 * AIR_BOX;
      const w = base.clone().addScaledVector(east, q.x).addScaledVector(north, q.z).addScaledVector(n, q.y + 0.1);
      pos[i * 3] = w.x; pos[i * 3 + 1] = w.y; pos[i * 3 + 2] = w.z;
      tmp.set(c.colors[Math.floor(q.c * c.colors.length)]);
      if (c.blink) tmp.multiplyScalar(0.35 + 0.65 * Math.max(0, Math.sin(q.ph * 2.2 + i)));
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    });
    air.geo.attributes.position.needsUpdate = true; air.geo.attributes.color.needsUpdate = true;
  }
  // 3. landmarks: moving parts, and a few words the first time you come near
  for (const l of LANDMARKS) {
    if (l.spin) l.spin.rotation.z += dt * 0.6;
    if (l.flow) l.flow.offset.y -= dt * 1.2;
    if (l.foam) l.foam.forEach((f, k) => { const s = 0.85 + 0.25 * Math.sin(clock * 5 + k * 1.7); f.scale.setScalar(s); });
  }
  const near = LANDMARKS.find((l) => travelers.some((t) => distOnPlanet(t.dir, l.dir) < l.r + 0.8));
  if (near && near !== toldLandmark && !near.told) { near.told = true; showPrompt(near.text, 5); }
  toldLandmark = near || null;
}

// ---------------------------------------------------------------------
// 7k. The map (Dec 6; a bright picture map since Dec 14): Q or the map button unfolds a
// map of the whole earth: where you both are, the glowing stones, the six
// landmarks (red X), houses you can visit, boat docks, and a stamp on each
// continent you have been to.
// ---------------------------------------------------------------------

// Dec 14 (my note: things you find are kept, so the places you have been should be kept too):
// the continents you have been to are saved on this device, like the album and the Bag.
const VISITED_KEY = "calm-earth-visited-v1";
const visited = new Set(); // continents you have been to (close view)
try { const v = JSON.parse(localStorage.getItem(VISITED_KEY) || "[]"); if (Array.isArray(v)) v.forEach((n) => { if (typeof n === "string" && MOODS[n]) visited.add(n); }); } catch (e) { /* start with none */ }
function visit(name) {
  if (visited.has(name)) return;
  visited.add(name);
  try { localStorage.setItem(VISITED_KEY, JSON.stringify([...visited])); } catch (e) { /* the game goes on */ }
}
const latLonOf = (n) => [Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) * 180 / Math.PI, Math.atan2(-n.z, n.x) * 180 / Math.PI];
const MAP_W = 960, MAP_H = 480;
const CONTINENT_LABELS = [["Europe", 63, 18], ["Asia", 50, 90], ["Africa", 5, 20], ["North America", 45, -100], ["South America", -15, -60], ["Oceania", -25, 135]];
let mapLand = null; // the land, drawn once (it never changes)

// Dec 14 (my note, with two picture-map references): the old brown "treasure" paper felt
// like a retro game and not like ours. Now it is a bright picture map, like a kids' board
// game: blue sea with little waves, a white surf line, sand, green land; pink name tags,
// round pins for the two of you, a star sticker on places you have been. Same facts as before.
const MAP_SEA = [96, 190, 222], MAP_SEA_DEEP = [72, 166, 212], MAP_SHALLOW = [150, 220, 234];
function drawLand() {
  const c = document.createElement("canvas"); c.width = MAP_W; c.height = MAP_H;
  const g = c.getContext("2d"), img = g.createImageData(MAP_W, MAP_H), d = img.data;
  for (let y = 0; y < MAP_H; y++) {
    const lat = 90 - (y + 0.5) * 180 / MAP_H;
    for (let x = 0; x < MAP_W; x++) {
      const lon = (x + 0.5) * 360 / MAP_W - 180, k = coastDistance(lat, lon), i = (y * MAP_W + x) * 4;
      let col;
      if (k > 0.7 && lat < -60) col = [238, 245, 248];  // Antarctica: ice and snow
      else if (k > 3) col = [118, 182, 92];            // inland: a deeper green
      else if (k > 0.7) col = [140, 200, 106];         // land: green
      else if (k > 0) col = [242, 222, 160];           // sand along the coast
      else if (k > -0.4) col = [236, 249, 250];        // the white surf line
      else if (k > -2.2) col = MAP_SHALLOW;            // shallow water by the coast
      else col = k > -6 ? MAP_SEA : MAP_SEA_DEEP;      // open sea
      d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // little waves in the open sea (the same places every time)
  g.strokeStyle = "rgba(255, 255, 255, 0.55)"; g.lineWidth = 2; g.lineCap = "round";
  for (let n = 0; n < 140; n++) {
    const x = (n * 397) % MAP_W, y = 20 + (n * 211) % (MAP_H - 40);
    const lat = 90 - y * 180 / MAP_H, lon = x * 360 / MAP_W - 180;
    if (coastDistance(lat, lon) > -4) continue;
    g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x - 4, y - 4, x, y); g.quadraticCurveTo(x + 4, y + 4, x + 8, y); g.stroke();
  }
  // soft fold lines, like a map that was folded in thirds and in half
  [MAP_W / 3, MAP_W * 2 / 3].forEach((x) => {
    const f = g.createLinearGradient(x - 10, 0, x + 10, 0);
    f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(0.5, "rgba(20,50,60,0.12)"); f.addColorStop(0.52, "rgba(255,255,255,0.18)"); f.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = f; g.fillRect(x - 10, 0, 20, MAP_H);
  });
  const f = g.createLinearGradient(0, MAP_H / 2 - 10, 0, MAP_H / 2 + 10);
  f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(0.5, "rgba(20,50,60,0.1)"); f.addColorStop(0.52, "rgba(255,255,255,0.16)"); f.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = f; g.fillRect(0, MAP_H / 2 - 10, MAP_W, 20);
  return c;
}

if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); }; // older browsers: square corners
function mapTag(g, text, x, y, fill, ink) { // a small rounded name tag with a white edge
  g.font = "800 13px " + UI_FONT;
  const w = g.measureText(text).width + 18;
  g.fillStyle = "rgba(40, 60, 70, 0.18)"; g.beginPath(); g.roundRect(x - w / 2, y - 10, w, 22, 7); g.fill(); // shadow
  g.fillStyle = fill; g.strokeStyle = "#ffffff"; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 22, 7); g.fill(); g.stroke();
  g.fillStyle = ink; g.fillText(text, x, y);
  return w;
}
function mapPin(g, x, y, color, label) { // a round pin standing on the spot
  g.fillStyle = "rgba(30, 50, 60, 0.25)"; g.beginPath(); g.ellipse(x, y + 1, 6, 2.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = color; g.strokeStyle = "#ffffff"; g.lineWidth = 3;
  g.beginPath(); g.arc(x, y - 20, 12, Math.PI * 0.8, Math.PI * 0.2); g.lineTo(x, y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#ffffff"; g.font = "800 13px " + UI_FONT; g.fillText(label, x, y - 19);
}
function mapStar(g, x, y) { // a gold star sticker
  g.save(); g.translate(x, y); g.rotate(-0.2);
  g.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.5 : 10, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fillStyle = "#f6c544"; g.strokeStyle = "#ffffff"; g.lineWidth = 2.5; g.fill(); g.stroke();
  g.restore();
}

function drawMap() {
  const canvas = document.getElementById("mapCanvas");
  if (!canvas) return;
  if (!mapLand) mapLand = drawLand();
  const g = canvas.getContext("2d");
  const P = (n) => { const [lat, lon] = latLonOf(n); return [(lon + 180) / 360 * MAP_W, (90 - lat) / 180 * MAP_H]; };
  const PL = (lat, lon) => [(lon + 180) / 360 * MAP_W, (90 - lat) / 180 * MAP_H];
  g.drawImage(mapLand, 0, 0);
  g.textAlign = "center"; g.textBaseline = "middle";
  // boat docks: a small boat
  docks.forEach((d) => {
    const [x, y] = P(d.shore);
    g.fillStyle = "#c8734a"; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x + 4, y + 4); g.lineTo(x - 4, y + 4); g.closePath(); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 5, y - 1); g.lineTo(x, y - 1); g.closePath(); g.fill();
    g.strokeStyle = "#5b4636"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x, y); g.stroke();
  });
  // houses you can visit: white walls, red roof (a heart if you rested there)
  doors.forEach((d) => {
    const [x, y] = P(d.house.dir);
    g.fillStyle = "#fffaf0"; g.strokeStyle = "#6b4a34"; g.lineWidth = 1;
    g.fillRect(x - 4.5, y - 2, 9, 7); g.strokeRect(x - 4.5, y - 2, 9, 7);
    g.fillStyle = "#e0664f"; g.beginPath(); g.moveTo(x - 7, y - 1); g.lineTo(x, y - 8); g.lineTo(x + 7, y - 1); g.closePath(); g.fill();
    if (d.rested) { g.fillStyle = "#e05a6a"; g.font = "800 11px " + UI_FONT; g.fillText("\u2665", x + 9, y - 7); }
  });
  // the glowing stones
  STONES.forEach((s) => {
    const [x, y] = P(s);
    g.fillStyle = "rgba(120, 230, 210, 0.45)"; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3f9e8c"; g.strokeStyle = "#ffffff"; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke();
  });
  // landmarks: a red X with its name on a small white tag (a check mark once you have seen it)
  LANDMARKS.forEach((l) => {
    const [x, y] = P(l.dir);
    g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.lineCap = "round";
    g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke();
    g.strokeStyle = "#d8453a"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke();
    g.font = "700 11px " + UI_FONT;
    const t = (l.told ? "\u2713 " : "") + l.kind.replace("redrock", "red rock");
    const w = g.measureText(t).width + 10;
    g.fillStyle = "rgba(255, 255, 255, 0.85)"; g.beginPath(); g.roundRect(x - w / 2, y + 9, w, 15, 5); g.fill();
    g.fillStyle = "#5b3a2a"; g.fillText(t, x, y + 17);
  });
  // continent names on pink tags, and a star sticker where you have been
  CONTINENT_LABELS.forEach(([name, lat, lon]) => {
    const [x, y] = PL(lat, lon);
    const w = mapTag(g, name.toUpperCase(), x, y, "#f6c3d5", "#6b2f4a");
    if (visited.has(name)) mapStar(g, x + w / 2 + 4, y - 11);
  });
  // a dashed white trail between the two travelers, and their pins
  const [ax, ay] = P(travelers[0].dir), [bx, by] = P(travelers[1].dir);
  if (Math.abs(ax - bx) < MAP_W / 2) { g.setLineDash([6, 6]); g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.setLineDash([]); }
  travelers.forEach((t, i) => { const [x, y] = P(t.dir); mapPin(g, x, y, t.color, String(i + 1)); });
  // a small compass in the corner
  const cx = MAP_W - 46, cy = MAP_H - 50;
  g.fillStyle = "rgba(255, 255, 255, 0.85)"; g.beginPath(); g.arc(cx, cy, 24, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e0664f"; g.beginPath(); g.moveTo(cx, cy - 18); g.lineTo(cx + 6, cy); g.lineTo(cx - 6, cy); g.closePath(); g.fill();
  g.fillStyle = "#5b6f7a"; g.beginPath(); g.moveTo(cx, cy + 18); g.lineTo(cx + 6, cy); g.lineTo(cx - 6, cy); g.closePath(); g.fill();
  g.font = "800 11px " + UI_FONT; g.fillStyle = "#3f3328"; g.fillText("N", cx, cy - 32 + 4);
}

function toggleMap(show) {
  const panel = document.getElementById("mapPanel");
  if (!panel) return;
  const open = show === undefined ? panel.hidden : show;
  if (open) { drawMap(); panel.hidden = false; requestAnimationFrame(() => panel.classList.add("open")); }
  else { panel.classList.remove("open"); setTimeout(() => { if (!panel.classList.contains("open")) panel.hidden = true; }, 450); }
  const btn = document.getElementById("mapBtn"); if (btn) btn.setAttribute("aria-expanded", String(open));
}

// ---------------------------------------------------------------------
// 7l. Fishing (Dec 7). By the water, press F (traveler 2: /). Wait; when the
// float dips and "!" shows, press again quickly to catch a fish. Which fish
// depends on where you are. If your friend fishes close by too, fish bite
// twice as fast. Every new kind of fish gets an album page.
// Online: "fish" message (cast / got / stop) so the friend sees your rod.
// ---------------------------------------------------------------------

const FISH = [
  { kind: "koi", name: "Koi", where: (i) => i.name === "Asia" },
  { kind: "salmon", name: "Salmon", where: (i) => (i.name === "North America" || i.name === "Europe") && i.lat > 45 },
  { kind: "cod", name: "Cod", where: (i) => Math.abs(i.lat) > 40 },
  { kind: "clownfish", name: "Clownfish", where: (i) => i.name === "Oceania" || (Math.abs(i.lat) < 25 && i.name === "Asia") },
  { kind: "piranha", name: "Piranha", where: (i) => i.name === "South America" },
  { kind: "catfish", name: "Catfish", where: (i) => i.name === "Africa" || i.name === "North America" },
  { kind: "pufferfish", name: "Pufferfish", where: (i) => Math.abs(i.lat) < 30 },
  { kind: "sardine", name: "Sardine", where: () => true },
];
const GOLDEN = { kind: "golden", name: "Golden fish" }; // rare, anywhere
const FISH_WAIT = [2.5, 6];   // seconds before a bite (half if your friend fishes close by)
const FISH_BITE = 1.3;        // seconds to press again when it bites
const lineMat = new THREE.LineBasicMaterial({ color: "#f4efe4" });

// Dec 13: fishing was too hard to start. "By the water" (SHORE) is only about
// half a traveler wide, and the drawn coast is a little off from the real one,
// so people at the water's edge were told to stand by the water. Fishing now
// works up to FISH_SHORE from the coast (Dec 13 evening: wider again, about 5 travelers).
const FISH_SHORE = 4.5;   // degrees from the coast (Dec 13: 2.5 still felt tight; F is only for fishing)
const NEAR_WATER = 8;     // closer than this: "a bit closer"
// Lakes are added on top of the land map, so next to a lake "coast" still
// says how far the sea is. For fishing, also count how far the lake edge is.
function lakeEdge(n) { // degrees from the nearest lake edge (big if no lake is near)
  let best = 99;
  for (const p of LAKE_V) best = Math.min(best, THREE.MathUtils.radToDeg(n.angleTo(p.dir) - p.r));
  return best;
}
// Dec 13 (my play test): by a dock the nearest water was under the planks, so
// the float hid there. Skip the water under a pier (0.34 long, 0.11 wide, plus
// a little room) and around its moored boat.
function underDock(p) {
  for (const d of docks) {
    const v = p.clone().sub(d.shore).multiplyScalar(R), side = new THREE.Vector3().crossVectors(d.shore, d.seaDir).normalize();
    const along = v.dot(d.seaDir), across = v.dot(side);
    if (along > -0.05 && along < 0.45 && Math.abs(across) < 0.12) return true;
    if (distOnPlanet(d.moor, p) < 0.2) return true;
  }
  return false;
}
function fishSpot(t) { // a spot on the water near you (or null)
  // Dec 13: look all around (24 ways) for the nearest water, instead of one
  // average "way to the water". On a thin sand bar with water on both sides the
  // average pointed along the sand, so fishing failed. Among the ways that are
  // about as near as the nearest, take the one you face.
  const n = t.dir, east = new THREE.Vector3().crossVectors(Y_AXIS, n).normalize();
  if (east.lengthSq() < 0.1) east.set(1, 0, 0);
  const north = new THREE.Vector3().crossVectors(n, east);
  const found = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, way = east.clone().multiplyScalar(Math.cos(a)).addScaledVector(north, Math.sin(a));
    for (const r of [0.25, 0.35, 0.5, 0.7, 0.9, 1.1, 1.3, 1.5, 1.75, 2.0]) {
      const p = n.clone().addScaledVector(way, r / R).normalize();
      if (!landAt(p).land && !underDock(p)) { found.push({ r, way, p }); break; }
    }
  }
  if (!found.length) return null;
  const nearest = Math.min(...found.map((f) => f.r));
  const face = t.face && t.face.lengthSq() > 0.5 ? t.face : null;
  let best = null, bestScore = -Infinity;
  for (const f of found) {
    if (f.r > nearest + 0.25) continue;
    const score = face ? f.way.dot(face) : -f.r;
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return best.p;
}
function startFishing(i, spot) {
  const t = travelers[i];
  const rod = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 1.0, 6), paint({ color: "#7a5a3e" }));
  stick.position.y = 0.5; rod.add(stick);
  rod.position.set(0.105, 0.23, 0.115); rod.rotation.x = 0.9; // in the right hand, pointing up and forward
  t.inner.add(rod); drawAfterCircle(rod);
  const float = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshBasicMaterial({ color: "#ff5a3c" })); // bright, easy to see
  scene.add(float);
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), lineMat);
  line.frustumCulled = false; scene.add(line);
  t.face.copy(spot.clone().sub(t.dir).addScaledVector(t.dir, -spot.clone().sub(t.dir).dot(t.dir)).normalize());
  t.fishing = { phase: "wait", until: 0, spot, rod, float, line };
}
function stopFishing(i, fromNetwork = false) {
  const t = travelers[i], f = t.fishing;
  if (!f) return;
  t.inner.remove(f.rod); scene.remove(f.float); scene.remove(f.line);
  [f.rod.children[0], f.float].forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
  f.line.geometry.dispose();
  t.fishing = null;
  if (!fromNetwork && calm.onFish) calm.onFish("stop");
}
// Dec 13 (my play test: "you never see the fish you caught, so it does not feel like a catch"):
// the fish jumps out of the water in an arc to you, flipping, with a splash; at the top of the
// jump, sparkles and "Nice catch!", and its album page (the photo is taken mid-jump); then it
// lands in your hands and the Album button glows. Both screens play it (the friend's "got").
const FISH_COLORS = { koi: "#f08a4b", salmon: "#ef9a86", cod: "#a9b4a6", clownfish: "#f39a3d", piranha: "#c96a5a",
  catfish: "#8a7d6b", pufferfish: "#e8c86a", sardine: "#a8c4d4", golden: "#f3c25c" };
// Dec 13 (my idea, from a fishing game reference): a name card for each catch, with
// its size and one line about where it lives. Sizes are in cm, [smallest, biggest].
const FISH_CARD = {
  koi: { size: [30, 70], line: "drifts slowly in quiet Asian ponds" },
  salmon: { size: [50, 90], line: "swims home to cold northern rivers" },
  cod: { size: [40, 100], line: "likes the cold, deep sea" },
  clownfish: { size: [6, 11], line: "hides in warm reefs near the sun" },
  piranha: { size: [15, 30], line: "small and bold, from South American rivers" },
  catfish: { size: [30, 90], line: "feels the muddy bottom with its whiskers" },
  pufferfish: { size: [10, 40], line: "puffs up round when it gets scared" },
  sardine: { size: [12, 20], line: "swims in big silver crowds, everywhere" },
  golden: { size: [20, 40], line: "rare. Some say it brings good luck" },
};
let cardTimer = 0;
function showCatchCard(t, fish, size, isNew) {
  const card = document.getElementById("catchCard");
  if (!card) return;
  const info = FISH_CARD[fish.kind] || { line: "" };
  card.style.setProperty("--fish", FISH_COLORS[fish.kind] || "#a8c4d4");
  card.querySelector(".cc-who").textContent = isRemote(t) ? "Your friend caught" : net.mode === "local" ? `Traveler ${t.name} caught` : "You caught";
  card.querySelector(".cc-name").textContent = fish.name;
  card.querySelector(".cc-size").textContent = size ? `${size} cm` : "";
  card.querySelector(".cc-line").textContent = info.line;
  card.querySelector(".cc-tag").textContent = isNew ? "New in your album" : "Already in your album";
  card.classList.toggle("is-new", isNew);
  // Dec 13 (my play test: "in the corner nobody sees it"): next to your traveler, like the
  // reference. Left of the traveler, or right if there is no room; on phones, above.
  card.hidden = false; card.classList.remove("show");
  const p = t.body.position.clone().addScaledVector(t.dir, 0.3).project(camera);
  const W = innerWidth, H = innerHeight, x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
  const cw = card.offsetWidth, ch = card.offsetHeight, gap = 50, edge = 12;
  let left, top;
  if (W < 700) { left = x - cw / 2; top = y - ch - gap; }
  else { left = x - gap - cw < edge ? x + gap : x - gap - cw; top = y - ch / 2; }
  card.style.left = Math.round(Math.min(Math.max(left, edge), W - cw - edge)) + "px";
  card.style.top = Math.round(Math.min(Math.max(top, 80), H - ch - 90)) + "px";
  void card.offsetWidth; card.classList.add("show");
  clearTimeout(cardTimer);
  cardTimer = setTimeout(() => { card.classList.remove("show"); cardTimer = setTimeout(() => { card.hidden = true; }, 500); }, 3400);
}
const JUMP_TIME = 1.2;
const fishJumps = [];
function makeFishMesh(color) {
  const g = new THREE.Group(), mat = paint({ color, brush: 0.05 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 10), mat); body.scale.set(0.7, 0.9, 1.6); g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.07, 4), mat); tail.rotation.x = Math.PI / 2; tail.scale.set(0.25, 1, 1); tail.position.z = -0.1; g.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 4), mat); fin.position.y = 0.045; fin.scale.set(0.3, 1, 1); g.add(fin);
  const eye = new THREE.MeshBasicMaterial({ color: "#2b2730" });
  [-1, 1].forEach((sx) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), eye); e.position.set(sx * 0.03, 0.012, 0.05); g.add(e); });
  g.userData.tail = tail;
  drawAfterCircle(g);
  return g;
}
// Dec 13 (my play test: the splash looked like yellow smoke, because it used the warm
// sparkle picture): water drops and bubbles now have their own white and blue pictures.
const dropTexture = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d"), grd = g.createRadialGradient(16, 16, 0, 16, 16, 15);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.5, "rgba(214,240,248,0.9)"); grd.addColorStop(1, "rgba(190,228,240,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
const bubbleTexture = (() => { // a clear bubble: a thin white ring and a small shine
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(220,245,250,0.25)"; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = 5; g.stroke();
  g.fillStyle = "rgba(255,255,255,0.95)"; g.beginPath(); g.arc(23, 22, 6, 0, Math.PI * 2); g.fill();
  return new THREE.CanvasTexture(c);
})();
function splash(at, up) { // water drops that jump up and fade
  for (let k = 0; k < 10; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dropTexture, transparent: true, depthTest: false }));
    s.scale.setScalar(0.035 + Math.random() * 0.025); s.renderOrder = 12; s.position.copy(at);
    scene.add(s);
    const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.3).addScaledVector(up, 0.35 + Math.random() * 0.25);
    sparkles.push({ s, v, born: clock, parent: scene });
  }
}
const bubbles = [];
function bubble(spot) { // one bubble comes up on the water near the float, grows, and pops
  const up = spot.clone().normalize();
  const side = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  side.addScaledVector(up, -side.dot(up)).normalize().multiplyScalar(0.03 + Math.random() * 0.07);
  const base = up.clone().multiplyScalar(R + 0.015).add(side);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture, transparent: true, depthWrite: false }));
  s.renderOrder = 11; s.position.copy(base); s.scale.setScalar(0.001);
  scene.add(s);
  bubbles.push({ s, base, up, born: clock, life: 0.7 + Math.random() * 0.5, size: 0.03 + Math.random() * 0.025 });
}
function updateWaterBubbles() { // (Dec 13 fix: was also called updateBubbles, which replaced the speech-bubble one, so bubbles over heads never went away)
  for (let k = bubbles.length - 1; k >= 0; k--) {
    const b = bubbles[k], u = (clock - b.born) / b.life;
    if (u >= 1) { scene.remove(b.s); b.s.material.dispose(); bubbles.splice(k, 1); continue; }
    b.s.scale.setScalar(b.size * (0.3 + 0.7 * Math.min(1, u * 2)) * (u > 0.85 ? 1.25 : 1)); // grows, then a little bigger as it pops
    b.s.position.copy(b.base).addScaledVector(b.up, u * 0.03);
    b.s.material.opacity = u > 0.85 ? (1 - u) / 0.15 : 0.95;
  }
}
function catchFish(i, kind, fromNetwork = false, size = 0) {
  const t = travelers[i], f = t.fishing;
  const fish = kind === "golden" ? GOLDEN : FISH.find((x) => x.kind === kind);
  if (!fish) return;
  const spot = f ? f.spot.clone() : t.dir.clone();
  const mesh = makeFishMesh(FISH_COLORS[fish.kind] || "#a8c4d4");
  mesh.scale.setScalar(fish.kind === "golden" ? 1.3 : 1);
  scene.add(mesh);
  const range = (FISH_CARD[fish.kind] || {}).size;
  if (!(size > 0 && size < 200)) size = range ? Math.round(range[0] + Math.random() * (range[1] - range[0])) : 0; // the friend sends theirs
  fishJumps.push({ mesh, i, fish, spot, born: clock, top: false, size });
  splash(spot.clone().multiplyScalar(R + 0.02), spot);
  if (f) { f.phase = "done"; f.until = clock + JUMP_TIME + 0.2; } // put the rod away after the jump
  if (!fromNetwork && calm.onFish) calm.onFish("got", fish.kind, size);
}
function updateFishJumps() {
  updateWaterBubbles();
  for (let k = fishJumps.length - 1; k >= 0; k--) {
    const j = fishJumps[k], t = travelers[j.i], u = Math.min(1, (clock - j.born) / JUMP_TIME);
    const from = j.spot.clone().multiplyScalar(R + 0.01);
    const to = t.body.position.clone().addScaledVector(t.dir, 0.55 * PEOPLE);   // your hands
    const up = from.clone().normalize();
    const pos = from.clone().lerp(to, u).addScaledVector(up, Math.sin(Math.PI * u) * 0.45);
    const next = from.clone().lerp(to, Math.min(1, u + 0.02)).addScaledVector(up, Math.sin(Math.PI * Math.min(1, u + 0.02)) * 0.45);
    j.mesh.position.copy(pos);
    j.mesh.up.copy(up); j.mesh.lookAt(next);
    j.mesh.rotateZ(u * Math.PI * 2);                                        // a flip in the air
    j.mesh.userData.tail.rotation.y = Math.sin(clock * 30) * 0.5;           // the tail wiggles
    if (!j.top && u >= 0.5) {                                               // the top of the jump
      j.top = true;
      burst(pos, scene);
      playChord();
      const isNew = addToAlbum("fish-" + j.fish.kind, pos.clone().normalize(), j.fish.name, true); // photo mid-jump
      showCatchCard(t, j.fish, j.size, isNew);
    }
    if (u >= 1) { burst(to, scene); scene.remove(j.mesh); j.mesh.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); fishJumps.splice(k, 1); }
  }
}

function fishKey(i) {
  const t = travelers[i];
  if (!t || room.active || t.boat != null || t.flight || isRemote(t)) return;
  const f = t.fishing;
  if (!f) {
    const here = landAt(t.dir), shore = Math.min(here.coast, lakeEdge(t.dir));
    const spot = here.land && shore < FISH_SHORE ? fishSpot(t) : null;
    if (!spot) {
      const say = nearRiver(t.dir, 0.5) ? "Rivers are too small. Find the sea or a lake."
        : here.land && shore < NEAR_WATER ? "A bit closer to the water, then F." : "Stand by the water to fish.";
      showPrompt(say, 2.5); return;
    }
    startFishing(i, spot);
    const other = travelers[1 - i];
    const friendClose = other.fishing && distOnPlanet(other.dir, t.dir) < 2;
    t.fishing.until = clock + (FISH_WAIT[0] + Math.random() * (FISH_WAIT[1] - FISH_WAIT[0])) * (friendClose ? 0.5 : 1);
    if (calm.onFish) calm.onFish("cast");
  } else if (f.phase === "bite") {
    const info = landAt(f.spot), options = FISH.filter((x) => x.where(info));
    const kind = Math.random() < 0.05 ? "golden" : options[Math.floor(Math.random() * options.length)].kind;
    catchFish(i, kind);
  } else if (f.phase === "wait") {
    showPrompt("Too early. Wait for the float to dip.", 2);
    stopFishing(i);
  }
}

function updateFishing() {
  travelers.forEach((t, i) => {
    const f = t.fishing;
    if (!f) return;
    if (t.moving || t.trying || room.active || t.boat != null) { if (!isRemote(t)) stopFishing(i); else if (room.active) stopFishing(i, true); return; }
    t.limbs.armR.rotation.x = -1.0; // hold the rod
    // Dec 13: when a fish bites, the float bobs hard and bubbles come up around it;
    // while you wait, a bubble now and then (a fish is near).
    const dip = f.phase === "bite" ? 0.035 + Math.sin(clock * 16) * 0.035 : Math.sin(clock * 2 + i) * 0.006;
    if (!f.nextBubble || clock > f.nextBubble) {
      if (f.nextBubble) bubble(f.spot);
      f.nextBubble = clock + (f.phase === "bite" ? 0.1 : 1 + Math.random() * 1.5);
    }
    f.float.position.copy(f.spot).multiplyScalar(R + 0.01 - dip);
    if (f.phase === "bite") f.float.position.add(new THREE.Vector3().crossVectors(f.spot, Y_AXIS).normalize().multiplyScalar(Math.sin(clock * 11) * 0.02)); // and sways
    const tip = f.rod.localToWorld(new THREE.Vector3(0, 1.0, 0));
    const pts = f.line.geometry.attributes.position;
    pts.setXYZ(0, tip.x, tip.y, tip.z); pts.setXYZ(1, f.float.position.x, f.float.position.y, f.float.position.z); pts.needsUpdate = true;
    if (isRemote(t)) return; // the friend's own computer decides bites
    if (f.phase === "wait" && clock > f.until) {
      f.phase = "bite"; f.until = clock + FISH_BITE; say(t, { icon: "bang" }, FISH_BITE); tone(880, 0, 0.3, 0.05, "triangle"); tone(1175, 0.12, 0.25, 0.04, "triangle"); // Dec 13: a drawn "!" right over the head
      // Dec 13 (classmates: "when do I press?"): say it in words the first three times
      t.bites = (t.bites || 0) + 1;
      // and every time when the float is off the screen (fishing from far back)
      const sp = f.float.position.clone().project(camera), offScreen = Math.abs(sp.x) > 0.95 || Math.abs(sp.y) > 0.95 || sp.z > 1;
      if (t.bites <= 3 || offScreen) showPrompt(`A bite! Press ${net.mode === "local" && i === 1 ? "/" : "F"} now!`, FISH_BITE);
    }
    else if (f.phase === "bite" && clock > f.until) { showPrompt("It got away.", 2); stopFishing(i); }
    else if (f.phase === "done" && clock > f.until) stopFishing(i);
  });
}

// ---------------------------------------------------------------------
// 7g. Signs: one look for every "do it together" place (Dec 6, teacher
// feedback: gentle prompts when you come close).
// When someone comes near a door, a boat or the stones, a small sign floats
// above it: the key to press, what happens, and how many of you are there
// (1/2 or 2/2). With 2/2 the sign turns warm: now you can do it.
// ---------------------------------------------------------------------

const SIGN_SHOW = { door: 3, boat: 1.5, stones: 1.5 }; // how near someone must be to see the sign
const signs = new Map(); // thing (door, boat, or the stones) -> its sign

// Dec 7 (my play test): the long signs were too loud. Now a small round badge,
// like a game character you can talk to: "?" when someone is near, and a
// warm glowing key ("E") when you are both there and can do it.
function makeSign() {
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 96;
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false }));
  sprite.scale.set(0.045, 0.045, 1); // same size on screen, near or far
  sprite.material.sizeAttenuation = false;
  sprite.renderOrder = 11; sprite.visible = false;
  scene.add(sprite);
  return { sprite, canvas, tex, drawn: "" };
}

// Dec 13 (my idea): the co-op badge. Waiting: a circle in two halves with a small gap,
// "1" on the left and "2" on the right; your half lights in your color when you are
// there (the numbers mean it does not depend on color alone). Both there: the halves
// close into one warm circle with a little bounce, then the glowing key (E, or a finger).
// It is drawn only when it changes, and every frame only while the halves close.
const SIGN_BLUE = "#3d6f8f", SIGN_PINK = "#b0556a";
function drawSign(sign, key, who) {
  const ready = who[0] && who[1];
  if (ready && !sign.wasReady) sign.readyAt = clock;      // the moment the two halves meet
  sign.wasReady = ready;
  const join = ready ? Math.min(1, (clock - sign.readyAt) / 0.35) : 0; // 0 = apart, 1 = one circle
  const mark = ready ? (key ? key.split(" ")[0] : "\u2605") : "";
  const id = `${who[0]}${who[1]}${mark}${join.toFixed(2)}`;
  if (sign.drawn === id) return;
  sign.drawn = id;
  const g = sign.canvas.getContext("2d");
  g.clearRect(0, 0, 96, 96);
  if (join >= 1) { // one warm circle with a soft glow and the key
    const glow = g.createRadialGradient(48, 48, 20, 48, 48, 48);
    glow.addColorStop(0, "rgba(255, 214, 120, 0.9)"); glow.addColorStop(1, "rgba(255, 214, 120, 0)");
    g.fillStyle = glow; g.fillRect(0, 0, 96, 96);
    g.fillStyle = "#f2b84b"; g.strokeStyle = "#fff3d6"; g.lineWidth = 4;
    g.beginPath(); g.arc(48, 48, 30, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = "#3f2a10"; g.font = "bold 36px " + UI_FONT; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(mark, 48, 50);
  } else { // two halves
    const gap = 5 * (1 - join);
    [[0, who[0], SIGN_BLUE, "1"], [1, who[1], SIGN_PINK, "2"]].forEach(([side, here, color, num]) => {
      const cx = side === 0 ? 48 - gap : 48 + gap, a0 = side === 0 ? Math.PI / 2 : -Math.PI / 2;
      g.beginPath(); g.moveTo(cx, 18); g.arc(cx, 48, 30, a0, a0 + Math.PI); g.closePath();
      g.fillStyle = here ? color : "rgba(255, 250, 238, 0.95)"; g.fill();
      g.strokeStyle = "#c99a4a"; g.lineWidth = 4; g.stroke();
      g.fillStyle = here ? "#ffffff" : "#c99a4a"; g.font = "bold 22px " + UI_FONT; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(num, side === 0 ? cx - 13 : cx + 13, 50);
    });
  }
  sign.tex.needsUpdate = true;
}

function showSign(thing, at, show, key, text, who) {
  let sign = signs.get(thing);
  if (!sign) { if (!show) return; sign = makeSign(); signs.set(thing, sign); }
  const ready = who[0] && who[1], mat = sign.sprite.material;
  mat.opacity += ((show ? (ready ? 1 : 0.9) : 0) - mat.opacity) * 0.2;
  sign.sprite.visible = mat.opacity > 0.02;
  if (!sign.sprite.visible) { sign.wasReady = false; return; }
  sign.text = text; // for the card you get when you click it
  drawSign(sign, key, who);
  sign.sprite.position.copy(at).addScaledVector(at.clone().normalize(), Math.sin(clock * 1.8) * 0.03); // floats gently
  const since = ready ? clock - sign.readyAt : 99;
  const bounce = since < 0.6 ? 1 + Math.sin(Math.min(1, since / 0.6) * Math.PI) * 0.3 : 1;   // the little bounce when the halves meet
  const pulse = ready && since >= 0.6 ? 1 + Math.sin(clock * 4) * 0.08 : 1;                // then the key breathes a little
  sign.sprite.scale.set(0.05 * bounce * pulse, 0.05 * bounce * pulse, 1);
}

function updateSigns() {
  const close = cam.blend > 0.5 && !room.active;   // signs only in the close view, outside
  const sailing = travelers.some((t) => t.boat != null);
  const key = window.matchMedia("(pointer: coarse)").matches ? "\u261D" : "E"; // E (Enter works too on one screen); a finger on touch screens
  const nearest = (dir) => Math.min(...travelers.map((t) => distOnPlanet(t.dir, dir)));
  const whoIs = (dir, reach) => travelers.map((t) => distOnPlanet(t.dir, dir) < reach); // [traveler 1 there, traveler 2 there]

  // Only the nearest door and the nearest boat get a sign, so there are never many at once.
  let nd = null;
  for (const d of doors) if (!nd || nearest(d.house.dir) < nearest(nd.house.dir)) nd = d;
  for (const d of doors) {
    showSign(d, d.signAt, close && d === nd && nearest(d.house.dir) < SIGN_SHOW.door, key, "Go in together", whoIs(d.dir, DOOR_REACH));
  }
  let nb = null;
  for (const b of boats) if (!nb || nearest(b.dir) < nearest(nb.dir)) nb = b;
  for (const b of boats) {
    const at = b.dir.clone().multiplyScalar(R + 0.45);
    showSign(b, at, close && !sailing && b === nb && nearest(b.dir) < SIGN_SHOW.boat, key, "Get on together", travelers.map((t) => byBoat(t, boats.indexOf(b))));
  }
  for (const [thing, sign] of signs) { // boats can be removed (start over): remove their signs too
    if (thing.mesh && !boats.includes(thing)) { scene.remove(sign.sprite); signs.delete(thing); }
  }
  const mid = STONES[0].clone().add(STONES[1]).normalize();
  const onAStone = travelers.map((t) => onStone(t, 0) || onStone(t, 1)); // who stands on a stone
  showSign(wonder, mid.clone().multiplyScalar(surfaceRadius(mid) + 0.6), close && !wonder.done && nearest(mid) < SIGN_SHOW.stones + 0.5,
    "", "Stand on both stones", onAStone);
}

// ---------------------------------------------------------------------
// 7e. Time: day and night, time zones and seasons, from the REAL clock.
// The sun is where it really is now (UTC time and date), so half the earth
// is in night, and seasons follow the real date. T = time-lapse,
// Shift+T = next month, N = back to now. Online, both share the same time.
// ---------------------------------------------------------------------

const timeState = { offset: 0, rate: 0 };          // offset in ms from the real clock; rate = extra game-seconds per second
const RATES = [0, 3600];                            // off, 1 hour per second (6 h/s was too fast, removed Dec 6)
function gameNow() { return Date.now() + timeState.offset; }
const sunDir = new THREE.Vector3(1, 0, 0);
const season = { winterN: 0, doy: 0, key: "" };     // winterN: 1 = deep northern winter, -1 = northern summer

function updateSunAndSeason(dt) {
  timeState.offset += timeState.rate * dt * 1000;
  const d = new Date(gameNow());
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  const doy = (d.getTime() - start) / 86400000;                       // day of the year (0..365)
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
  const decl = -23.44 * Math.cos((2 * Math.PI / 365) * (doy + 10));   // how far north the sun is
  sunDir.copy(fromLatLon(decl, (12 - hours) * 15));                    // the point where the sun is straight up
  season.doy = doy;
  season.winterN = Math.cos((2 * Math.PI / 365) * (doy - 15));         // coldest mid-January in the north
  seasonUniforms.winterN.value = season.winterN;
  seasonUniforms.sunDir.value.copy(sunDir);
}
const seasonUniforms = { winterN: { value: 0 }, sunDir: { value: new THREE.Vector3(1, 0, 0) } };

// Snow cover that moves with the seasons (on the ground and on pine trees),
// and dry, faded grass in temperate winters.
function addSeasons(mat, onTrees) {
  const before = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    before(sh);
    sh.uniforms.winterN = seasonUniforms.winterN;
    sh.fragmentShader = "uniform float winterN;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", `
  {
    vec3 up = normalize(vWP);
    float lat = degrees(asin(clamp(up.y, -1.0, 1.0)));
    float w = lat > 0.0 ? winterN : -winterN;                  // how wintery it is here
    float h = length(vWP) - ${R.toFixed(1)};                      // height above the sea
    float wobble = (bNoise(vWP * 3.0) - 0.5) * 5.0;
    float snowLat = smoothstep(-1.5, 1.5, abs(lat) + wobble - (62.0 - 14.0 * w));
    float hLine = 0.88 - 0.22 * max(w, 0.0);                    // only real peaks get snow
    float snowHigh = smoothstep(hLine, hLine + 0.08, h + (bNoise(vWP * 5.0) - 0.5) * 0.12);
    float snow = max(snowLat, snowHigh) * step(0.015, h) * ${onTrees ? "0.75" : "1.0"};
    float temperate = smoothstep(32.0, 42.0, abs(lat)) * (1.0 - snowLat);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 0.94, 0.78) + vec3(0.04, 0.03, 0.0), temperate * max(w, 0.0) * 0.55);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.97, 0.985), snow);
  }
  #include <emissivemap_fragment>`);
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + "-seasons" + (onTrees ? "t" : "g");
  return mat;
}

// Lights that turn on at night: windows, lanterns, lighthouse lamps.
function addNightLight(mat, dayColor, nightColor) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.sunDir = seasonUniforms.sunDir;
    sh.vertexShader = "varying vec3 vUp;\n" + sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n  vec4 wp = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  wp = instanceMatrix * wp;\n  #endif\n  vUp = normalize((modelMatrix * wp).xyz);");
    sh.fragmentShader = "uniform vec3 sunDir;\nvarying vec3 vUp;\n" + sh.fragmentShader.replace("#include <color_fragment>",
      `#include <color_fragment>\n  float night = 1.0 - smoothstep(-0.12, 0.08, dot(vUp, sunDir));\n  diffuseColor.rgb = mix(vec3(${dayColor}), vec3(${nightColor}), night);`);
  };
  mat.customProgramCacheKey = () => "night" + dayColor;
  return mat;
}

// The moon: lit by the sun, so it shows its real phase.
const moon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), new THREE.MeshLambertMaterial({ color: "#f1efe6" }));
scene.add(moon);
function updateMoon() {
  const days = (gameNow() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000; // a known new moon
  const phase = ((days % 29.53) + 29.53) % 29.53 / 29.53;             // 0 new, 0.5 full
  // The moon sits opposite the sun at full moon, next to it at new moon.
  moon.position.copy(sunDir).applyAxisAngle(Y_AXIS, Math.PI * 2 * phase).multiplyScalar(42);
  moon.position.y += 6;
  return phase;
}

// A warm light around the travelers at night, so you can see around you.
const lantern = new THREE.PointLight("#ffc98a", 0, 4.5, 1.6);
scene.add(lantern);
const hemi = scene.children.find((c) => c.isHemisphereLight);
const SKY = { day: ["#bfe3f2", "#e9f4f2"], dusk: ["#f0b890", "#f6d9b8"], night: ["#14223a", "#253552"], space: ["#1d3a4a", "#0f2430"] };
const mixHex = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
let lastSky = "";
// Called from the camera code every frame.
function updateDaylight(s) {
  const here = cam.focus;
  const e = here.dot(sunDir);                                  // > 0: sun is up here
  const day = THREE.MathUtils.smoothstep(e, -0.12, 0.12);
  const dusk = 1 - Math.min(1, Math.abs(e) / 0.18);            // near sunrise / sunset
  // Far view: the real sun lights one half of the earth. Close view: the sun
  // and sky follow the time where you stand.
  sun.intensity = THREE.MathUtils.lerp(0.95, 0.85 * THREE.MathUtils.smoothstep(e, -0.04, 0.12), s);
  hemi.intensity = THREE.MathUtils.lerp(0.2, 0.16 + 0.42 * day, s);   // far view: dim, so the night half looks like night
  hemi.color.set(mixHex("#5d74b0", "#e8f4ff", THREE.MathUtils.lerp(0.25, day, s)));
  hemi.position.copy(camera.position);
  lantern.intensity = s * (1 - day) * 1.4;
  fill.intensity = THREE.MathUtils.lerp(0.42, 0.26 + 0.12 * (1 - day), s); // a little more at night, so night is blue, not black
  lantern.position.copy(travelers[0].body.position).add(travelers[1].body.position).multiplyScalar(0.5).addScaledVector(here, 0.6);
  stars.material.opacity = Math.max(0.7 * (1 - s), 0.8 * (1 - day) * s);
  // Sky behind the planet (the page background).
  let top = SKY.night[0], low = SKY.night[1];
  if (day > 0) { top = mixHex(top, SKY.day[0], day); low = mixHex(low, SKY.day[1], day); }
  if (dusk > 0) { top = mixHex(top, SKY.dusk[0], dusk * 0.7); low = mixHex(low, SKY.dusk[1], dusk * 0.8); }
  top = mixHex(SKY.space[0], top, s); low = mixHex(SKY.space[1], low, s);
  skyNow[0] = top; skyNow[1] = low; // for photos (K)
  document.body.classList.toggle("bright", s > 0.5 && day > 0.5); // dark text on a light sky
  const sky = `radial-gradient(ellipse at 50% 40%, ${top}, ${low} 70%)`;
  if (sky !== lastSky) { document.body.style.background = sky; lastSky = sky; }
}

// Trees whose leaves change: fresh green in spring, red and gold in autumn,
// bare in winter. Near the equator, they stay green.
const AUTUMN = [C("#d98a3d"), C("#c9622f"), C("#e0b04a"), C("#b8743a")];
const BARE = C("#b09d88");
const SUMMER_TRUNK = C("#b0714c"), WINTER_TRUNK = C("#8a7466");
const BLOSSOM = [C("#f6c9d6"), C("#fbe3ea"), C("#f2b3c6")]; // spring: some trees flower (Dec 7, "make seasons clearer")
// The season at a latitude now: "winter", "spring", "summer", "autumn", or "warm" near the equator.
function seasonAt(lat) {
  if (Math.abs(lat) < 23) return "warm";
  const month = new Date(gameNow()).getUTCMonth(), local = lat >= 0 ? month : (month + 6) % 12;
  return ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][local];
}
const SEASON_ICON = { winter: "\u2744\uFE0F", spring: "\u{1F338}", summer: "\u2600\uFE0F", autumn: "\u{1F342}", warm: "\u{1F334}" };
function updateTrees() {
  const month = new Date(gameNow()).getUTCMonth();               // 0 = January
  if (season.key === "m" + month) return;                       // only when the month changes
  season.key = "m" + month;
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  deciduous.forEach((t, k) => {
    if (!t.base) { t.mesh.getMatrixAt(t.i, m); t.base = m.clone(); }
    const local = t.lat >= 0 ? month : (month + 6) % 12;          // seasons are opposite in the south
    let col = t.col, shrink = 1, winter = false;
    if (Math.abs(t.lat) > 25) {
      if (local === 11 || local <= 1) { col = BARE; shrink = 0; winter = true; } // winter: no leaves, only the trunk and branches (a beige crown looked like a mushroom)
      else if (local >= 8 && local <= 10) col = AUTUMN[k % AUTUMN.length];    // autumn
      else if (local >= 2 && local <= 4) col = k % 3 === 0 ? BLOSSOM[k % BLOSSOM.length] : t.col.clone().lerp(C("#b9dc7a"), 0.4); // spring: blossom or fresh green
      else if (local >= 5 && local <= 7) col = t.col.clone().lerp(C("#3f8a45"), 0.25); // summer: a deeper green
    }
    t.mesh.setColorAt(t.i, col);
    t.base.decompose(p, q, sc);
    t.mesh.setMatrixAt(t.i, m.compose(p, q, sc.clone().multiplyScalar(shrink)));
    t.mesh.instanceColor.needsUpdate = true;
    t.mesh.instanceMatrix.needsUpdate = true;
    t.trunk.setColorAt(t.ti, winter ? WINTER_TRUNK : SUMMER_TRUNK); // bare winter trunks are a dull grey-brown, not bright orange
    t.trunk.instanceColor.needsUpdate = true;
  });
}

// The clock in the corner: real UTC time, the time where you stand
// (one hour for every 15° of longitude), and the season there.
const clockEl = document.getElementById("clock");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
let clockText = "", lastSeason = null;
function updateClock() {
  const d = new Date(gameNow());
  const me = travelers[net.mode === "local" ? 0 : net.me];
  const { lat, lon } = toLatLon(me.dir);
  const pad = (x) => String(Math.floor(x)).padStart(2, "0");
  const utcH = d.getUTCHours() + d.getUTCMinutes() / 60;
  const localH = ((utcH + lon / 15) % 24 + 24) % 24;
  const local = lat >= 0 ? d.getUTCMonth() : (d.getUTCMonth() + 6) % 12;
  const here = seasonAt(lat), seasonName = `${SEASON_ICON[here]} ${here === "warm" ? "warm all year" : here}`;
  if (lastSeason && here !== lastSeason.name && here !== "warm" && lastSeason.at === landAt(me.dir).name) showPrompt(`${here[0].toUpperCase() + here.slice(1)} has come to ${lastSeason.at}.`, 4);
  lastSeason = { name: here, at: landAt(me.dir).name };
  const sunUp = me.dir.dot(sunDir) > 0 ? "day" : "night";
  const fast = timeState.rate ? ` · time-lapse ×${timeState.rate / 3600}h` : timeState.offset > 60000 || timeState.offset < -60000 ? " · not now" : "";
  const text = `Here: ${pad(localH)}:${pad((localH % 1) * 60)} · ${sunUp} · ${seasonName}\nUTC ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${pad(utcH)}:${pad(d.getUTCMinutes())}${fast}`;
  if (text !== clockText) { clockEl.textContent = text; clockText = text; }
}

function timeKey(e) {
  if (e.code === "KeyT" && e.shiftKey) timeState.offset += 30 * 86400000;                 // next month
  else if (e.code === "KeyT") timeState.rate = RATES[(RATES.indexOf(timeState.rate) + 1) % RATES.length];
  else if (e.code === "KeyN") { timeState.offset = 0; timeState.rate = 0; }              // back to now
  else return;
  season.key = "";                                                                        // re-check trees
  if (calm.onTime) calm.onTime(timeState.offset, timeState.rate);
  showPrompt(timeState.rate ? `Time-lapse: ${timeState.rate / 3600} hour${timeState.rate > 3600 ? "s" : ""} every second. Press T again to stop, N for now.`
    : e.code === "KeyN" ? "Back to the real time now." : e.shiftKey ? "One month later." : "Time-lapse off.", 3);
}
function setTime(offset, rate) { timeState.offset = offset; timeState.rate = rate; season.key = ""; }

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
  if (enterHint) enterHint.hidden = true; // you found the way in
  cam.near = !cam.near;
  viewBtn.textContent = cam.near ? "See the whole earth" : "Look closer";
}
viewBtn.addEventListener("click", toggleView);

// Double-click (or double-tap) on the world also switches the view.
// A single click does not: it is kept free for clicking on things later (Dec 6).
canvas.addEventListener("pointerdown", (e) => { startSound(); downAt = [e.clientX, e.clientY]; });
// A single click (or tap) on an animal near you: say hello to it (7i).
canvas.addEventListener("pointerup", (e) => {
  if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6) clickWorld(e);
  downAt = null;
});
canvas.addEventListener("pointermove", (e) => hoverWorld(e));
canvas.addEventListener("dblclick", (e) => { e.preventDefault(); toggleView(); });

// The opening: the camera flies in (updateCamera), the title fades in, and the
// first key or click lets the title go. Nothing is blocked while it shows.
const INTRO_FLY = 4.5; // seconds
const intro = { t: 0, done: false };
const introEl = document.getElementById("intro");
const enterHint = document.getElementById("enterHint");
window.introShowing = !!introEl;
function endIntro() {
  if (intro.done || !introEl) return;
  intro.done = true;
  window.introShowing = false;
  if (heldPrompt) { const [t, sec] = heldPrompt; heldPrompt = null; setTimeout(() => showPrompt(t, sec), 1200); }
  // Until you step in the first time, a small line stays: "Press Space to enter the earth".
  if (enterHint && !cam.near) {
    if (window.matchMedia("(pointer: coarse)").matches) enterHint.textContent = "Tap \u201CLook closer\u201D to enter the earth";
    enterHint.hidden = false;
  }
  introEl.classList.add("gone");
  setTimeout(() => { introEl.hidden = true; }, 1200);
}
window.addEventListener("keydown", endIntro);
window.addEventListener("pointerdown", endIntro);
if (introEl) { introEl.hidden = false; requestAnimationFrame(() => introEl.classList.add("show")); }

// Dec 13 (classmates, Dec 7: "How to see it closely?"): while the wardrobe is open,
// the camera comes close to the one you are dressing, who turns to face you. The
// panel is on the right, so the traveler sits a little left of the middle.
const dress = { on: false, who: 0, k: 0 };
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

  const goal = cam.near || (dress.on && innerWidth >= 700) ? 1 : 0; // the wardrobe brings you close even from far away
  cam.blend += (goal - cam.blend) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 2.5));
  const s = cam.blend * cam.blend * (3 - 2 * cam.blend); // smooth step

  // Far: high above, looking at the planet center.
  // Opening (Dec 6): at the start the camera flies in from far away, turning a little.
  intro.t += dt;
  if (!intro.done && intro.t > INTRO_FLY + 2.5) endIntro(); // the title fades away by itself
  const fly = reduceMotion ? 0 : Math.pow(1 - Math.min(intro.t / INTRO_FLY, 1), 3); // 1 -> 0, slowing down at the end
  const farPos = cam.focus.clone().multiplyScalar(R * 3.4 * (1 + fly * 3.5)).applyAxisAngle(Y_AXIS, fly * 0.9);
  const farLook = new THREE.Vector3(0, 0, 0);
  // Near: behind and above the travelers, looking down at an angle.
  // It moves back when the two are far apart, so both stay on screen.
  const sep = Math.min(distOnPlanet(a.dir, b.dir), net.mode !== "local" ? 4 : 99);
  const d = 8 * PEOPLE + Math.min(sep, 14) * 0.7;   // the camera comes closer when people are smaller
  cam.groundR += (Math.max(surfaceRadius(cam.focus), R) - cam.groundR) * Math.min(dt * 2, 1); // follow hills smoothly (never under the sea)
  const ground = cam.focus.clone().multiplyScalar(cam.groundR + 0.1);
  // Looking down at about 50°: you see the horizon, and trees rarely hide the travelers.
  const nearPos = ground.clone().addScaledVector(cam.focus, d * 0.78).addScaledVector(cam.north, -d * 0.66);
  const nearLook = ground.clone().addScaledVector(cam.north, 1.1 * PEOPLE);
  // Sitting by the water (7h): the camera moves behind the two, lower and a bit farther, looking out at the water.
  sit.k += ((sit.on ? 1 : 0) - sit.k) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 0.8)); // slow and calm
  if (sit.k > 0.001) {
    nearPos.lerp(ground.clone().addScaledVector(cam.focus, d * 0.66).addScaledVector(sit.seaDir, -d * 0.62), sit.k);
    nearLook.lerp(ground.clone().addScaledVector(sit.seaDir, 1.2), sit.k);
  }
  const dressing = dress.on && innerWidth >= 700; // on a narrow phone the panel covers most of the screen: no close-up
  dress.k += ((dressing ? 1 : 0) - dress.k) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 3));
  if (dress.k > 0.001) {
    const t = travelers[dress.who] || travelers[0], at = t.body.getWorldPosition(new THREE.Vector3()), up = at.clone().normalize();
    const side = new THREE.Vector3().crossVectors(cam.north, up).normalize();
    if (dressing && !isRemote(t) && !t.moving) t.face.copy(cam.north).negate(); // turn to face the camera
    // from above and in front, so trees around do not hide the traveler
    nearPos.lerp(at.clone().addScaledVector(up, 0.62).addScaledVector(cam.north, -0.62), dress.k);
    nearLook.lerp(at.clone().addScaledVector(up, 0.02).addScaledVector(side, 0.26), dress.k); // look a little right of the traveler, so they sit left of the panel
  }

  camera.position.lerpVectors(farPos, nearPos, s);
  // Depth range: the smaller the gap between "near" and "far", the less two close
  // surfaces flicker (z-fighting). The far view is 24+ units from the ground; the
  // close view about 3. Far stays at 220 so the stars (160 from the center) still show.
  const nearClip = THREE.MathUtils.lerp(4, 0.4, s);
  if (Math.abs(camera.near - nearClip) > 0.01) { camera.near = nearClip; camera.updateProjectionMatrix(); }
  camera.up.copy(cam.north).lerp(cam.focus, s).normalize();
  camera.lookAt(farLook.lerp(nearLook, s));
  camera.updateMatrixWorld();
  camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  camUp.setFromMatrixColumn(camera.matrixWorld, 1);

  cloudMat.opacity = 1 - s; // clouds fade away in the close view
  glow.material.uniforms.strength.value = 1 - s; // the air glow is for the whole-earth view only
  glow.visible = s < 0.98;

  // Shadows only in the close view. In the far view one shadow map over the whole planet was too coarse
  // (black stripes over the land) and was only refreshed every 30 frames, so it jumped (Dec 12, Bruno and
  // my own play test). Now the far view has no shadows: the shadow camera is moved to an empty spot
  // outside the earth and drawn once. (Turning shadows off would make every material recompile, which stalls.)
  renderer.shadowMap.autoUpdate = s > 0.5;
  if (s <= 0.5) {
    const sc = sun.shadow.camera;
    if (sc.right !== 0.01) { sc.left = -0.01; sc.right = 0.01; sc.top = 0.01; sc.bottom = -0.01; sc.near = 0.1; sc.far = 0.2; sc.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; }
  }
  if (s > 0.5) {
    const g = cam.focus.clone().multiplyScalar(cam.groundR);
    sun.target.position.copy(g);
    // Shadows come from the real sun direction (kept a little above the ground so they stay soft).
    const up = sunDir.clone().addScaledVector(cam.focus, Math.max(0.35 - sunDir.dot(cam.focus), 0)).normalize();
    sun.position.copy(g).addScaledVector(up, 8);
    const sc = sun.shadow.camera, half = 3.5 + Math.min(sep, 8) * 0.5;
    if (sc.right !== half) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 20; sc.updateProjectionMatrix(); }
  }
  clouds.visible = s < 0.98;

  if (s <= 0.5) { sun.position.copy(sunDir).multiplyScalar(60); sun.target.position.set(0, 0, 0); }
  updateDaylight(s);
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
  resetBoats();
  doors.forEach((d) => { d.visited = false; d.rested = false; d.pot.visible = false; });
  flowers.length = 0;
  flowerParts.forEach((m) => { m.count = 0; });
  travelers.forEach((t) => { t.dir.copy(t.start); t.face.set(0, 0, 0); t.target = null; t.flight = null; t.lift = 0; t.lastFlight = -999; });
  wonder.done = false; wonder.hold = 0; wonder.grownAt = null; wonder.toldAlone = false; wonder.aloneTime = 0; wonder.toldNear = false;
  wonder.tree.visible = false; wonder.parts.forEach((p) => p.obj.scale.setScalar(0.0001));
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
const SCALE_OF = { meadow: "green", forest: "green", jungle: "green", savanna: "desert", desert: "desert", taiga: "snow", snow: "snow", mountain: "snow",
  tundra: "snow", grassland: "green", mediterranean: "desert", wetland: "green" };

// Dec 14 (my note: the background sounded like a computer fan, always on and too thick):
// no more noise. Instead, every few seconds one or two soft, low notes from a calm scale,
// with long quiet gaps between them.
// Same day, after listening: those notes were too low and sleepy, and the game felt empty
// with no air at all. The middle way: notes one step brighter (around middle C to the C above),
// a little more often, and a very soft, slowly breathing wind under them (much quieter than the old noise).
const CALM_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]; // C D E G A C
const WIND_LEVEL = 0.009; // the old noise was 0.025
function startSound() {
  if (sound.ctx) return;
  sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
  // the soft wind: filtered noise whose volume rises and falls about every 14 seconds
  const len = sound.ctx.sampleRate * 2, buf = sound.ctx.createBuffer(1, len, sound.ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = sound.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = sound.ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
  const vol = sound.ctx.createGain(); vol.gain.value = sound.on ? WIND_LEVEL : 0;
  const breath = sound.ctx.createOscillator(), depth = sound.ctx.createGain();
  breath.frequency.value = 0.07; depth.gain.value = WIND_LEVEL * 0.5; // +/- half: never silent, never loud
  breath.connect(depth).connect(vol.gain);
  src.connect(filter).connect(vol).connect(sound.ctx.destination);
  src.start(); breath.start();
  sound.wind = vol; sound.windDepth = depth;
  const next = () => {
    if (sound.on && sound.ctx && sound.ctx.state === "running") {
      const f = CALM_NOTES[Math.floor(Math.random() * CALM_NOTES.length)];
      tone(f, 0, 3, 0.02, "sine");
      if (Math.random() < 0.5) tone(f * 1.25, 0.5, 2.6, 0.013, "sine"); // sometimes a second note, a third above
    }
    setTimeout(next, 3000 + Math.random() * 3000); // a gap of 3 to 6 seconds
  };
  setTimeout(next, 1500);
}

function playNote(biome) {
  if (!sound.on || !sound.ctx) return;
  const now = sound.ctx.currentTime;
  if (now - sound.last < 0.9) return; // Dec 14 (my note: walking together was too loud): at most about one note a second
  sound.last = now;
  const notes = SCALES[SCALE_OF[biome]] || SCALES.green;
  const osc = sound.ctx.createOscillator(), vol = sound.ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = notes[Math.floor(Math.random() * notes.length)]; // (back at the first pitch: an octave lower was too sleepy)
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.exponentialRampToValueAtTime(0.035, now + 0.08); // quieter, and a soft start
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
  if (!sound.on || !sound.ctx) return; // Dec 13: no sound yet (or sound off) -> skip, instead of an error that stopped fishing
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
  if (sound.wind) { sound.wind.gain.value = sound.on ? WIND_LEVEL : 0; sound.windDepth.gain.value = sound.on ? WIND_LEVEL * 0.5 : 0; }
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
    updateSunAndSeason(dt); updateClock();
    updateRoom(dt);
    updateActions(dt); updateBubbles();
    updateRings();
    regionEl.textContent = "";
    arrows.forEach((el) => { el.hidden = true; });
    renderer.render(roomScene, roomCam);
    requestAnimationFrame(loop);
    return;
  }
  updateSunAndSeason(dt);
  updateMoon();
  updateTrees();
  updateClock();
  updateJumps();
  travelers.forEach((t) => walk(t, dt));
  keepApart();
  updateBoats(dt);
  updateSit(dt);
  updateCamera(dt);
  placeTraveler.dt = dt; travelers.forEach(placeTraveler);
  growFlowers();
  updateFlowers();
  updateLine();
  updateRegion();
  updateHint(dt);
  updateWonder(dt);
  updateRings();
  updateArrows();
  updateDoorHint();
  updateBoatHint();
  updateSigns();
  updateHearts(dt);
  updateBubbles();
  updateActions(dt);
  flightLook();
  updateHands();
  updateFishing();
  updateFishJumps();
  updateContinent(dt);
  clouds.rotation.y += dt * 0.01;
  updateAnimals(dt);
  waterTime.value = clock;
  renderer.render(scene, camera);
  if (pendingPhoto) takePhoto(); // right after drawing, while the picture is still there
  requestAnimationFrame(loop);
}
// Warm-up (warmup.js): draw the house rooms and the whole earth once before the opening, so the fly-in does not stop
// to prepare shaders and pictures. The earth is drawn last, so it is the picture that shows.
warmUp(renderer, roomScene, roomCam, () => renderer.render(roomScene, roomCam));
warmUp(renderer, scene, camera, () => renderer.render(scene, camera));
requestAnimationFrame(loop);
document.getElementById("loading").classList.add("done"); // the earth is ready

// For testing in the browser console.
window.calm = { travelers, flowers, cam, sound, toggleView, net, addFlower, startOver, toast: null,
  wonder, triggerWonder, callOut, callKey, offer, doors, room, enterRoom, leaveRoom, restTogether,
  timeState, setTime, sunDir, season, boats, docks, getOn, getOff, nearShore, petAnimal, animalCount: animals.list.length, emote, say, chat, CHAT_MAX, act, HATS, wardrobe, wear, LANDMARKS, toggleMap, visited, album, addToAlbum, removeAlbumPage, jumpKey, dress, seatKey, bag, EXTRAS, ALL_FINDS, setExtra, openChest, HAIR_STYLES, HAIR_COLORS, SKINS, COATS, setLook, lookCode, startFishing, stopFishing, catchFish, fishSpot };
