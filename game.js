// Calm Earth — prototype
// Step 1: draw a placeholder scene and two players. Nothing moves yet.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;   // 960
const H = canvas.height;  // 600

// All the things that can change live in one "state" object.
// Later steps will update this state every frame.
const state = {
  players: [
    { name: "1", x: 380, y: 330, color: "#3d6f8f" }, // player 1: blue
    { name: "2", x: 580, y: 330, color: "#b0556a" }, // player 2: rose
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

function draw() {
  drawScene();
  state.players.forEach(drawPlayer);
}

// The game loop: draw again and again, about 60 times a second.
// For now nothing changes, but later steps add an update() here.
function loop() {
  draw();
  requestAnimationFrame(loop);
}
loop();
