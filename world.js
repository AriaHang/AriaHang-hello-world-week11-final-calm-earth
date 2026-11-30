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

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

const R = 10; // planet radius in world units
const Y_AXIS = new THREE.Vector3(0, 1, 0);

// ---------------------------------------------------------------------
// 2. Continents: where is land, and what kind of land?
// Placeholder: each continent is a few round "blobs" at its real
// latitude/longitude, with some noise so the coast looks natural.
// ---------------------------------------------------------------------

function fromLatLon(lat, lon) {
  const a = THREE.MathUtils.degToRad(lat), b = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b));
}

// name, lat, lon, size (angle in radians), dry = desert-ish
const BLOBS = [
  ["North America", 48, -100, 0.42], ["North America", 62, -115, 0.32], ["North America", 33, -95, 0.22],
  ["North America", 20, -100, 0.12], ["Greenland", 72, -40, 0.2],
  ["South America", -8, -60, 0.3], ["South America", -30, -63, 0.22], ["South America", -45, -70, 0.12],
  ["Europe", 50, 12, 0.2], ["Europe", 60, 25, 0.16], ["Europe", 41, -4, 0.09], ["Europe", 54, -3, 0.06],
  ["Africa", 20, 12, 0.3, true], ["Africa", 2, 22, 0.28], ["Africa", -20, 25, 0.2, true],
  ["Asia", 55, 90, 0.48], ["Asia", 38, 95, 0.3, true], ["Asia", 22, 80, 0.17], ["Asia", 15, 103, 0.14],
  ["Asia", 24, 45, 0.18, true], ["Asia", 36, 138, 0.07], ["Asia", -2, 115, 0.1],
  ["Oceania", -25, 134, 0.24, true], ["Oceania", -41, 173, 0.06],
  ["Antarctica", -90, 0, 0.36],
].map(([name, lat, lon, size, dry]) => ({ name, dir: fromLatLon(lat, lon), size, dry: !!dry }));

// Small 3D value noise, so coasts and colors are not perfect circles.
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
function fbm(n) { // two layers of noise, values about 0..1
  return 0.75 * noise3(n.x * 3, n.y * 3, n.z * 3) + 0.25 * noise3(n.x * 6, n.y * 6, n.z * 6);
}

// Land info for a direction n (a unit vector from the planet center).
function landAt(n) {
  let best = -Infinity, blob = null;
  for (const b of BLOBS) {
    const v = 1 - n.angleTo(b.dir) / b.size; // 1 at the center, 0 at the edge
    if (v > best) { best = v; blob = b; }
  }
  const value = best + (fbm(n) - 0.5) * 0.7;
  const lat = Math.asin(THREE.MathUtils.clamp(n.y, -1, 1)) * 180 / Math.PI;
  let biome = "green";
  if (Math.abs(lat) > 64 || blob.name === "Antarctica" || blob.name === "Greenland") biome = "snow";
  else if (blob.dry && best > 0.15 && fbm(n.clone().multiplyScalar(1.7)) > 0.42) biome = "desert";
  return { land: value > 0, value, biome, name: blob.name };
}

function surfaceRadius(n) { // how far the ground is from the center
  const info = landAt(n);
  if (!info.land) return R - 0.45;
  return R + 0.3 + Math.min(info.value, 0.6) * 0.3;
}

// ---------------------------------------------------------------------
// 3. Build the planet: low-poly land + a water sphere
// ---------------------------------------------------------------------

const COLORS = {
  green: [new THREE.Color("#8fbf7a"), new THREE.Color("#6fa768")],
  desert: [new THREE.Color("#e3c48a"), new THREE.Color("#d7ac6c")],
  snow: [new THREE.Color("#eef3f4"), new THREE.Color("#d5e3e8")],
  sand: new THREE.Color("#ead9a8"),
  seabed: new THREE.Color("#4f8ea3"),
};

function buildPlanet() {
  const geo = new THREE.IcosahedronGeometry(R, 60); // r128: detail = segments per edge (60 = fine)
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  // Move each vertex to the ground height.
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    v.multiplyScalar(surfaceRadius(v));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // One color per face, so it looks low-poly.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const center = a.add(b).add(c).normalize();
    const info = landAt(center);
    let col;
    if (!info.land) col = COLORS.seabed;
    else if (info.value < 0.08 && info.biome !== "snow") col = COLORS.sand; // beach
    else col = fbm(center.clone().multiplyScalar(4)) > 0.5 ? COLORS[info.biome][0] : COLORS[info.biome][1];
    for (let k = 0; k < 3; k++) colors.set([col.r, col.g, col.b], (i + k) * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));

  const water = new THREE.Mesh(
    new THREE.IcosahedronGeometry(R, 24),
    new THREE.MeshLambertMaterial({ color: "#4f9bb5", transparent: true, opacity: 0.9, flatShading: true }));
  scene.add(water);
}
buildPlanet();

// A "seeded" random: it gives the same numbers on every computer,
// so you and your friend see the same trees and clouds.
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
  matrix.compose(p, q, new THREE.Vector3(scale, scale, scale));
}

// Trees, snowy pines, cacti and rocks, drawn with "instancing" (fast).
function buildDecorations() {
  const kinds = {
    green: { count: 520, top: new THREE.ConeGeometry(0.28, 0.75, 6), topColor: "#4f8f5a", topY: 0.6 },
    snow: { count: 140, top: new THREE.ConeGeometry(0.24, 0.7, 5), topColor: "#cfe0e6", topY: 0.55 },
    desert: { count: 110, top: new THREE.CylinderGeometry(0.08, 0.1, 0.55, 6), topColor: "#7fa65e", topY: 0.3 },
  };
  const trunkGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.3, 5);
  const m = new THREE.Matrix4();
  for (const [biome, k] of Object.entries(kinds)) {
    const tops = new THREE.InstancedMesh(k.top, new THREE.MeshLambertMaterial({ color: k.topColor, flatShading: true }), k.count);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: "#8a6a4a" }), k.count);
    let placed = 0, tries = 0;
    while (placed < k.count && tries < 20000) {
      tries++;
      const n = randomDir(worldRandom);
      const info = landAt(n);
      if (!info.land || info.biome !== biome || info.value < 0.1) continue;
      const s = 0.45 + worldRandom() * 0.35, yaw = worldRandom() * 6.28;
      placeOnSurface(m, n, 0, s, yaw);
      const off = new THREE.Matrix4().makeTranslation(0, k.topY, 0);
      trunks.setMatrixAt(placed, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.12, 0)));
      tops.setMatrixAt(placed, m.clone().multiply(off));
      placed++;
    }
    tops.count = placed; trunks.count = biome === "desert" ? 0 : placed;
    scene.add(tops, trunks);
  }
  // A few soft clouds that drift around the planet.
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: "#ffffff", flatShading: true, transparent: true });
  for (let i = 0; i < 14; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35 + worldRandom() * 0.25, 0), cloudMat);
      puff.position.set(j * 0.45 - 0.45, worldRandom() * 0.15, worldRandom() * 0.2);
      c.add(puff);
    }
    const n = randomDir(worldRandom);
    c.position.copy(n.multiplyScalar(R + 2.6 + worldRandom()));
    c.lookAt(0, 0, 0);
    clouds.add(c);
  }
  scene.add(clouds);
  return { clouds, cloudMat };
}
const { clouds, cloudMat } = buildDecorations();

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
  const mat = new THREE.MeshLambertMaterial({ color, flatShading: true });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.45, 8), mat);
  torso.position.y = 0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshLambertMaterial({ color: "#f2d7bf" }));
  head.position.y = 0.6;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.22, 8), mat);
  hat.position.y = 0.8;
  body.add(torso, head, hat);
  const label = makeLabel(name, color);
  label.position.y = 1.25;
  body.add(label);
  scene.add(body);
  return { name, color, body, dir: startDir.clone().normalize(), face: new THREE.Vector3(), keys, moving: false, start: startDir.clone().normalize() };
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

const SPEED = 1.6; // world units per second (slow and calm; was 2.0, felt too fast)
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
const PERSONAL = 0.55;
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
  const bob = (t.moving ? Math.abs(Math.sin(clock * 9)) * 0.05 : 0) + (t.lift || 0);
  t.body.position.addScaledVector(n, bob);
}

// ---------------------------------------------------------------------
// 7. Walk together, grow flowers  (the core interaction)
// ---------------------------------------------------------------------

const TOGETHER = 2.2;   // closer than this (world units) = together
const STEP = 0.7;       // one flower every 0.7 units walked together (not too many)
const GROW_TIME = 1.2;  // seconds for a flower to open
const MAX_FLOWERS = 700;
const PETALS = {
  green: ["#f3d36b", "#f2a7b8", "#c9b6e8", "#ffffff"],
  desert: ["#f6b07a", "#e8735a", "#f3d36b"],
  snow: ["#bfe0f2", "#ffffff", "#d8c8f0"],
};

const flowerGeo = new THREE.IcosahedronGeometry(0.14, 0);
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
  const dir = mid.clone().applyAxisAngle(new THREE.Vector3().crossVectors(mid, off).normalize(), (Math.random() * 0.5) / R).normalize();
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
    placeOnSurface(fm, f.dir, 0.06, Math.max(grow * f.size, 0.001), i);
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
    a.body.position.clone().addScaledVector(a.dir, 0.35),
    b.body.position.clone().addScaledVector(b.dir, 0.35)]);
  line.computeLineDistances();
}

// ---------------------------------------------------------------------
// 7b. A small wonder: two "together stones". If each traveler stands on
// one stone at the same time, a big tree grows. One person alone can't
// do it. (More wonders on other continents are planned.)
// ---------------------------------------------------------------------

const STONES = [fromLatLon(54, 4), fromLatLon(54, 18)];
const TREE_AT = fromLatLon(56.5, 11);
const STONE_REACH = 0.5;  // how close counts as "standing on it"
const WONDER_HOLD = 1.2;  // both must stand there this long (seconds)

const wonder = { done: false, hold: 0, grownAt: -1, stoneMeshes: [], tree: null };

function buildWonder() {
  STONES.forEach((dir) => {
    const g = new THREE.Group();
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 7),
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
  const m = new THREE.Matrix4(); placeOnSurface(m, TREE_AT, -0.05, 1, 0.6);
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

const FAR_FOR_FLIGHT = 10;   // only when this far apart (world units; the planet is ~31 around half)
const ANSWER_TIME = 10;      // seconds to answer a call
const FLIGHT_TIME = 1.6;     // seconds in the air
const FLIGHT_REST = 45;      // seconds before you can fly again
const offer = { to: -1, until: 0 }; // who may fly now, and until when

const rings = [];
const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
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
    const cand = to.dir.clone().applyAxisAngle(new THREE.Vector3().crossVectors(to.dir, side).normalize(), 0.9 / R).normalize();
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
    // Online, only show the friend's arrow (you always know where you are).
    if (net.mode !== "local" && i === net.me) { el.hidden = true; return; }
    const p = t.body.position.clone().addScaledVector(t.dir, 0.5);
    // Hidden by the planet? Check if the line from the camera hits the ground first.
    const o = camera.position, d = p.clone().sub(o), L = d.length(); d.divideScalar(L);
    const bb = o.dot(d), cc = o.lengthSq() - (R * 0.97) ** 2, disc = bb * bb - cc;
    const hidden = disc > 0 && -bb - Math.sqrt(disc) > 0 && -bb - Math.sqrt(disc) < L - 0.3;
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
// 8. Camera: whole earth (far) <-> close view (near)
// ---------------------------------------------------------------------

const viewBtn = document.getElementById("viewBtn");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const cam = {
  near: false,
  blend: 0,                       // 0 = far, 1 = near (animated)
  focus: travelers[0].dir.clone(),// where the camera looks
  north: new THREE.Vector3(0, 1, 0), // a stable "up" on the ground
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
  if (net.mode !== "local" && distOnPlanet(a.dir, b.dir) > 9) target = travelers[net.me].dir.clone();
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
  const sep = Math.min(distOnPlanet(a.dir, b.dir), net.mode !== "local" ? 9 : 99);
  const d = 7 + Math.min(sep, 14) * 0.7;
  const ground = cam.focus.clone().multiplyScalar(R + 0.4);
  const nearPos = ground.clone().addScaledVector(cam.focus, d * 0.62).addScaledVector(cam.north, -d * 0.85);
  const nearLook = ground.clone().addScaledVector(cam.north, 1.6);

  camera.position.lerpVectors(farPos, nearPos, s);
  camera.up.copy(cam.north).lerp(cam.focus, s).normalize();
  camera.lookAt(farLook.lerp(nearLook, s));
  camera.updateMatrixWorld();
  camRight.setFromMatrixColumn(camera.matrixWorld, 0);
  camUp.setFromMatrixColumn(camera.matrixWorld, 1);

  cloudMat.opacity = 1 - s; // clouds fade away in the close view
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
  const notes = SCALES[biome] || SCALES.green;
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
  clouds.rotation.y += dt * 0.01;
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// For testing in the browser console.
window.calm = { travelers, flowers, cam, sound, toggleView, net, addFlower, startOver, toast: null,
  wonder, triggerWonder, callOut, callKey, offer };
