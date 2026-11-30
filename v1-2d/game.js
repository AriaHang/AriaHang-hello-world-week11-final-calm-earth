// Calm Earth — prototype
// Step 1: draw a placeholder scene and two players.
// Step 2: both players can move with the keyboard.
// Step 3: when both walk close together, flowers grow between them.
// Step 4: gentle hints when players are too far apart or only one walks; R to start over.
// Step 5: a soft note plays when a flower grows; M turns sound on/off.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;   // 960
const H = canvas.height;  // 600

// All the things that can change live in one "state" object.
// Later steps will update this state every frame.
const state = {
  players: [
    { name: "1", x: 380, y: 330, color: "#3d6f8f",   // player 1: blue
      keys: { up: "KeyW", down: "KeyS", left: "KeyA", right: "KeyD" } },
    { name: "2", x: 580, y: 330, color: "#b0556a",   // player 2: rose
      keys: { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" } },
  ],
  flowers: [], // Step 3: every flower that has grown. They stay forever.
};
// Step 4: remember where players start, for "start over".
const START = state.players.map((p) => ({ x: p.x, y: p.y }));

// PLACEHOLDER art: simple shapes. Hand-drawn art will replace this.
function drawScene() {
  // sky
  ctx.fillStyle = "#c9d8de";
  ctx.fillRect(0, 0, W, H);
  // far hill
  ctx.fillStyle = "#a9c2a4";
  ctx.beginPath();
  ctx.ellipse(W * 0.3, H * 0.62, W * 0.55, H * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // meadow
  ctx.fillStyle = "#8fb08a";
  ctx.fillRect(0, H * 0.45, W, H * 0.55);
  // placeholder label, so nobody thinks this is final art
  ctx.fillStyle = "rgba(47, 59, 57, 0.55)";
  ctx.font = "16px Georgia, serif";
  ctx.fillText("placeholder scene", 20, H - 20);
}

// A player is a small round traveler with a number under it.
// Number + color, so players are not told apart by color alone.
function drawPlayer(p) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.12)"; // shadow
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 18, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p.color; // body
  ctx.beginPath();
  ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2f3b39"; // label
  ctx.font = "bold 16px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(p.name, p.x, p.y + 42);
  ctx.textAlign = "left";
}

// ---------- Step 2: keyboard input ----------

// The keys being held right now. Two players can hold keys at the same time.
const held = new Set();
const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD",
                   "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

window.addEventListener("keydown", (e) => {
  if (e.code === "KeyR" && !e.repeat) startOver(); // Step 4
  if (e.code === "KeyM" && !e.repeat) sound.on = !sound.on; // Step 5
  startSound(); // Step 5: browsers only allow sound after a key press
  if (GAME_KEYS.includes(e.code)) {
    held.add(e.code);
    e.preventDefault(); // stop arrow keys from scrolling the page
  }
});
window.addEventListener("keyup", (e) => held.delete(e.code));
// Edge case: if the window loses focus while a key is down, we never get
// the keyup, and the player would walk forever. So forget all keys.
window.addEventListener("blur", () => held.clear());

const SPEED = 140;   // pixels per second: slow, calm walking
const MARGIN = 20;   // players can't walk out of the picture

function movePlayer(p, dt) {
  let dx = 0, dy = 0;
  if (held.has(p.keys.left))  dx -= 1;
  if (held.has(p.keys.right)) dx += 1;
  if (held.has(p.keys.up))    dy -= 1;
  if (held.has(p.keys.down))  dy += 1;
  // Walking diagonally should not be faster than walking straight.
  if (dx !== 0 && dy !== 0) { dx *= Math.SQRT1_2; dy *= Math.SQRT1_2; }
  p.x += dx * SPEED * dt;
  p.y += dy * SPEED * dt;
  // Keep players on the meadow, inside the picture.
  p.x = Math.min(Math.max(p.x, MARGIN), W - MARGIN);
  p.y = Math.min(Math.max(p.y, H * 0.45 + MARGIN), H - MARGIN - 30);
}

// ---------- Step 3: walk together, grow flowers ----------

const TOGETHER_DIST = 140; // closer than this = "together" (about 4 bodies)
const STEP_DIST = 16;      // a new flower every 16 px you walk together
const GROW_TIME = 1.0;     // seconds for a flower to fully open
const MAX_FLOWERS = 2000;  // edge case: walking forever won't slow the page
const PETALS = ["#f3d36b", "#f2a7b8", "#c9b6e8", "#ffffff", "#f6b07a"];

let lastSpawn = null; // where the last flower grew (middle point)
let clock = 0;        // seconds since the page opened

// ---------- Step 5: sound (made in code, no audio files) ----------

const sound = { ctx: null, on: true, lastNote: 0 };
// A pentatonic scale (C D E G A): any notes together sound gentle.
const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

function startSound() {
  if (!sound.ctx) sound.ctx = new (window.AudioContext || window.webkitAudioContext)();
}

// One soft "pling": a sine tone that fades out over about 1 second.
function playNote() {
  if (!sound.on || !sound.ctx) return;
  const now = sound.ctx.currentTime;
  if (now - sound.lastNote < 0.12) return; // not too many notes at once
  sound.lastNote = now;
  const osc = sound.ctx.createOscillator();
  const vol = sound.ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = NOTES[Math.floor(Math.random() * NOTES.length)];
  vol.gain.setValueAtTime(0.0001, now);
  vol.gain.exponentialRampToValueAtTime(0.08, now + 0.02); // quiet
  vol.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
  osc.connect(vol).connect(sound.ctx.destination);
  osc.start(now);
  osc.stop(now + 1.05);
}

function isTogether(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) < TOGETHER_DIST;
}

function growFlowers() {
  const [a, b] = state.players;
  // "Together" means close AND both walking. If one stands still,
  // nothing grows: it has to be something you do together.
  if (!isTogether(a, b) || !a.moving || !b.moving) {
    lastSpawn = null;
    return;
  }
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (lastSpawn && Math.hypot(mid.x - lastSpawn.x, mid.y - lastSpawn.y) < STEP_DIST) return;
  lastSpawn = mid;
  // One or two flowers near the middle point, a little random so it looks natural.
  const count = 1 + (Math.random() < 0.5 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    state.flowers.push({
      x: mid.x + (Math.random() - 0.5) * 40,
      y: mid.y + (Math.random() - 0.5) * 24 + 10,
      size: 4 + Math.random() * 3,
      color: PETALS[Math.floor(Math.random() * PETALS.length)],
      born: clock,
    });
  }
  if (state.flowers.length > MAX_FLOWERS) state.flowers.splice(0, count);
  playNote(); // Step 5
}

function update(dt) {
  clock += dt;
  state.players.forEach((p) => {
    const ox = p.x, oy = p.y;
    movePlayer(p, dt);
    p.moving = Math.hypot(p.x - ox, p.y - oy) > 0.01; // did this player move this frame?
  });
  growFlowers();
  updateHint(dt);
}

// ---------- Step 4: hints and start over ----------

const HINT_DELAY = 2.5; // seconds of "walking but nothing grows" before a hint
const hint = { text: "", wait: 0, alpha: 0 };
let flowersBefore = 0;

// If someone is walking but no flowers grow for a while, the players
// probably don't know the rule yet. Then we explain what is missing.
function updateHint(dt) {
  const [a, b] = state.players;
  const grew = state.flowers.length !== flowersBefore;
  flowersBefore = state.flowers.length;
  const someoneWalks = a.moving || b.moving;

  if (grew || !someoneWalks) hint.wait = 0; // it works, or nobody is trying
  else hint.wait += dt;

  if (hint.wait > HINT_DELAY) {
    hint.text = isTogether(a, b)
      ? "Flowers grow when you both walk."        // close, but one stands still
      : "Walk closer to each other to grow flowers.";
  }
  // Fade in when needed; fade out slowly once flowers grow or people stop.
  const show = hint.wait > HINT_DELAY;
  hint.alpha += show ? dt * 1.5 : -dt * 0.6;
  hint.alpha = Math.min(Math.max(hint.alpha, 0), 1);
}

function drawHint() {
  if (hint.alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = hint.alpha;
  ctx.font = "20px Georgia, serif";
  ctx.textAlign = "center";
  const w = ctx.measureText(hint.text).width + 40;
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - w / 2, H - 86, w, 40, 20);
  ctx.fill();
  ctx.fillStyle = "#2f3b39";
  ctx.fillText(hint.text, W / 2, H - 59);
  ctx.restore();
}

// R: clear the flowers and put players back, for the next pair of testers.
function startOver() {
  state.flowers = [];
  state.players.forEach((p, i) => { p.x = START[i].x; p.y = START[i].y; });
  lastSpawn = null;
  hint.wait = 0; hint.alpha = 0; flowersBefore = 0;
}

// A flower: five round petals and a center. It grows from 0 to full size.
function drawFlower(f) {
  const t = Math.min((clock - f.born) / GROW_TIME, 1);
  const grow = 1 - Math.pow(1 - t, 3); // ease out: fast at first, then gentle
  const r = f.size * grow;
  if (r <= 0) return;
  ctx.fillStyle = f.color;
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(ang) * r, f.y + Math.sin(ang) * r, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#e0a63a";
  ctx.beginPath();
  ctx.arc(f.x, f.y, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

// When the two are close enough, show a soft dotted line between them,
// so players can see the rule: "we are together now".
function drawTogetherLine() {
  const [a, b] = state.players;
  if (!isTogether(a, b)) return;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

// TEST ONLY: show which keys the computer thinks are held.
// Used to check "ghosting": some keyboards drop keys when many are held.
function drawKeyTest() {
  ctx.fillStyle = "rgba(47, 59, 57, 0.55)";
  ctx.font = "14px Georgia, serif";
  ctx.fillText("sound " + (sound.on ? "on" : "off") + " (M)", 20, 28); // Step 5
  ctx.textAlign = "right";
  ctx.fillText("test, keys held: " + ([...held].join(" ") || "none"), W - 20, 28);
  ctx.textAlign = "left";
}

function draw() {
  drawScene();
  state.flowers.forEach(drawFlower);
  drawTogetherLine();
  state.players.forEach(drawPlayer);
  drawHint();
  drawKeyTest();
}

// The game loop: about 60 times a second, update the state, then draw it.
// dt = seconds since the last frame, so speed is the same on fast and
// slow computers. It is capped so players don't jump after a pause.
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
