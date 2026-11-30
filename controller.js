// Calm Earth — phone joystick (v2)
// Opened from a QR code: controller.html?host=<laptop id>&p=<1 or 2>
// Drag the circle to walk. Moves are sent to the laptop about 20 times a second.

/* global Peer */

const params = new URLSearchParams(location.search);
const hostId = params.get("host");
const player = params.get("p") === "1" ? 1 : 2;
const COLORS = { 1: "#3d6f8f", 2: "#b0556a" };
document.documentElement.style.setProperty("--me", COLORS[player]);
document.getElementById("title").textContent = `Traveler ${player}`;
const statusEl = document.getElementById("status");

let conn = null;
let stick = { x: 0, y: 0 };

if (!hostId) {
  statusEl.textContent = "This page needs a QR code from the game. Scan it again.";
} else {
  const peer = new Peer();
  peer.on("open", () => {
    conn = peer.connect(hostId, { reliable: false });
    conn.on("open", () => conn.send({ type: "hello", p: player }));
    conn.on("data", (msg) => {
      if (msg && msg.type === "welcome") statusEl.textContent = "Connected. Drag the circle to walk.";
    });
    conn.on("close", () => { statusEl.textContent = "The game closed the connection. Scan the code again."; conn = null; });
  });
  peer.on("error", (err) => {
    statusEl.textContent = "Could not connect (" + err.type + "). Check the internet, then scan again.";
  });
}

// Joystick: works with touch and mouse.
const pad = document.getElementById("pad");
const knob = document.getElementById("knob");
let activeId = null;

function setStick(clientX, clientY) {
  const r = pad.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width / 2 - r.width * 0.17;
  let dx = clientX - cx, dy = clientY - cy;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx *= max / len; dy *= max / len; }
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
  stick = { x: dx / max, y: -dy / max }; // up on the screen = walk "up"
}
function release() {
  activeId = null;
  stick = { x: 0, y: 0 };
  knob.style.transform = "";
  send();
}
pad.addEventListener("pointerdown", (e) => { activeId = e.pointerId; pad.setPointerCapture(e.pointerId); setStick(e.clientX, e.clientY); });
pad.addEventListener("pointermove", (e) => { if (e.pointerId === activeId) setStick(e.clientX, e.clientY); });
pad.addEventListener("pointerup", release);
pad.addEventListener("pointercancel", release);

function send() {
  if (conn && conn.open) conn.send({ type: "move", p: player, x: stick.x, y: stick.y });
}
setInterval(() => { if (activeId !== null) send(); }, 50);

document.getElementById("viewBtn").addEventListener("click", () => {
  if (conn && conn.open) conn.send({ type: "view", p: player });
});
