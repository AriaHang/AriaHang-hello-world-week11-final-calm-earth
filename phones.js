// Calm Earth — play with phones (v2)
// The laptop shows two QR codes. A friend scans one with a phone camera.
// The phone opens controller.html and becomes a joystick for that traveler.
//
// How it connects: PeerJS (a free public service, 0.peerjs.com) helps the
// laptop and phone find each other. After that, joystick moves go straight
// from phone to laptop (WebRTC). Only joystick numbers are sent: no names,
// no accounts. Nothing connects until someone presses "Play with phones".

/* global Peer, qrcode, calm */

// The online address of this game (GitHub Pages). Phones need this address,
// because a phone can't open a file on the laptop.
const ONLINE_URL = "https://ariahang.github.io/AriaHang-hello-world-week11-final-calm-earth/";

const joinBtn = document.getElementById("joinBtn");
const joinPanel = document.getElementById("joinPanel");
const joinStatus = document.getElementById("joinStatus");
const toastEl = document.getElementById("toast");
let peer = null;

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove("show"), 3500);
}

function controllerUrl(hostId, player) {
  const base = location.protocol === "https:" ? location.href.replace(/[^/]*([?#].*)?$/, "") : ONLINE_URL;
  return `${base}controller.html?host=${encodeURIComponent(hostId)}&p=${player}`;
}

function drawQr(el, text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  el.setAttribute("title", text);
}

function openPanel() {
  joinPanel.hidden = false;
  joinBtn.setAttribute("aria-expanded", "true");
  if (peer) return; // already set up
  if (typeof Peer === "undefined") { joinStatus.textContent = "Could not load the phone tool. Check the internet and reload."; return; }
  joinStatus.textContent = "Getting ready…";
  const id = "calm-earth-" + Math.random().toString(36).slice(2, 8);
  peer = new Peer(id);
  peer.on("open", (hostId) => {
    drawQr(document.getElementById("qr1"), controllerUrl(hostId, 1));
    drawQr(document.getElementById("qr2"), controllerUrl(hostId, 2));
    joinStatus.textContent = "Scan a code to join.";
  });
  peer.on("connection", (conn) => {
    conn.on("data", (msg) => onPhoneMessage(conn, msg));
    conn.on("close", () => {
      if (conn.player) toast(`Traveler ${conn.player}'s phone left. The keyboard still works.`);
    });
  });
  peer.on("error", (err) => {
    joinStatus.textContent = "Phones could not connect (" + err.type + "). Try again, or use the keyboard.";
    peer = null;
  });
}

function onPhoneMessage(conn, msg) {
  if (!msg || typeof msg !== "object") return; // ignore anything strange
  const p = msg.p === 1 || msg.p === 2 ? msg.p : null;
  if (!p) return;
  const t = calm.travelers[p - 1];
  if (msg.type === "hello") {
    conn.player = p;
    conn.send({ type: "welcome", p });
    toast(`Traveler ${p} joined with a phone.`);
    joinPanel.hidden = true;
    joinBtn.setAttribute("aria-expanded", "false");
  } else if (msg.type === "move") {
    const x = Math.max(-1, Math.min(1, Number(msg.x) || 0));
    const y = Math.max(-1, Math.min(1, Number(msg.y) || 0));
    t.input = { x, y, time: performance.now() }; // used in walk() in world.js
  } else if (msg.type === "view") {
    calm.toggleView();
  }
}

joinBtn.addEventListener("click", () => (joinPanel.hidden ? openPanel() : (joinPanel.hidden = true)));
document.getElementById("joinClose").addEventListener("click", () => {
  joinPanel.hidden = true;
  joinBtn.setAttribute("aria-expanded", "false");
  joinBtn.focus();
});
