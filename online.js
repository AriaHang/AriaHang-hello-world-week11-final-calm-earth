// Calm Earth — play with a friend online (v2)
// You press "Play with a friend" and send the link (or show the QR code).
// Your friend opens it on their own computer or phone. Both of you see the
// same earth, each on your own screen, and each moves your own traveler.
//
// How it connects: PeerJS (a free public service, 0.peerjs.com) helps the two
// devices find each other. After that, data goes straight between them
// (WebRTC). We only send: where each traveler is, new flowers, and "start
// over". No names, no accounts. Nothing connects until someone presses
// "Play with a friend" or opens an invite link.
//
// Roles: the person who invites is the "host" (traveler 1). The host decides
// when flowers grow and sends them to the "guest" (traveler 2).

/* global Peer, qrcode, calm */

// The online address of this game (GitHub Pages), for invites made from a
// file on the laptop. Friends always need the online address.
const ONLINE_URL = "https://ariahang.github.io/AriaHang-hello-world-week11-final-calm-earth/";
const SEND_EVERY = 66; // ms between position updates (about 15 per second)

const $ = (id) => document.getElementById(id);
const joinBtn = $("joinBtn"), joinPanel = $("joinPanel"), joinStatus = $("joinStatus");
const toastEl = $("toast"), whoEl = $("whoami");
let peer = null, conn = null;

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add("show");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove("show"), 4000);
}
// Dec 14: "ok" once connected. On a phone the line hides then (the 1 / 2 by the chat bar says
// who you are), but while connecting or after an error it shows, so nobody plays alone without knowing.
function setWho(text) { whoEl.hidden = !text; whoEl.textContent = text; whoEl.classList.toggle("ok", /^You are traveler/.test(text)); }

// ---------- messages: check everything that comes in ----------

function vec3(a) { // a safe [x, y, z] from the network, or null
  if (!Array.isArray(a) || a.length !== 3) return null;
  const v = a.map(Number);
  if (v.some((n) => !Number.isFinite(n))) return null;
  const len = Math.hypot(v[0], v[1], v[2]);
  return len > 0.001 ? v.map((n) => n / len) : null;
}
const COLOR = /^#[0-9a-f]{6}$/i;

let lastHeard = 0; // when we last heard anything from the friend

function onMessage(msg) {
  if (!msg || typeof msg !== "object") return;
  lastHeard = performance.now();
  const other = calm.travelers[calm.net.me === 0 ? 1 : 0];
  if (msg.type === "pos") {
    const d = vec3(msg.dir); if (!d) return;
    other.target = other.target || other.dir.clone();
    other.target.fromArray(d);
    const f = vec3(msg.face);
    other.targetFace = f ? other.dir.clone().fromArray(f) : null;
    other.remoteMoving = !!msg.moving;
    other.trying = !!msg.trying;
    other.lift = Number.isFinite(msg.lift) ? Math.min(Math.max(msg.lift, 0), 5) : 0; // the friend flying: how high
    const jumping = msg.jump === 1; // Dec 13: the friend jumps (not a flight): arms up, no rolling ball
    other.remoteJump = jumping;
    if (typeof msg.hat === "string" && msg.hat !== other.hatId) calm.wear(calm.net.me === 0 ? 1 : 0, msg.hat); // wear() checks the name
    if (typeof msg.extra === "string" && msg.extra !== other.extraId) calm.setExtra(calm.net.me === 0 ? 1 : 0, msg.extra); // Dec 13: scarf, beads... (setExtra() checks the name)
    if (typeof msg.look === "string" && msg.look !== calm.lookCode(other.look)) { // the friend's hair, skin and coat (setLook() checks the numbers)
      const [hair, hairColor, skin, coat] = msg.look.split(",").map(Number);
      calm.setLook(calm.net.me === 0 ? 1 : 0, { hair, hairColor, skin, coat });
    } // holds a walk key (stands up from sitting, even at the water's edge)
    other.lastHeard = performance.now();
    // rowing direction (for the host's boat)
    if (Array.isArray(msg.row) && msg.row.length === 3 && msg.row.every(Number.isFinite)) {
      const v = other.dir.clone().fromArray(msg.row);
      other.row = v.length() > 1.5 ? v.normalize() : v; other.rowTime = performance.now();
    }
    // the host's boat position (guest only)
    if (calm.net.mode === "guest" && Array.isArray(msg.boat) && msg.boat.length === 8 && msg.boat.every(Number.isFinite)) {
      const b = calm.boats[msg.boat[0]], d = vec3(msg.boat.slice(1, 4)), f = vec3(msg.boat.slice(4, 7));
      if (b && d && f) { b.target = (b.target || b.dir.clone()).fromArray(d); b.targetFace = (b.targetFace || b.face.clone()).fromArray(f); b.targetSpeed = Math.max(0, Math.min(2, msg.boat[7])); }
    }
    if (Array.isArray(msg.room) && (msg.room.length === 3 || msg.room.length === 4) && msg.room.every(Number.isFinite)) {
      const oi = calm.net.me === 0 ? 1 : 0;
      other.roomTarget = (other.roomTarget || calm.room.pos[oi].clone()).set(
        Math.max(-2, Math.min(2, msg.room[0])), Math.max(-2, Math.min(2, msg.room[1])));
      calm.room.face[oi] = msg.room[2];
      const seat = msg.room.length === 4 ? Math.round(msg.room[3]) : -1; // Dec 13: sitting or lying (an index in room.seats, or -1)
      if (calm.room.seated) calm.room.seated[oi] = calm.room.seats && seat >= 0 && seat < calm.room.seats.length ? seat : -1;
    }
  } else if (msg.type === "flower" && calm.net.mode === "guest") {
    addSafeFlower(msg.f, false);
  } else if (msg.type === "sync" && calm.net.mode === "guest") {
    calm.startOver(true);
    if (msg.wonder) calm.triggerWonder(true);
    if (msg.time) { const off = Number(msg.time.offset), rate = Number(msg.time.rate); if (Number.isFinite(off) && Math.abs(off) < 3.2e10 && [0, 3600].includes(rate)) calm.setTime(off, rate); }
    (Array.isArray(msg.flowers) ? msg.flowers.slice(0, 700) : []).forEach((f) => addSafeFlower(f, true));
  } else if (msg.type === "reset") {
    calm.startOver(true);
    toast("Your friend started over.");
  } else if (msg.type === "hello" && calm.net.mode === "host") {
    sendSync();
  } else if (msg.type === "reset-request" && calm.net.mode === "host") {
    calm.startOver(); // host resets and tells the guest
    toast("Your friend started over.");
  } else if (msg.type === "enter") {
    const i = Number(msg.house);
    if (Number.isInteger(i) && i >= 0 && i < calm.doors.length) calm.enterRoom(i, true);
  } else if (msg.type === "exit") {
    calm.leaveRoom(true);
  } else if (msg.type === "chest") { // Dec 13: the friend opened the chest with you
    calm.openChest(true);
  } else if (msg.type === "rest") {
    calm.restTogether(true);
  } else if (msg.type === "board") {
    const i = Number(msg.boat);
    if (Number.isInteger(i) && i >= 0 && i < calm.boats.length) calm.getOn(i, true);
  } else if (msg.type === "unboard") {
    const i = Number(msg.boat), spots = Array.isArray(msg.spots) ? msg.spots.map(vec3) : [];
    if (Number.isInteger(i) && i >= 0 && i < calm.boats.length && spots.length === 2 && spots.every(Boolean)) {
      const sp = spots.map((a) => calm.travelers[0].dir.clone().fromArray(a));
      calm.getOff(i, sp[0], true, sp);
    }
  } else if (msg.type === "time") {
    const off = Number(msg.offset), rate = Number(msg.rate);
    if (Number.isFinite(off) && Math.abs(off) < 3.2e10 && [0, 3600].includes(rate)) calm.setTime(off, rate);
  } else if (msg.type === "say") {
    // the friend's chat message: plain text only, cut to 60 letters, at most 4 in 3 seconds
    const now = performance.now();
    sayTimes = sayTimes.filter((x) => now - x < 3000);
    if (typeof msg.text === "string" && sayTimes.length < 4) { sayTimes.push(now); calm.chat(calm.net.me === 0 ? 1 : 0, msg.text, true); }
  } else if (msg.type === "fish") {
    // the friend fishes: show their rod and float; "got" shows the fish (and adds an album page here too)
    const who = calm.net.me === 0 ? 1 : 0, t = calm.travelers[who];
    if (msg.s === "cast" && !t.fishing) { const spot = calm.fishSpot(t); if (spot) calm.startFishing(who, spot); }
    else if (msg.s === "got" && t.fishing && typeof msg.k === "string") calm.catchFish(who, msg.k, true, Number(msg.z) || 0);
    else if (msg.s === "stop") calm.stopFishing(who, true);
  } else if (msg.type === "act") {
    const k = Number(msg.k);
    if ([0, 1, 2, 3].includes(k)) calm.act(calm.net.me === 0 ? 1 : 0, k, true); // the friend's action
  } else if (msg.type === "emote") {
    const k = Number(msg.k);
    if ([0, 1, 2].includes(k)) calm.emote(calm.net.me === 0 ? 1 : 0, k, true); // the friend's emote
  } else if (msg.type === "pet") {
    const i = Number(msg.i);
    if (Number.isInteger(i) && i >= 0 && i < calm.animalCount) calm.petAnimal(i, calm.net.me === 0 ? 1 : 0, true); // the friend said hello to an animal
  } else if (msg.type === "call") {
    calm.callOut(calm.net.me === 0 ? 1 : 0, true); // the friend called
  } else if (msg.type === "wonder" && calm.net.mode === "guest") {
    calm.triggerWonder(false);
  } else if (msg.type === "full") {
    joinStatus.textContent = "This game already has two travelers.";
    toast("This game already has two travelers.");
  }
}
function addSafeFlower(f, instant) {
  if (!f) return;
  const d = vec3(f.dir); if (!d) return;
  const size = Math.min(Math.max(Number(f.size) || 1, 0.5), 1.6);
  const color = COLOR.test(f.color) ? f.color : "#ffffff";
  const biome = ["meadow", "forest", "taiga", "jungle", "savanna", "desert", "snow", "mountain", "tundra", "grassland", "mediterranean", "wetland"].includes(f.biome) ? f.biome : "meadow";
  calm.addFlower({ dir: d, size, color, biome }, instant);
}

function send(msg) { if (conn && conn.open) conn.send(msg); }

// Send my traveler's position regularly.
setInterval(() => {
  if (calm.net.mode === "local") return;
  const me = calm.travelers[calm.net.me];
  const r = calm.room.active ? calm.room.pos[calm.net.me] : null;
  const bi = me.boat != null ? me.boat : -1, b = bi >= 0 ? calm.boats[bi] : null;
  send({ type: "pos", dir: me.dir.toArray(), face: me.face.toArray(), moving: me.moving, trying: !!me.trying, hat: me.hatId, extra: me.extraId || "", lift: +(me.lift || 0).toFixed(2), jump: me.jump ? 1 : 0, look: calm.lookCode(me.look),
         row: me.row ? me.row.toArray() : null,
         boat: b && calm.net.mode === "host" ? [bi, ...b.dir.toArray(), ...b.face.toArray(), b.speed] : null,
         room: r ? [r.x, r.y, calm.room.face[calm.net.me], calm.room.seated ? calm.room.seated[calm.net.me] : -1] : null });
}, SEND_EVERY);

// world.js calls these when something happens here.
calm.onFlower = (f) => send({ type: "flower", f });
calm.onReset = () => send({ type: "reset" });
calm.onResetRequest = () => send({ type: "reset-request" });
calm.onCall = () => send({ type: "call" });
calm.onPet = (i) => send({ type: "pet", i });
calm.onEmote = (k) => send({ type: "emote", k });
calm.onAct = (k) => send({ type: "act", k });
calm.onFish = (s, k, z) => send({ type: "fish", s, k, z }); // z: the size in cm, so both cards match
calm.onSay = (text) => send({ type: "say", text });
calm.onBoard = (boat) => send({ type: "board", boat });
calm.onUnboard = (boat, spots) => send({ type: "unboard", boat, spots });
calm.onTime = (offset, rate) => send({ type: "time", offset, rate });
calm.onEnter = (house) => send({ type: "enter", house });
calm.onExit = () => send({ type: "exit" });
calm.onRest = () => send({ type: "rest" });
calm.onChest = () => send({ type: "chest" });
calm.onWonder = () => send({ type: "wonder" });

function wire(c) {
  conn = c;
  lastHeard = performance.now();
  c.on("data", onMessage);
  c.on("close", () => lost());
}

// Edge case: if a friend's laptop sleeps or the Wi-Fi drops, "close" may
// never arrive. So if we hear nothing for 6 seconds, we treat it as gone.
setInterval(() => {
  if (conn && performance.now() - lastHeard > 6000) lost();
}, 1000);

function lost() {
  if (!conn) return;
  const c = conn;
  conn = null; // set first, so closing below can't call lost() again
  try { c.close(); } catch (e) { /* already closed */ }
  const wasGuest = calm.net.mode === "guest";
  if (!wasGuest) {
    calm.net.mode = "local"; // host goes back to same-screen play
    calm.travelers[1].target = null;
    setWho("");
  }
  toast(wasGuest ? "Lost the connection to your friend. Open the link again to rejoin."
                 : "Your friend left. Traveler 2 is back on the arrow keys.");
}

// Everything a friend needs to see the same earth: flowers, the tree, the time.
function sendSync() {
  send({ type: "sync", wonder: calm.wonder.done, time: { offset: calm.timeState.offset, rate: calm.timeState.rate },
    flowers: calm.flowers.map((f) => ({ dir: f.dir.toArray(), size: f.size, color: f.color, biome: "meadow" })) });
}

// ---------- host: invite a friend ----------

function inviteUrl(id) {
  const base = location.protocol === "https:" ? location.href.split(/[?#]/)[0] : ONLINE_URL;
  return `${base}?join=${encodeURIComponent(id)}`;
}
function drawQr(el, text) {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}

function openPanel() {
  joinPanel.hidden = false;
  joinBtn.setAttribute("aria-expanded", "true");
  if (peer) return;
  if (typeof Peer === "undefined") { joinStatus.textContent = "Could not load the online tool. Check the internet and reload."; return; }
  joinStatus.textContent = "Getting ready…";
  peer = new Peer("calm-earth-" + Math.random().toString(36).slice(2, 8));
  peer.on("open", (id) => {
    const url = inviteUrl(id);
    $("inviteLink").value = url;
    drawQr($("qr"), url);
    joinStatus.textContent = "Waiting for your friend…";
  });
  peer.on("connection", (c) => {
    if (conn) { c.on("open", () => { c.send({ type: "full" }); setTimeout(() => c.close(), 500); }); return; }
    c.on("open", () => {
      wire(c);
      calm.net.mode = "host"; calm.net.me = 0;
      // Send everything that already grew, so the friend sees the same earth.
      sendSync();
      setWho("You are traveler 1. Your friend is traveler 2.");
      toast("Your friend joined!");
      closePanel();
    });
  });
  peer.on("error", (err) => {
    joinStatus.textContent = "Could not go online (" + err.type + "). You can still play on this computer.";
    peer = null;
  });
}
function closePanel() {
  joinPanel.hidden = true;
  joinBtn.setAttribute("aria-expanded", "false");
}
joinBtn.addEventListener("click", () => (joinPanel.hidden ? (closePanelsBut("joinPanel"), openPanel()) : closePanel()));
$("copyBtn").addEventListener("click", async () => {
  const input = $("inviteLink");
  try { await navigator.clipboard.writeText(input.value); } catch (e) { input.select(); document.execCommand("copy"); }
  $("copyBtn").textContent = "Copied";
  setTimeout(() => ($("copyBtn").textContent = "Copy link"), 1500);
});

// ---------- guest: opened an invite link ----------

const joinId = new URLSearchParams(location.search).get("join");
if (joinId) {
  calm.net.mode = "guest"; calm.net.me = 1;
  joinBtn.hidden = true;
  setWho("Connecting to your friend…");
  if (typeof Peer === "undefined") {
    setWho("Could not load the online tool. Check the internet and reload.");
  } else {
    peer = new Peer();
    // Dec 14 (my test with a friend: we did not see each other): if the link works but the two
    // devices cannot reach each other directly, say so instead of "Connecting…" forever.
    const slow = setTimeout(() => {
      if (whoEl.textContent.startsWith("Connecting")) // still waiting (a clearer error, if any, stays)
        setWho("Could not reach your friend. Their page must stay open; some Wi-Fi and in-app browsers block this. Try another Wi-Fi or mobile data, or open the link in Safari / Chrome.");
    }, 15000);
    peer.on("open", () => {
      const c = peer.connect(joinId, { reliable: true });
      c.on("open", () => {
        clearTimeout(slow);
        wire(c);
        send({ type: "hello" }); // ask the host for the flowers, tree and time (in case the first sync was missed)
        setWho("You are traveler 2. Your friend is traveler 1."); toast("You joined your friend!");
      });
    });
    peer.on("error", (err) => {
      setWho(err.type === "peer-unavailable"
        ? "This invite is not open anymore. Ask your friend for a new link."
        : "Could not connect (" + err.type + "). Check the internet and open the link again.");
    });
  }
}

// ---------- touch joystick (phones and tablets) ----------

if (window.matchMedia("(pointer: coarse)").matches) {
  const stick = $("stick"), knob = $("knob");
  stick.hidden = false;
  const callBtn = $("callBtn");
  callBtn.hidden = false;
  callBtn.addEventListener("click", () => { calm.callKey(calm.net.mode === "local" ? 0 : calm.net.me); callBtn.blur(); });
  const jumpBtn = $("jumpBtn"); // Dec 13: a real jump
  jumpBtn.hidden = false;
  jumpBtn.addEventListener("click", () => { calm.jumpKey(calm.net.mode === "local" ? 0 : calm.net.me); jumpBtn.blur(); }); // blur: a tapped button kept the dark "pressed" look
  let active = null;
  const me = () => calm.travelers[calm.net.mode === "local" ? 0 : calm.net.me];
  function move(e) {
    const r = stick.getBoundingClientRect();
    const max = r.width / 2 - 20;
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    me().input = { x: dx / max, y: -dy / max, time: performance.now() };
  }
  stick.addEventListener("pointerdown", (e) => { active = e.pointerId; stick.setPointerCapture(e.pointerId); move(e); e.stopPropagation(); });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === active) move(e); });
  const end = () => { active = null; knob.style.transform = ""; me().input = null; };
  stick.addEventListener("pointerup", end);
  stick.addEventListener("pointercancel", end);
  // keep the joystick "alive" while a finger holds still on it
  setInterval(() => { if (active !== null && me().input) me().input.time = performance.now(); }, 100);
}

// ---------- panels (Dec 12, class feedback) ----------
// Every panel closes the same way: "✕ Close" at its top right, the same button again, or Esc.
// Opening one panel closes the others. Buttons on the right: Emotes, Wardrobe, Map, Album.
const panelClosers = {}; // panel id -> how to close it
function closePanelsBut(keep) {
  for (const id in panelClosers) if (id !== keep && !$(id).hidden) panelClosers[id]();
}
function setPanel(id, btnId, show) { // show or hide a simple panel, and tell its button
  $(id).hidden = !show;
  if (btnId) $(btnId).setAttribute("aria-expanded", String(show));
  if (show) closePanelsBut(id);
}
panelClosers.joinPanel = closePanel;
{
  // Emotes and actions (they used to be in the bag)
  const open = (show) => setPanel("emotePanel", "emoteBtn", show);
  panelClosers.emotePanel = () => open(false);
  calm.openBag = () => open($("emotePanel").hidden); // G
  $("emoteBtn").addEventListener("click", () => open($("emotePanel").hidden));
  $("emotePanel").querySelectorAll("button[data-act], button[data-emote]").forEach((b) => b.addEventListener("click", () => {
    const who = calm.net.mode === "local" ? 0 : calm.net.me; // on one screen the buttons are for traveler 1
    if (b.dataset.act != null) calm.act(who, Number(b.dataset.act));
    else calm.emote(who, Number(b.dataset.emote));
    open(false);
  }));
  // How to play (top right)
  const help = (show) => setPanel("keysPanel", "helpBtn", show);
  panelClosers.keysPanel = () => help(false);
  $("helpBtn").addEventListener("click", () => help($("keysPanel").hidden));
  // The map (drawn in world.js)
  const map = (show) => { if (show) closePanelsBut("mapPanel"); calm.toggleMap(show); $("mapBtn").setAttribute("aria-expanded", String(show)); };
  panelClosers.mapPanel = () => map(false);
  const mapOpen = () => $("mapPanel").classList.contains("open"); // (it folds away over 0.45 s)
  calm.openMap = () => map(!mapOpen()); // Q
  $("mapBtn").addEventListener("click", () => map(!mapOpen()));
  // Every "✕ Close" button
  document.querySelectorAll(".panel-close").forEach((b) => b.addEventListener("click", () => {
    const id = b.closest("section").id;
    if (panelClosers[id]) panelClosers[id]();
  }));
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanelsBut(null); });
}

// ---------- chat bar (bottom) and quick phrases ----------
let sayTimes = []; // when the friend's last messages came (to ignore flooding)
{
  const form = $("chatForm"), input = $("chatInput"), who = $("chatWho"), quick = $("quickRow"), quickBtn = $("quickBtn"), log = $("chatLog");
  let speaker = 0; // on one screen: who says it (0 = traveler 1, 1 = traveler 2)
  const showWho = () => {
    who.hidden = calm.net.mode !== "local";
    who.textContent = String(speaker + 1); who.style.background = calm.travelers[speaker].color; who.style.color = "#fff";
    who.setAttribute("aria-label", `Who says it: traveler ${speaker + 1}`);
  };
  showWho();
  calm.openChat = () => { showWho(); input.focus(); };
  input.addEventListener("focus", () => { log.classList.add("show"); showWho(); });
  input.addEventListener("blur", () => log.classList.remove("show"));
  const sendText = (text) => {
    if (calm.chat(calm.net.mode === "local" ? speaker : calm.net.me, text)) { input.value = ""; input.blur(); quick.hidden = true; quickBtn.setAttribute("aria-expanded", "false"); }
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); sendText(input.value); });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") input.blur(); });
  who.addEventListener("click", () => { speaker = 1 - speaker; showWho(); });
  quickBtn.addEventListener("click", () => { quick.hidden = !quick.hidden; quickBtn.setAttribute("aria-expanded", String(!quick.hidden)); });
  quick.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => sendText(b.textContent)));
}

// ---------- wardrobe (hats) ----------
{
  const panel = $("wardPanel"), list = $("wardList"), who = $("wardWho");
  let wearer = 0; // on one screen: who wears it
  const fill = () => {
    list.textContent = "";
    const t = calm.travelers[calm.net.mode === "local" ? wearer : calm.net.me];
    const i = calm.net.mode === "local" ? wearer : calm.net.me;
    const title = (text) => { const h = document.createElement("p"); h.className = "ward-title"; h.textContent = text; list.appendChild(h); };
    const swatches = (key, colors, label) => { // a row of round color buttons
      const row = document.createElement("div"); row.className = "swatches";
      colors.forEach((c, k) => {
        const b = document.createElement("button"); b.type = "button"; b.className = "swatch"; b.style.background = c;
        b.setAttribute("aria-label", `${label} ${k + 1}`); b.setAttribute("aria-pressed", String(t.look[key] === k));
        b.addEventListener("click", () => { calm.setLook(i, { [key]: k }); fill(); });
        row.appendChild(b);
      });
      list.appendChild(row);
    };
    title("Hair");
    calm.HAIR_STYLES.forEach((name, k) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = name;
      b.setAttribute("aria-pressed", String(t.look.hair === k));
      b.addEventListener("click", () => { calm.setLook(i, { hair: k }); fill(); });
      list.appendChild(b);
    });
    title("Hair color"); swatches("hairColor", calm.HAIR_COLORS, "Hair color");
    title("Skin"); swatches("skin", calm.SKINS, "Skin");
    title("Coat"); swatches("coat", calm.COATS, "Coat color");
    title("Finds from chests"); // Dec 13: things to wear from the chests in the houses
    const none = document.createElement("button"); none.type = "button"; none.textContent = "Your own scarf";
    none.setAttribute("aria-pressed", String(!t.extraId));
    none.addEventListener("click", () => { calm.setExtra(i, ""); fill(); });
    list.appendChild(none);
    calm.EXTRAS.forEach((x) => {
      const b = document.createElement("button"); b.type = "button";
      const have = calm.wardrobe.extras.has(x.id);
      b.textContent = have ? x.name : `? (a chest in ${x.place})`;
      b.disabled = !have;
      b.setAttribute("aria-pressed", String(t.extraId === x.id));
      b.addEventListener("click", () => { calm.setExtra(i, x.id); fill(); });
      list.appendChild(b);
    });
    title("Hats");
    calm.HATS.forEach((h) => {
      const b = document.createElement("button");
      b.type = "button";
      const have = calm.wardrobe.found.has(h.id);
      b.textContent = have ? h.name : `? (a house in ${h.from})`;
      b.disabled = !have;
      b.setAttribute("aria-pressed", String(t.hatId === h.id));
      b.addEventListener("click", () => { calm.wear(calm.net.mode === "local" ? wearer : calm.net.me, h.id); fill(); });
      list.appendChild(b);
    });
  };
  const open = (show) => {
    setPanel("wardPanel", "wardBtn", show);
    calm.dress.on = show; calm.dress.who = calm.net.mode === "local" ? wearer : calm.net.me; // Dec 13: the camera comes close
    who.hidden = calm.net.mode !== "local";
    if (show) fill();
  };
  panelClosers.wardPanel = () => open(false);
  calm.openWardrobe = () => open(panel.hidden); // H
  $("wardBtn").addEventListener("click", () => open(panel.hidden));
  who.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    wearer = Number(b.dataset.who);
    calm.dress.who = wearer; // the camera moves to the one you dress
    who.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    fill();
  }));
}


// ---------- bag (Dec 13): things found in chests ----------
{
  const panel = $("bagPanel"), list = $("bagList");
  const fill = () => {
    list.textContent = "";
    if (!calm.bag.length) {
      const p = document.createElement("p"); p.className = "album-empty";
      p.textContent = "Open chests together in the houses with a yellow door to fill this bag. Things you can wear go to the Wardrobe.";
      list.appendChild(p); return;
    }
    [...calm.bag].reverse().forEach((item) => { // newest first
      const f = calm.ALL_FINDS.find((x) => x.id === item.id); if (!f) return;
      const fig = document.createElement("figure"); fig.className = "album-card bag-card";
      const ico = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ico.setAttribute("viewBox", "0 0 48 48"); ico.setAttribute("aria-hidden", "true");
      const use = document.createElementNS("http://www.w3.org/2000/svg", "use"); use.setAttribute("href", "#i-f-" + f.id); ico.appendChild(use);
      const box = document.createElement("div"); box.className = "bag-ico"; box.appendChild(ico); fig.appendChild(box);
      const cap = document.createElement("figcaption");
      const name = document.createElement("strong"); name.textContent = f.name;
      const line = document.createElement("span"); line.className = "bag-line"; line.textContent = f.line;
      cap.append(name, line, `Found in ${item.place} · ${item.date}`);
      fig.appendChild(cap); list.appendChild(fig);
    });
  };
  const open = (show) => { setPanel("bagPanel", "bagBtn", show); if (show) fill(); };
  panelClosers.bagPanel = () => open(false);
  calm.openBagPanel = () => open(panel.hidden); // J
  $("bagBtn").addEventListener("click", () => open(panel.hidden));
}

// ---------- album ----------
{
  const panel = $("albumPanel"), list = $("albumList");
  const fill = () => {
    list.textContent = "";
    if (!calm.album.length) {
      const p = document.createElement("p"); p.className = "album-empty";
      p.textContent = "Say hello to animals together (click one near you), catch fish, or take a photo (K) to fill this album.";
      list.appendChild(p); return;
    }
    [...calm.album].reverse().forEach((page) => { // Dec 13: newest first
      const fig = document.createElement("figure"); fig.className = "album-card";
      if (page.photo) { const img = document.createElement("img"); img.src = page.photo; img.alt = page.taken ? `Your photo: ${page.name}` : `${page.name}, when you met`; fig.appendChild(img); }
      else { const d = document.createElement("div"); d.className = "no-photo"; fig.appendChild(d); }
      const cap = document.createElement("figcaption");
      const name = document.createElement("strong"); name.textContent = page.name;
      cap.appendChild(name); cap.append(page.taken ? `Your photo · ${page.date}` : page.kind.startsWith("fish-") ? `Caught in ${page.place} · ${page.date}` : `Met in ${page.place} · ${page.date}`);
      fig.appendChild(cap);
      // Dec 13: a small × in the corner removes this page (no word, just the ×)
      const del = document.createElement("button"); del.type = "button"; del.className = "album-del";
      del.setAttribute("aria-label", `Remove ${page.name} from the album`); del.title = "Remove this page";
      del.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-close"/></svg>';
      del.addEventListener("click", () => { calm.removeAlbumPage(page.kind); fill(); });
      fig.appendChild(del); list.appendChild(fig);
    });
  };
  const open = (show) => { setPanel("albumPanel", "albumBtn", show); if (show) fill(); };
  panelClosers.albumPanel = () => open(false);
  calm.openAlbum = () => open(panel.hidden); // B
  $("albumBtn").addEventListener("click", () => open(panel.hidden));
}
