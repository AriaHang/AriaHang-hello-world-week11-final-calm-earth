# Calm Earth

**A calm 3D game on a small, real earth, for two friends.** When you walk close together, flowers grow between you and stay. Some things only happen when you are both there.

Aria (Xinyu Hang) · SVA MFA Interaction Design · Hello World: The Logic of Interaction · Final project, December 2026

**Play online:** https://ariahang.github.io/AriaHang-hello-world-week11-final-calm-earth/

## What it is and who it is for

A small low-poly earth with real coastlines that two friends walk on together, on one screen or online. There are no tasks, timers or scores. When two travelers walk side by side, flowers grow on the path between them, so the earth slowly becomes a record of your trips.

It is for me and my friends, especially friends who live far away. The proposal and why I changed direction: [docs/proposal-nov23.md](docs/proposal-nov23.md).

## How to run it

1. **Online:** open the link above in Chrome, Safari or Edge on a computer.
2. **From a fresh clone:** `git clone https://github.com/ariahang/AriaHang-hello-world-week11-final-calm-earth.git`, then double-click `index.html`. No install and no server.
3. **With a friend far away:** on the online link, press **Play with a friend** and send the link or QR code.

Press **Space** to enter the earth. **How to play** (top right) lists everything in the game.

| Action | Traveler 1 | Traveler 2 |
|---|---|---|
| Walk (and row a boat) | W A S D | Arrow keys |
| Call your friend · go in a door · get on a boat (both stand there) | E | Enter |
| Look closer / whole earth | Space or double-click | |
| Buttons on the right: Emotes (with actions) · Wardrobe · Map · Album | G · H · Q · B | G · H · Q · B |
| Emotes · actions (jump, spin, dance, high five) | 1–3 · 4–7 | 8 9 0 · U I O P |
| Chat · fish | C · F | C · / |
| Time-lapse · next month · back to now | T · Shift+T · N | |
| Sound · start over | M · R | |

## What you can do

- **Walk together → flowers grow.** One person alone grows nothing.
- **Things that need both of you:** two glowing stones (a big tree grows), houses you can enter (the door opens only when you are both there; sit on the sofa together to rest), boats (rowing together is about 5× faster), a high five.
- **Calling and flying:** call your friend; an arrow shows where they are; if they answer, they can fly to you (then wait 45 s).
- **A real earth:** real coastlines, mountain ranges, rivers and 12 kinds of land; day, night and seasons follow the real clock where you stand.
- **Small moments, no tasks:** birds that fly away, sitting by the water, saying hello to animals of each continent, fishing, an album without a total, hats found in houses, a treasure map.
- **Talking:** emotes, actions and a short chat.

## The key mechanism

In `world.js`, `growFlowers()` holds the main rule:

```js
// "Together" = close AND both walking. One person alone grows nothing.
if (!isTogether() || !a.moving || !b.moving || a.flight || b.flight) { lastSpawn = null; return; }
const mid = a.dir.clone().add(b.dir).normalize();   // the point between the two
if (lastSpawn && distOnPlanet(mid, lastSpawn) < STEP) return; // not too many flowers
```

The stones, doors, boats and the high five use the same idea: it only happens when **both** are there.

## System diagram

![Hand-drawn system diagram of Calm Earth: person, browser, server, service provider](docs/system-diagram-hand-dec7.jpg)

- **Input:** keyboard, mouse or touch, and on-screen buttons.
- **Processing:** all rules run in each player's browser (`world.js`); `online.js` sends and checks messages.
- **What changes:** positions, flowers, the tree, visited houses, looks and the album. They live in browser memory and reset on reload.
- **Output:** a 3D picture (WebGL), sounds made in code, signs and bubbles.
- **Where it runs:** GitHub Pages only sends the files. Online, the two browsers talk directly (WebRTC); the PeerJS server only helps them find each other. Both computers build the same earth from one random seed, so the earth is never sent.

Data model, network messages and how the world is generated: [docs/process.md](docs/process.md).

## Process (short)

Full record (decisions, observations, version log): [docs/process.md](docs/process.md).

- **Nov 29:** changed from my first idea to "travel together"; chose walking together (calm, continuous) over pressing at the same time.
- **Nov 29 – Dec 1:** 2D prototype → 3D small earth → online play, because my friend lives far away. A friend's test ("too small, finished fast, more connection") led to the stones, calling and flying.
- **Dec 6:** my teacher's feedback (no task system, fix overlapping houses, gentle prompts, points of interest, better communication, performance). I made one small change at a time, tested it, then committed it.
- **Dec 7 – 8:** free CC0 models for trees (KayKit) and animations for the travelers (Kenney), always recolored to my palette, and fixes from the class play test (below).

**One decision I can justify:** nothing important works alone. Flowers, the stones, doors and boats all need both players. Fishing is faster with a friend but works alone. This keeps "together" the core of every system without adding tasks or scores.

### Feedback from the class play test → fixes

Classmates played the game in class; these are their points, written down after playing. I fixed one at a time and checked each with test scripts and screenshots. **Not yet re-tested by the same classmates.**

| Feedback | What I changed | Commit |
|---|---|---|
| The circle under the character is too strong, and on hills it covers the character | Drawn under the travelers, smaller and lighter; labels closer to the head | `bd1c93d` |
| You can walk through houses and trees | Houses and trees are solid; you slide along them | `0eedd83` |
| Going into a house should happen at the door, and it often did not work | A slightly bigger door area; beside the house, E says "Go to the yellow door" | `0eedd83` |
| Getting on the boat often did not work | Standing at the land end of the dock also counts | `0eedd83` |
| The character gets stuck on shores and some ground | You can always walk back inland; blocked steps slide further to the side | `0eedd83` |

### One success, one limitation

- **Success:** the same "together" rule runs through every system, and online both screens stay in step (flowers, the tree, rooms, boats). Checked with test scripts in two browser tabs; walking together online was also tried with my friend on Nov 29.
- **Limitation:** nothing is saved. Flowers, the album and visited houses reset on reload. Saving in a way both friends share would need a server, accounts and a privacy plan.

### Known issues

- Animals and birds are not sent online, so two screens can show them in slightly different places.
- Flicker and smoothness still need checking on a real older laptop and on phones.
- Some school or company Wi-Fi blocks direct connections, so online play may not connect there.

## AI use

- **I did:** the idea and all direction changes, the core rule, which feedback to follow and which ideas to leave out, the visual direction, the hand-drawn system diagram, testing with my friend, and choosing every version.
- **Claude (Anthropic) did:** wrote most of the code from my decisions, made the placeholder shapes, compared options, ran automated tests in a test browser, and helped me write the docs in simple English.
- **There is no AI inside the game.** Nothing is sent to an AI service while you play.

## Sources and credits

- **Map:** coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 (ISC). Mountains, rivers and kinds of land are traced roughly by hand.
- **Libraries (MIT, in `lib/` with licenses):** [three.js](https://threejs.org/) r128 (and its RoundedBoxGeometry), [PeerJS](https://peerjs.com/) 1.5.4, [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4.
- **3D shapes:** trees, bushes and rocks from the [KayKit Forest Nature Pack](https://kaylousberg.itch.io/kaykit-forest) by Kay Lousberg (CC0); the travelers' skeleton and walk, idle and sit animations from [Kenney Mini Characters](https://kenney.nl/assets/mini-characters) by Kenney (CC0). Only shapes and animations are used, recolored in the game; the travelers' bodies, faces, hair and hats are my own. Conversion scripts are in `models/`.
- **Performance fix:** a smoother opening (warm-up before the fly-in) and a fix for the dotted line filling graphics memory, by my instructor Bruno Kruse in [pull request #3](https://github.com/AriaHang/AriaHang-hello-world-week11-final-calm-earth/pull/3) (`warmup.js`). What I learned from it: [docs/notes-performance.md](docs/notes-performance.md).
- **UI icons:** drawn for this game as small SVG pictures in `index.html` (made with Claude, in the game's colors, with an even cream outline like a sticker), not phone emoji.
- **Service:** the free PeerJS server and Google's public STUN server, only to connect two devices.
- **Inspiration (nothing copied):** *NAIAD*, *Sky: Children of the Light*, *Journey*, *Animal Crossing*, party games like *Eggy Party*.
- **Sounds:** made in code. **Fonts:** only fonts already on your device.

## Privacy

- No accounts, no names, no saving. Nothing goes online until someone presses **Play with a friend**.
- While connecting, the PeerJS and STUN servers see your IP address. After that, only game messages go between the two devices.
- **Chat** goes straight from one device to the other and is not saved anywhere. It is shown as plain text, at most 60 letters.
- Messages from the other device are checked, and strange ones are ignored.

## Accessibility

- Fully playable with a keyboard; buttons have a visible focus ring and text labels.
- Travelers have numbers, not only colors. Hints are text, not only sound; sound can be turned off.
- "Reduce motion" turns off the fly-in and pulsing.
- To do: test with color-blind players and screen readers, and touch sizes on phones.

## Files

```
index.html, style.css   the page
world.js                the 3D world and all game rules
online.js               online play, panels, touch joystick
earth-data.js           the land map (from Natural Earth)
lib/                    libraries I did not write (+ licenses)
models/                 free CC0 shapes and animations as small JS data, and the scripts that convert them
v1-2d/                  the first 2D prototype, kept as a record
warmup.js               draws everything once before the opening (from Bruno's PR #3)
docs/                   proposal, hand-drawn system diagram, process record, performance notes, dry-run plan
```
