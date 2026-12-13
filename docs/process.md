# Calm Earth — process record

The short version is in the [README](../README.md). This file keeps the details: decisions, observations, how the world is built, the data model and the version log.

## Decisions and reasons

| Date | Decision | Why |
|---|---|---|
| Nov 29 | Changed from Idea 1 (zisha) to Idea 3 | I want something people keep using. Bruno suggested I define my own community. |
| Nov 29 | "Walk together" as the core action, not "press at the same time" | Calm and continuous. In my zisha spike, tapping again and again was tiring. |
| Nov 29 | Fewer flowers, hint only once | Too many flowers covered the land; a hint that keeps coming back felt like a task. |
| Nov 29 | 2D → 3D small planet | I like the small-planet style. Risk: it is common, so the difference must come from playing with friends on a real earth. |
| Nov 29 | Phone joystick → friend joins online with the full picture | My friend lives far away; a joystick without the picture does not work for us. |
| Nov 30 | Together stones, calling, arrow, limited flying | From my friend's test (below). Flying needs a call and an answer and has a rest time, so it does not replace walking together. |
| Nov 30 | Real coastlines, villages, animals, a painted look | The world felt empty and did not look like the earth. |
| Nov 30 | Houses you can enter; the door needs both of you | More places that feel like somewhere, and a "together" action. |
| Dec 1 | Boats from fixed docks; rowing together is faster | Some continents could not be reached. Docks are easy to find; finding oars first would be a task. |
| Dec 1 | Real terrain, 12 kinds of land, real day, night and seasons | The earth should feel real, but only the parts people recognize. |
| Dec 6 | Teacher feedback: no task system, fix overlapping houses, gentle prompts, points of interest, better communication, performance | I made a plan and did one small change at a time, tested it, then committed it. |
| Dec 6 | Small moments instead of tasks: birds, sitting by the water, saying hello to animals | Things to notice and enjoy, with no reward and no score. |
| Dec 6 | Emotes, actions, high five, chat | Better ways to talk, like party games. The high five needs both. |
| Dec 6 | Hats found in houses, chosen by climate | A light reason to visit houses on every continent, without turning cultures into costumes. |
| Dec 7 | Animals of each continent, an album without a total | A reason to visit every continent; a total like "12/30" would feel like a task. |
| Dec 7 | Looks without a gender choice | Any mix of hair and colors; a two-way choice leaves people out. |
| Dec 7 | Not now: cutting trees for a cabin, decorating, sleeping for a reward | A resource loop is the task system my teacher asked me to avoid. |
| Dec 7 | Free CC0 models (KayKit trees, Kenney animations), recolored to my palette | Better shapes without losing my colors and seasons. Data is a small JS file, so `index.html` still opens by double-click. |
| Dec 7 | Travelers: Kenney's skeleton and animations with my own parts | I tried three versions: a big-head version (looked like a doll), Kenney's models made rounder by code (looked melted), and Kenney's skeleton with my own parts (kept my face, colors and wardrobe, and walks naturally). |
| Dec 8 | README made short; details moved here | My teacher said the README was too long. |

## Observation: my friend's test (Nov 29, my friend in Taiwan, online)

**Setup.** A friend (F) and I played online on our own devices. I did not give one clear task, and I did not say F could stop at any time; next time I will.

**F's feedback (close to F's words, translated):** add more content, like exploring or stepping on something to trigger an interaction; the land is too small and finished fast; more detail; more connection between the two players; look at *Sky: Children of the Light*.

**What F did:** not recorded; I only wrote down the feedback after playing. Next time I will note what the person does and where they stop, while they play.

**My interpretation:** "too small" may mean "too little to find". **What I changed:** the stones, calling and flying, slower walking, then bigger and more detailed continents.

## Feedback from class (Nov 30) → changes

| Feedback (from) | What I changed | Result | Commit |
|---|---|---|---|
| Day and night, time zones, seasons (classmates) | Sun, night lights and seasons follow the real clock | Same place differs in Jan, Apr, Jul, Oct (screenshots) | `4c96d26` |
| Houses overlap and repeat (teacher) | A spacing rule, fewer villages | 53 overlapping pairs → 0 | `7758a00` |
| Flicker on coasts (teacher) | Camera depth range changes with the view | Still to check on a real screen | `925b2f4` |
| Too many polygons (teacher) | Simpler small shapes; hidden animals wait | 1.08 M → 0.77 M triangles | `dd6eb35` |
| Make houses you can enter clear (teacher) | Yellow doors, bigger lantern, one sign style | Screenshots | `69118a9`, `579163f` |
| Points of interest, not tasks (teacher) | Birds, sitting by the water, saying hello to animals | Test scripts | `69d9174`, `c1061a4`, `b1fe0bb` |
| Talk to your friend (teacher) | Emotes, actions, high five, chat | Works online | `6ac1b0f`, `3b6c0ae`, `8946531` |
| Clothes, a map, an opening, continents feel different (classmates) | Hats, looks, treasure map, fly-in, landmarks | Screenshots | `6d55551`, `dc0fff8`, `5577d09`, `5becc5f`, `08eb03f` |
| Fishing; animals per continent (classmates) | Fishing; album; panda, koala and more | Test | `0d1d832`, `48b002e` |
| Cut trees to build a cabin; fruit trees (classmates) | Not done (a resource loop); planned for later | — | — |

## How the world is built

Everything is made when the page opens, from a **seeded random** (`worldRandom`, seed 2026), so both computers build the same earth.

1. **Land** (`landAt(n)`): Natural Earth says land or sea; hand-drawn lines and areas add mountains, rivers, lakes and the kind of land.
2. **Ground and water** (`buildPlanet()`): one round mesh each; near coasts the sea floor drops fast, to reduce flicker.
3. **Trees, rocks, grass** (`buildThings()`): random points kept only where the land fits; many copies share one shape (`InstancedMesh`).
4. **Villages:** a fixed number per continent; each new house keeps `0.3 × (size A + size B)` from every other house, and away from docks, the start and landmarks.
5. **Solid things (Dec 8):** houses are boxes and trees are circles in a grid; a step checks only nearby cells.

## Data model

Everything is in browser memory; nothing is saved.

| Thing | What it holds | Who decides online |
|---|---|---|
| traveler (2) | place, facing, moving, flying, boat, look, hat | each computer moves its own |
| flower (up to 700) | place, size, color, time | the host |
| stones / tree | grown or not | the host |
| door (15) | place, continent, visited, rested | the host |
| boat | place, facing, speed, dock | the host moves it; the friend sends rowing |
| album, visited continents | pages, stamps | each computer |

**Messages between the two computers:** `pos` (15 times a second: place, facing, look, hat, room, rowing), `flower`, `sync` (when a friend joins), `wonder`, `call`, `enter`/`exit`, `rest`, `board`/`unboard`, `emote`, `act`, `say` (chat, max 60 letters, max 4 in 3 s), `fish`, `pet`, `time`, `reset`, `full`. Every message is checked; strange ones are ignored (`online.js`, `onMessage()`).

## Edge cases checked (automated, not user tests)

Only one person walking → no flowers; one person on a stone → no tree; only one at a door or boat → a short message; E in the open sea → "Row to a shore"; a friend's Wi-Fi drops → "Your friend left" after 6 s; a third person → "This game already has two travelers"; long or HTML chat → cut and shown as plain text; walking into a house or tree → stops and slides.

## Version log

Some early commit titles were left as "Add files via upload" by mistake; this table is the real record. Later commits have clear titles; see the GitHub history.

| Commit | What changed |
|---|---|
| `267b4de` | README: changed direction to Idea 3 |
| `193a9da` – `057bdc4` | 2D prototype, Steps 1–5 (scene, walking, flowers, hints, sound) |
| `11eef92` | 3D small earth; 2D kept in `v1-2d/` |
| `74e0776`, `7c2ee47` | Phone joysticks, then online play with the full picture |
| `370ad80` | Stones, calling, arrow, limited flying |
| `b9979f7` | `world-3d` merged into `main` |
| visual-pass, real-earth branches | Real coastlines, villages, rooms, painted style, terrain, seasons, boats |
| `7758a00` – `4c96d26` | Dec 6–7: teacher feedback and my own ideas (see tables above) |
| `5626d0a` – `382bf7d` | Dec 7: KayKit trees, softer rivers, new travelers |
| `bd1c93d` – `ec52688` | Dec 8: class play-test fixes, more KayKit shapes |
