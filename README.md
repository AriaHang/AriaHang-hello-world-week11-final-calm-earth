# Calm Earth

**A calm 3D travel game on a small earth, for two friends.** When you walk close together, flowers grow between you, and they stay. Some things only happen when you are both there.

Aria (Xinyu Hang) · SVA MFA Interaction Design · Hello World: The Logic of Interaction · Final project, prototype stage (November 30, 2026)

**Play online:** https://ariahang.github.io/AriaHang-hello-world-week11-final-calm-earth/

---

## What it is and who it is for

Calm Earth is a small low-poly earth you can walk on, alone or with a friend. There are no tasks, no timers and no scores. The only "goal" is to travel together: when two travelers walk side by side, flowers grow on the path between them, so the earth slowly becomes a record of your trips.

It is for **me and my friends** (my "community", as Bruno suggested), especially friends who live far away, and for people who like calm games they can share. The proposal and the reasons I changed direction are in [docs/proposal-nov23.md](docs/proposal-nov23.md).

## How to run it

- **Online (best):** open the link above in Chrome, Safari or Edge on a computer.
- **On your own computer:** download this repository, then double-click `index.html`. No install, no server. (Playing with a friend online needs the online link.)
- **Play with a friend far away:** open the online link, press **Play with a friend**, then send the link or show the QR code. Your friend opens it on their own computer or phone and sees the same earth.

### Controls

| Action | Traveler 1 | Traveler 2 | Online / phone |
|---|---|---|---|
| Walk | W A S D | Arrow keys | Either set of keys / joystick on screen |
| Look closer / whole earth | Space or double-click | Space or double-click | Space, double-click or double-tap, or the button |
| Call your friend (and answer a call) | E | Enter | E or Enter / Call button |
| Go in / go out of a house (at the door) | E | Enter | E or Enter / Call button |
| Get on / off a boat (by the boat, or near a shore) | E | Enter | E or Enter / Call button |
| (Door and boat: both stand there, then **one** of you presses the key.) | | | |
| Row (in a boat) | W A S D | Arrow keys | Either set of keys / joystick |
| Time-lapse on / off (1 hour every second) | T | T | T |
| Jump to next month | Shift + T | Shift + T | Shift + T |
| Back to the real time now | N | N | N |
| Start over | R | R | R |
| Sound on / off | M | M | M |

## What works now (Nov 30)

The key interaction works from start to end: **two travelers walk close together → flowers grow between them → the flowers stay.**

Also working:
- A small 3D earth with **real coastlines** (Natural Earth data), and a close view that follows the travelers (Space or double-click). A single click does nothing yet: it is kept free for clicking on things later.
- **Real-looking terrain:** the big mountain ranges as ridges (Himalaya, Andes, Rockies, Alps...), 16 big rivers that flow (Nile, Amazon, Yangtze...), the big lakes, and ice domes on Antarctica and Greenland. Drawn by hand from a world map, a little exaggerated, not exact data.
- **12 kinds of land, roughly where they really are:** ice, mountain, tundra, desert, wetland, rainforest, savanna, mediterranean, grassland, northern forest, temperate forest and meadow. Rivers make a green valley through deserts, like the Nile.
- **Day and night, time zones and seasons from the real clock:** the sun is where it really is now, so half the earth is in night. At night, windows, lanterns and lighthouses light up and a warm light follows the travelers. The moon shows its real phase. Snow moves with the seasons, and leafy trees turn red and gold in autumn and bare in winter (opposite in the south). A clock shows the time where you stand and the season there. Online, both friends see the same sun.
- A **painted look** (between NAIAD and soft 3D games like *Sandcastle*): every surface uses three flat color steps, with a little brush and paper grain, soft shadows in the close view, and colors taken from my references.
- Things to look at: bushy trees, soft pines, cacti, grass and little flower bushes, lilac stones, villages with cream walls and faded roofs, lighthouses that blink, fluffy sheep and deer that wander, ducks and koi fish near the shore, lily pads, birds, clouds and stars.
- Water that changes color with depth, with white foam that moves along every coast.
- **Together stones** (just north of the start, in Germany): if each traveler stands on one stone at the same time, a big tree grows. One person alone can't do it.
- **Houses you can enter:** 2–3 on each continent, with a warm lantern by the door. **The door opens only when you both stand at it.** Inside, the view changes to a third-person view at eye level. Each room fits its place (a fireplace in cold places, plants in forests, pots and rugs in dry places). **Sit on the sofa together** to rest: a picture with both your colors appears on the wall, and a flower pot appears by the door outside.
- **Boats:** 17 small docks near real crossings (for example Gibraltar to Tangier, Brittany to New York, Busan to Kobe). **Both must be by the boat to get on**, and **rowing together is about 5 times faster** than one person alone, who only drifts. Get off at any shore; the boat stays there and the dock gets a new one.
- **Calling:** a ring of light and a sound. An arrow at the edge of the screen shows where your friend is when you can't see them.
- **Flying to a friend (limited):** if you are far apart, your friend can answer your call within 10 seconds and fly to you. Then they must wait 45 seconds.
- **Online play** on two computers or a phone, plus same-screen play on one keyboard.
- A one-time hint, sound made in code, mute, and start over.

### Not done yet (planned)

| Planned | When |
|---|---|
| More small wonders on other continents (some for one person, some only for two) | Dec 7 |
| More detailed landscape and landmarks for each continent; a bigger-feeling world | Dec 7 |
| A travel journal that records what you found together | Dec 7 – 14 |
| Small NPC encounters (a few lines of talk) inside houses, in places important to me | Dec 14 or later |
| A tree of our own (plant a tree together at a place that matters) | Later |
| Saving the earth between visits (now it resets when you reload) | Later |
| Time-lapse buttons on phones (now keys only) | Later |
| Sounds that change with place and time (rivers, night) | Later |
| Single-player "small sprouts" mode | Later |

### Placeholders (not final)

- **Coastlines are real** (Natural Earth, 1:50m, turned into a 0.5° land map in `earth-data.js`). Mountains, rivers, lakes and kinds of land are drawn by hand from a world map (lines and round areas in `world.js`), not real height or climate data. The goal is that people recognize the big places, not that it is exact.
- Day and night use the real UTC time; the sun's position ignores small effects (like the equation of time). Seasons are simplified (snow line and tree colors by month and latitude).
- **Trees, houses, lighthouses, animals, stones, the big tree and the travelers are placeholders**: simple shapes made in code with AI help. Houses and lighthouses are generic, not from any one country.
- **The painted look is made in code** (color steps, noise for brush and paper grain). It only gets part of the way to my references; next I want to paint my own textures for ground, leaves and water.
- Sounds are simple tones made in code.
- The test-only "keys held" line from the 2D version is only in `v1-2d/`.

## The key mechanism (code to explain)

In `world.js`, the function `growFlowers()` holds the main rule of the game:

```js
// "Together" = close AND both walking. One person alone grows nothing.
if (!isTogether() || !a.moving || !b.moving || a.flight || b.flight) { lastSpawn = null; return; }
const mid = a.dir.clone().add(b.dir).normalize();   // the point between the two
if (lastSpawn && distOnPlanet(mid, lastSpawn) < STEP) return; // not too many flowers
```

If the two are not close, or one of them stands still, nothing grows. Flowers grow at the middle point, one every 0.7 units you walk together. The together stones in `updateWonder()` use the same idea: the tree grows only after **both** stand on the stones for 1.2 seconds.

## System diagram

```mermaid
flowchart LR
  subgraph IN["Input"]
    K["Keyboard<br/>WASD, arrows, E, Enter, Space, R, M"]
    T["Touch joystick + Call button<br/>(phone)"]
    C["Click / tap"]
  end
  subgraph B1["Browser on my computer (host)"]
    W["world.js<br/>walk on sphere, camera,<br/>flowers, stones, calling, flying"]
    O1["online.js<br/>invite link + QR,<br/>check messages"]
    S1["State in memory<br/>positions, flowers, tree"]
  end
  subgraph B2["Browser on friend's device (guest)"]
    W2["world.js + online.js<br/>same world (seeded)"]
  end
  P["PeerJS server (service provider)<br/>only helps the two devices find each other"]
  OUT["Output<br/>3D picture (WebGL), sound (Web Audio),<br/>hints, arrows"]
  GH["GitHub Pages (server)<br/>sends the files"]
  K --> W
  T --> W
  C --> W
  W <--> S1
  W --> OUT
  O1 <-->|"positions, flowers, calls<br/>(WebRTC, direct)"| W2
  O1 -.->|"connect only"| P
  W2 -.->|"connect only"| P
  GH -.->|"load page"| B1
  GH -.->|"load page"| B2
```

| Part | What it does | Where it runs | Status |
|---|---|---|---|
| Input | Keys, click, touch joystick, Call button | Device (keyboard, touch screen) → browser | Built |
| Processing | Walking on the sphere, camera, "together" rule, flowers, stones, calling, flying, houses and rooms | Browser (`world.js`) | Built |
| Change | Positions, flowers, tree, who may fly | Browser memory (lost when you reload) | Built; saving is planned |
| Output | 3D picture, sound, hints, friend arrows | Browser → screen and speakers | Built |
| Online sync | Sends positions (15 times a second), new flowers, calls, start over | Browser ↔ browser (WebRTC). PeerJS server only to connect | Built |
| Hosting | Gives the files to browsers | GitHub Pages (server) | Built |
| Journal, NPCs, more wonders, saving | — | Browser | Planned |

**AI:** AI (Claude) was used **only while making** this project (planning, code, writing help). **There is no AI inside the game.** Nothing is sent to an AI service while you play.

## Data model

What the game remembers, and what the two computers send to each other. Everything lives in the **browser's memory** right now. **Nothing is saved**: reload the page and the earth starts fresh. Saving is planned.

![System map](docs/system-map.png)

### What the game remembers

| Thing | What it holds | Who decides (online) | In the code |
|---|---|---|---|
| **traveler** (2) | `dir` (where on the earth), `face` (which way), `moving`, `start`, `flight` (when flying), `lastCall`, `lastFlight`, `boat` (which boat, if any), `row` (rowing direction) | Each computer moves only its own traveler | `world.js`, `makeTraveler()`, line 758 |
| **flower** (up to 700) | `dir`, `size`, `color`, `born` (when it grew) | The host | `world.js`, `addFlower()`, line 939 |
| **wonder** (the stones) | `done` (has the tree grown?), `hold` (how long both stood), `grownAt` | The host | `world.js`, line 987 |
| **door** (15 houses) | `dir`, `name` (continent), `biome` (room style), `visited`, `rested` | The host | `world.js`, line 1238 |
| **room** (inside a house) | `active`, `door`, `pos` of each traveler, `face`, `restHold` (how long both sat) | Each moves their own; the host decides "rested" | `world.js`, line 1270 |
| **boat** (17 at docks, more left on shores) | `dir`, `face`, `speed`, `dock` (which dock it waits at, if any) | The host moves it; the friend sends rowing | `world.js`, section 7f |
| **offer** (flying) | `to` (who may fly), `until` (10 s to answer) | The computer of the person who answers | `world.js`, line 1083 |
| **net** | `mode` (`local`, `host`, `guest`), `me` (0 or 1) | Each computer | `world.js`, line 799 |

The world itself (land, trees, houses, animals) is **not** stored. It is made the same way every time from the land map (`earth-data.js`) and a fixed random seed, so both computers build the same earth.

### What the two computers send each other

| Message | When | What is inside |
|---|---|---|
| `pos` | 15 times a second | my traveler: `dir`, `face`, `moving`, my place in a room, my rowing direction; from the host also the boat (`dir`, `face`, `speed`) |
| `board` / `unboard` | both get on / off a boat | which boat, and (getting off) where each person lands |
| `flower` | the host grows a flower | `dir`, `size`, `color`, `biome` |
| `sync` | a friend joins | all flowers so far, whether the tree has grown, and the time |
| `wonder` | the tree grows | nothing else |
| `call` | someone presses E / Enter | nothing else |
| `time` | someone presses T, Shift+T or N | the time offset and the time-lapse speed |
| `hello` | a friend has connected | nothing else (the host answers with `sync`) |
| `enter` / `exit` | both go in / out of a house | which house |
| `rest` | both sat on the sofa | nothing else |
| `reset`, `reset-request` | someone presses R | nothing else |
| `full` | a third person tries to join | nothing else |

No names, no accounts. Every message is checked (numbers, colors, sizes) and strange messages are ignored (`online.js`, `onMessage()`).

### If I add saving (planned)

The table above is what would be saved: flowers, the tree, visited and rested houses. Travelers' places would not need saving. The open question is where: only in the browser (simple, but only on one computer), or on a server (shared by both friends, but needs accounts and a privacy plan).

## Process record

### Decisions and reasons

| Date | Decision | Why |
|---|---|---|
| Nov 29 | Changed from Idea 1 (zisha) to Idea 3 | I want something people keep using. Bruno suggested I define my own community. See [docs/proposal-nov23.md](docs/proposal-nov23.md). |
| Nov 29 | "Walk together" as the core action (not "press at the same time") | Continuous and calm. My zisha spike showed that tapping again and again is tiring and every tap feels the same. |
| Nov 29 | Flowers fewer and the hint only once | I felt too many flowers cover the landscape, and growing flowers is not a task. A hint that keeps coming back made it feel like one. |
| Nov 29 | 2D → 3D small planet | I like the small-planet style, and I worried 2D would be less fun. Risk I know: this style is common now, so my difference must come from playing with friends on a real earth. |
| Nov 29 | Phone as a joystick → friend joins with the full picture | My friend lives far away. A joystick without the picture does not work for us. |
| Nov 30 | Together stones, calling, arrow, limited flying; speed 2.0 → 1.6 | From my friend's feedback (below). Flying needs a call and an answer, and has a rest time, so it does not replace walking together. |
| Nov 30 | Visual pass on a branch (`visual-pass`): real coastlines, more kinds of land, villages, animals, lighthouses, water, air glow | I wasn't happy with the look, and the world felt empty (my friend said the same). Done on a branch so `main` stayed safe for the demo. Real map data instead of round blobs, so the earth looks like the earth. |
| Nov 30 | Houses you can enter (2–3 per continent); third-person eye-level view inside; the door needs both of you; rest on the sofa together | I wanted more to do and more places that feel like somewhere. The door rule keeps it a "together" action, and a shared screen can't show one person inside and one outside. The picture and the flower pot are "places remember you". |
| Dec 1 | Smaller people (0.55 → 0.38) with the camera closer | People were as tall as houses. Smaller people make houses, trees and mountains feel bigger and a continent takes about 1.5x longer to cross, which helps "it's finished too fast". Moving the camera closer keeps people easy to see. |
| Dec 1 | Boats from fixed docks; rowing together is fast | Some continents could not be reached on foot, and swimming felt strange. I compared: docks (easy to find, real crossings), finding oars first (feels like a task, against my "no tasks" idea), or a boat at any shore (makes the sea meaningless). Docks won. Rowing uses the same rule as the flowers: together is better. |
| Dec 1 | Real terrain (ridges, rivers, lakes), 12 kinds of land, and day/night, time zones and seasons from the real clock | I want the earth to feel real, but not copied exactly: only the parts people recognize. Real time fits my idea best: when it is night where my friend is, it is night on our earth too. T lets me fast-forward for a demo. |
| Nov 30 | Painted style "between" NAIAD and soft 3D: color steps, brush and paper grain, soft shadows, smooth ground, coast foam, new colors from my references; rounder travelers with eyes and scarves; fluffy sheep, deer, ducks, koi, lily pads, grass | I liked the painted feel of my references, not a "3D model" look, and the house colors were too strong. A painted look also leads back to my strength: hand-drawn textures next. |
| Nov 30 | Middle scale: travelers at 55%, camera at about 50°; people now have arms, legs and a backpack; houses have a two-sided roof, door, windows and chimney; gentle coasts instead of cliffs | The 35% version was too small and too top-down; the first version too big and too flat. I asked for the middle. |
| Nov 30 | Travelers made much smaller (35%), with slower walking; flowers much smaller; air glow only in the whole-earth view | After the visual pass, people looked too big next to houses, and flowers were as big as trees. Making people smaller works like a bigger earth, so a continent takes longer to cross (my friend's "too small"), without making the planet heavier to draw. A colored circle under each traveler shows where you are under trees. |

### Observation (Nov 29, night)

**Setup.** I asked a friend (F) to help me test and play together with me. We played online on our own devices. I did not tell F that F could stop at any time; I will say this next time. I did not give one clear task; I said "let's play and try it".

**What I wrote down (F's feedback, close to F's words, translated):**
- Add more content: maybe exploration, or stepping on something triggers an interaction.
- The land on the map is too small, it's finished very fast.
- Make the tasks and the landscape models more detailed.
- More connection between the two players.
- F suggested I look at *Sky: Children of the Light*.

**What F did:** not recorded. I only wrote down F's feedback after playing. Next time I will write what the person does, where they stop, and what they say, while they play.

**What surprised me:** the map needs to be much bigger than I thought; it is very easy to walk through all of it.

**My interpretation (separate from the observation):** "Too small" is maybe less about size and more about **too little to find**: everywhere looks the same, so after one round there is no reason to keep walking. "More connection" matches my concept, but the prototype had only one together action (flowers).

**What I changed because of it:** added the together stones (something to find that needs both of you), calling with an arrow and limited flying (connection), and slower walking. Bigger, more detailed continents are planned for Dec 7. About *Sky*: I will learn from it, but not copy its signature actions (like holding hands), so my project stays different.

### AI did / I did

- **I did:** chose the project and the direction changes, chose the core action, decided the rules (fewer flowers, hint once, flying needs a call and an answer), chose the 3D style and online play, tested it with a friend, collected the feedback, and uploaded every version.
- **Claude (AI) did:** suggested and compared options, wrote the code (2D steps, 3D world, online play, wonders), made the placeholder 3D shapes, ran automated checks in a test browser, and helped write this README in simple English. Claude also found and fixed a problem in the first hint rule (it never showed).
- **Automated checks by Claude, not user tests:** both walking close → flowers; one walking → no flowers; one person on a stone → no tree; both → tree; far call → flying offer; close call → no offer; rest time works; a friend who disappears is noticed after 6 seconds; strange network messages are ignored. These ran in a fake two-tab setup, not on two real computers.

### Edge cases

- **Normal case:** two players walk close together → flowers grow and stay. ✔
- **Found in my own test (Nov 30):** I could not find the together stones. A house and a tree were placed right on top of them. Fixed (see version log).
- **Edge cases handled:** only one player by a boat → "The boat needs both of you."; E in the open sea → "Row to a shore, then press E to get off."; rowing into land → the boat stops; nobody can fly to a friend in a boat (they would land in the sea); only one player at a door → "The door opens when you are both here."; only one player walks → nothing grows; players walk into each other → they are gently pushed apart; a window loses focus while a key is down → keys are cleared; someone is on one stone alone → one quiet hint; a friend's Wi-Fi drops → after 6 s, "Your friend left", and traveler 2 goes back to the arrow keys; a third person opens the link → "This game already has two travelers".

### Still to check

- Online play on different networks (some school or company Wi-Fi blocks direct connections).
- Speed and performance on an older laptop and on phones.
- Whether the new stones, calling and flying feel like "connection" to real players. I need a proper observation with one clear task.
- Sound volume and whether the tones get annoying.
- Accessibility: playing with sound off, color-blind check, and touch targets on phones.

## Version log

Some commit titles were left as the default "Add files via upload" by mistake. GitHub can't edit old commit messages, and rewriting history would change every commit ID, so **this table is the real record** of what each commit changed and why. Click any ID on GitHub to see the change.

| Commit | Branch | What changed | Why |
|---|---|---|---|
| `267b4de` | main | README: changed direction to Idea 3 | See decisions table (Nov 29) |
| `193a9da` | prototype | Step 1: placeholder 2D scene and two players | Start the prototype on a branch |
| `b091546` | prototype | Empty (the same files uploaded again) | Mistake, no change |
| `ca02af9` | prototype | Step 2: both players walk with the keyboard | One change at a time |
| `e809b33` | prototype | Step 3: flowers grow when both walk close together | The core interaction |
| `1a468c1` | prototype | Step 4: hints, start over (R) | Edge cases; first hint rule never showed, so it was changed |
| `057bdc4` | prototype | Step 5: soft notes, mute (M) | Sound is needed (from my zisha spike) |
| `11eef92` | world-3d | 3D world: small earth, close view, sparse flowers, hint once; 2D kept in `v1-2d/` | 2D → 3D decision |
| `24bbec0` | world-3d | Removed old 2D `game.js` from the root | Moved to `v1-2d/` |
| `74e0776` | world-3d | Phones as joysticks with QR codes | Same screen felt cramped |
| `7c2ee47` | world-3d | Online play: a friend joins with the full picture; same world on both | My friend is far away; a joystick alone did not work |
| `7d1ac1e` `565dbec` `984e54b` | world-3d | Removed `phones.js`, `controller.html`, `controller.js` | Replaced by online play |
| `370ad80` | world-3d | Together stones, calling, friend arrow, limited flying, speed 1.6 | My friend's feedback |
| `254b946` | world-3d | This README, system diagram, process record, version log; old proposal moved | Documentation for Nov 30 |
| `b9979f7` | main | Merged `world-3d` into `main` (pull request #1) | The prototype becomes the main version |
| `1a86bca` | main | Moved the proposal into `docs/` | README links to it there |
| (next) | visual-pass | Visual pass: real coastlines, biomes, villages, animals, lighthouses, water, glow; new traveler and house models; middle scale; stones moved onto land in Germany | See decisions table |
| (next) | visual-pass | Houses you can enter, rooms, resting together, online sync for rooms | See decisions table |
| (next) | visual-pass | Painted style, new colors, new plants, people and animals | See decisions table |
| (next) | main | Data model section and system map image in the README | So the "what changes" part of the system is clear |
| (next) | main | Bug fix: a house and a tree covered the together stones. Now a clearing is kept around them; the stones are bigger with a breathing ring of light; a hint shows when you come near. | I couldn't find the stones when I tested it myself |
| (next) | real-earth | Real terrain: mountain ridges, big rivers, real-shaped lakes, ice domes | See decisions table (Dec 1) |
| (next) | real-earth | 12 kinds of land, placed roughly like the real earth | See decisions table (Dec 1) |
| (next) | real-earth | Day and night, time zones and seasons from the real clock; T, Shift+T, N | See decisions table (Dec 1) |
| (next) | real-earth | Smaller people, camera closer, deer and flowers rescaled | See decisions table (Dec 1) |
| (next) | real-earth | Docks and boats, rowing together | See decisions table (Dec 1) |
| (next) | real-earth | Fixes found while testing: home village moved west of the start (the Alps covered it), smaller door area (E near a house still calls), key help no longer blocks buttons, friend asks for the sync when connected | Found by automated checks |

(Earlier commits on `main` are the November 23 proposal.)

## Sources and credits

- **Made by:** Aria (Xinyu Hang): idea, design decisions, testing. Code, the land map script and placeholder 3D shapes written with Claude (Anthropic).
- **Shapes drawn by hand:** mountain ridges, rivers, lakes and areas of each kind of land were traced roughly from a world map (my own approximation, not a dataset).
- **Map data:** coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain), 1:50m land, through [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 (ISC license). I turned it into `earth-data.js` with a small script.
- **Libraries (in `lib/`, MIT license):** [three.js](https://threejs.org/) r128 (3D), [PeerJS](https://peerjs.com/) 1.5.4 (online connection), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase (QR codes). License files are in `lib/`.
- **Service:** the free PeerJS cloud server (0.peerjs.com) helps two devices find each other. Google's public STUN server is used by WebRTC for the same reason.
- **Inspiration (nothing copied):** *NAIAD* (calm exploration), *Sky: Children of the Light* (suggested by my friend), *Journey*, *Pikmin Bloom*, and several "little planet" web demos I saw on Xiaohongshu (their authors' work; used only as a style reference).
- **Sounds:** all made in code. **Fonts:** only fonts already on your device; no font files in this repository.

## Privacy

- No accounts, no names, no saving. Everything is in the browser's memory and is gone when you reload.
- Nothing goes online until someone presses **Play with a friend** or opens an invite link.
- When you play online, the PeerJS server and STUN server see your device's IP address while connecting. After that, the two devices send only: traveler positions, new flowers, calls and "start over".
- Messages from the other device are checked (numbers, colors, sizes) and strange messages are ignored.

## Accessibility (first check)

- Fully playable with a keyboard; buttons have a visible focus ring.
- Travelers have numbers, not only colors. The friend arrow has the number too.
- Everything important is shown as text (hints, prompts), not only sound; sound can be turned off.
- With "reduce motion" on, the camera changes view without a long animation, and arrows don't pulse.
- Shadows are only drawn in the close view, to keep it smooth on slower computers. Still to check on an older laptop and phones.
- To do: test with real color-blind players, screen readers (the 3D world is not described yet), and phone touch sizes.

## Files

```
index.html     the page
earth-data.js  the land map (from Natural Earth)
style.css      the look of the page
world.js       the 3D world and all game rules
online.js      play with a friend online, touch joystick
lib/           three.js, PeerJS, qrcode-generator (+ licenses)
v1-2d/         the first 2D prototype (Steps 1–5), kept as a record
docs/          the November 23 proposal
```
