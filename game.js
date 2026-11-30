// Calm Earth — prototype
// Step 1: draw a placeholder scene and two players.
// Step 2: both players can move with the keyboard.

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
};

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

function update(dt) {
  state.players.forEach((p) => movePlayer(p, dt));
}

// TEST ONLY: show which keys the computer thinks are held.
// Used to check "ghosting": some keyboards drop keys when many are held.
function drawKeyTest() {
  ctx.fillStyle = "rgba(47, 59, 57, 0.55)";
  ctx.font = "14px Georgia, serif";
  ctx.textAlign = "right";
  ctx.fillText("test, keys held: " + ([...held].join(" ") || "none"), W - 20, 28);
  ctx.textAlign = "left";
}

function draw() {
  drawScene();
  state.players.forEach(drawPlayer);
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
