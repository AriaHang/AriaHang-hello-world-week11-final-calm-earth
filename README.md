# Calm Earth

**A calm 3D travel game on a small earth, for two friends.** When you walk close together, flowers grow between you, and they stay. Some things only happen when you are both there.

Aria (Xinyu Hang) · SVA MFA Interaction Design · Hello World: The Logic of Interaction · Final project (updated December 7, 2026)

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
| How to play (all of this, in the game) | ⚙️ Settings button | | ⚙️ Settings / "How to play" in the bag |
| Bag (emotes, actions, wardrobe, map, album, how to play) | G | G | G / 🎒 button (bottom right) |
| Emotes: wave, heart, "follow me" | 1 2 3 | 8 9 0 | 1 2 3 / in the bag |
| Actions: jump, spin, dance, high five | 4 5 6 7 | U I O P | 4 5 6 7 / in the bag |
| Say hello to an animal (sheep, deer, duck) near you | click it | click it | click or tap it |
| Chat (quick phrases or your own words) | C (the chat bar at the bottom) | C | the chat bar; 💬 for quick phrases |
| Wardrobe: hair, hair color, skin, coat, hats | H | H | H / 👒 button |
| Fish (by the water; again when the float dips) | F | / | F |
| Album | B | B | B / 📖 button |
| Treasure map | Q | Q | Q / 🗺 button (Esc closes) |
| Sit by the water | stand still by the water with your friend for 2 s | | |
| Start over | R | R | R |
| Sound on / off | M | M | M |

## What works now (Dec 7)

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

**New on Dec 6–7 (after my teacher's feedback, see the decisions table):**
- **Houses no longer overlap**, and there are fewer of them (107 → 62), so villages look less repeated.
- **Less flicker** (z-fighting) on coasts and rivers, and **about 29% fewer triangles** (1.08 M → 0.77 M) so it runs more smoothly.
- **Houses you can visit are easy to spot:** a warm yellow door and a bigger lantern that glows by day too.
- **One kind of sign** for every "together" place: near a door, a boat or the stones, a small round badge floats above it, like a game character you can talk to: "?" when someone is near, and a warm glowing "E" when you are both there and can do it. (Dec 7: it was a long label with "1/2, 2/2"; in my play test it felt too loud.)
- **Small moments instead of tasks:**
  - **Little birds** peck on the ground and fly away when you come close, then land somewhere nearby.
  - **Sit by the water:** stand still together by the sea or a lake, and you both sit down and look out at the water. Walk to stand up.
  - **Say hello to animals:** click a sheep, deer or duck near you. It stops, turns to you, and a heart floats up.
- **Talking without words, and with words:** emotes (wave, heart, "follow me"), actions (jump, spin, dance) and a **high five** that needs both of you; a small **chat** with quick phrases and short messages in bubbles.
- **Hats:** each continent has one hat (chosen by climate, not traditional dress), hanging on the coat hook in that continent's houses. Go in together to find it, then wear it (H).
- **Each continent feels different:** one big natural landmark each (a windmill on a hill, blossom trees, a giant baobab, a tall redwood, a waterfall, a great red rock), a soft color mood, and something in the air (petals, fireflies, warm dust, falling leaves, butterflies, sparkles).
- **A treasure map** (Q) that unfolds: where you both are, the stones, the landmarks (red X), houses, docks, and a "BEEN HERE" stamp on each continent you visited.
- **Rooms have more details:** curtains, a hanging lamp, chairs, cups and flowers on the table, pictures, a shelf, shoes by the door in your two colors, and one thing that fits the place (a ceiling fan, firewood, a hanging plant...).
- **An opening:** the camera flies in to the earth, and the title "Calm Earth" fades in, then fades away by itself.

**New on Dec 7 (my own ideas, after my first play test):**
- **Animals of each continent:** panda (Asia), koala and kangaroo (Oceania), giraffe and elephant (Africa), moose (North America), llama and capybara (South America), penguin (Antarctica). You can say hello to all of them.
- **An album** (B): the first time you meet a kind of animal or catch a kind of fish, it gets a page with a small photo of that moment, where it was and the date. There is no total and no "complete" on purpose.
- **Fishing** (F): by the water, cast, wait for the float to dip, press again. The fish depends on the place (koi, salmon, cod, clownfish, piranha, catfish, pufferfish, sardine, and a rare golden fish). If your friend fishes close by, fish bite twice as fast.
- **How you look** (H): hair style, hair color, skin and coat color, plus the hats. No "boy / girl" choice: any mix is fine.
- **A party-game layout** (after my own play test): a chat bar at the bottom, the chat list on the left (it fades after 12 s), and a bag button on the right with emotes, actions, wardrobe, map, album and the key help. Chat no longer sits above your head; emote bubbles are short (1.5 s) and the two players' bubbles grow away from each other, so they never cover each other.
- **How to play, inside the game:** a Settings button (top right) opens a short guide: walking, what only happens together, the small moments, what is in the bag (map Q, album B…), chat and time.
- **Flying to a friend looks like a party game:** you crouch, curl into a ball and roll through the air with a trail of colored stars, then land with a squash, a bounce and a little puff of dust (a soft "boing"). Online, the friend sees the arc too.
- **Gentler mountains:** they were almost walls (the steepest slope in the Alps was about 81°), so people seemed to walk straight up. Mountain ranges are now twice as wide and lower, with rounder peaks; uphill is slower the steeper it is, and the steepest parts (about 1% of the land) cannot be climbed, so you walk around them.
- **New tree shapes (first step):** round trees and pines now use shapes from the free KayKit Forest Nature Pack (CC0), painted with the game's own colors and a warm brown-orange trunk. Seasons still work on them. More (savanna and jungle trees, rocks, bushes, my own palm, cactus, olive and cypress in the same style, and houses from the Kenney Fantasy Town Kit) come one step at a time.
- **More KayKit shapes (Dec 8):** jungle trees (big blocky crowns), savanna umbrella trees, low tundra bushes and rocks now use KayKit shapes too, in the game's own colors. Triangles about 1.16M → 1.33M.
- **Softer rivers:** rivers lie on the ground (they floated on slopes like a hose) and look like the coast: deeper blue in the middle, light shallow water, a pale rim and a wet sand bank that fades into the grass, with a faint slow shimmer instead of stripes.
- **New travelers:** they now move with the skeleton and animations of Kenney Mini Characters (walk, idle and sit), and are built from our own soft parts: a round head with dot eyes, blush and a small smile, a rounded coat, short legs with shoes and round mittens. Hair, hats, skin and coat colors work as before. Jumps, waves, high fives, rowing and flying are posed by hand on top of the animations.
- **Finding a hat puts it on** right away (the old "Press H to try it on" opened the wardrobe, which was confusing).
- **Winter trees:** round trees drop their leaves and show only a grey-brown trunk and branches (a beige crown looked like a mushroom).
- **Smaller people, houses and animals** (about 75%), and a slower walk, so hills and the land feel bigger; the camera comes closer by itself.
- **Softer shadows and less haze:** a soft violet fill light, so shadows and night are not black; the continent color mood is half as strong.
- **Seasons are easier to see:** blossom trees in spring, deep green in summer, red and gold in autumn, snow falling in winter, and "Spring has come to Europe." when the season changes.
- **Clearer controls:** a single click no longer switches the view (Space or double-click does), so clicks are free for animals. Time-lapse has one speed (6 hours a second was too fast).

### Not done yet (planned)

| Planned | When |
|---|---|
| Fixes from my own play test of the Dec 7 version | Dec 7 – 14 |
| A title font I like for the opening (I tried a script font, Dancing Script, and took it out) | Later |
| Cutting trees to build a cabin (if ever, a light version: build it together, no collecting) | Later (a resource loop would be a task system) |
| Decorating your house | Later |
| Fruit trees (maybe a small "point of interest") | Later |
| Playing alone with a computer friend who walks with you (all "together" rules stay the same) | Later |
| Two players on one iPad (two joysticks) | Later (two devices online already work) |
| A "what is near me" button | Later |
| Sleeping together in a house: wake up to morning and a new photo in the room (a shared memory, not an item) | Later |
| Speech bubbles move apart when two people talk at once | Later |
| A travel journal that records what you found together | Later |
| Small NPC encounters (a few lines of talk) inside houses, in places important to me | Later |
| A tree of our own (plant a tree together at a place that matters) | Later |
| Saving the earth between visits (now it resets when you reload) | Later |
| Time-lapse buttons on phones (now keys only) | Later |
| Sounds that change with place and time (rivers, night) | Later |

### Placeholders (not final)

- **Coastlines are real** (Natural Earth, 1:50m, turned into a 0.5° land map in `earth-data.js`). Mountains, rivers, lakes and kinds of land are drawn by hand from a world map (lines and round areas in `world.js`), not real height or climate data. The goal is that people recognize the big places, not that it is exact.
- Day and night use the real UTC time; the sun's position ignores small effects (like the equation of time). Seasons are simplified (snow line and tree colors by month and latitude).
- **Round, pine, jungle and savanna trees, tundra bushes and rocks** use KayKit shapes, and **the travelers move with Kenney's skeleton and animations** (see credits). **Other trees, houses, lighthouses, animals, stones, the big tree and the travelers are placeholders**: simple shapes made in code with AI help. Houses and lighthouses are generic, not from any one country.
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

## How the world is built (generation and layout)

Everything is made in code when the page opens. A **seeded random** (`worldRandom`, seed 2026) is used, so **both friends' computers build exactly the same earth** without sending it.

1. **Land** (`landAt(n)`): for any point on the sphere, the coast-distance map from Natural Earth says land or sea; hand-drawn lines and areas add mountains, rivers, lakes and the kind of land (biome).
2. **Ground and water** (`buildPlanet()`): one round mesh for the ground (height from `surfaceRadius()`), one for the water. Near the coast the sea floor goes down quickly, so ground and water do not fight for the same pixels (less flicker).
3. **Trees, rocks, grass** (`buildThings()`, `findSpot()`): try random points; keep a point only if the land fits (for example cactus only in desert). Many copies share one shape (`InstancedMesh`), which is much faster to draw.
4. **Villages and houses** (`buildThings()`, Dec 6 rules):
   - A fixed number of villages per continent (`QUOTA`: Europe 5, Asia 6, Africa 4, North America 4, South America 3, Oceania 3), plus a home village near the start.
   - Each village tries to place 2–4 houses around its center. **A new house must keep `0.3 × (size A + size B)` from every other house** (about one house of empty ground). It tries 8 spots; if none is free, the village stays smaller. Result: 62 houses, 0 overlaps.
   - Houses also keep away from the boat docks (0.75), the start (0.8), the stones and the six landmarks (`inClearing()`).
5. **Houses you can visit** (section 7d): the first house of a village can be a visitable house if it is at least 2 units from the other visitable houses on its continent (2–3 per continent).
6. **Landmarks** (`LANDMARKS`, section 7j): six fixed places (latitude, longitude), one per continent. Trees and houses keep a circle around them free.
7. **Animals and birds:** placed by kind of land (sheep on grass, ducks by the shore, birds on open ground). Animals that nobody can see (other side of the earth, or far away in the close view) wait instead of moving, to save time.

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
| Input | Keys, click/tap (animals), touch joystick, buttons (Call, emotes, chat, hats, map) | Device (keyboard, mouse, touch screen) → browser | Built |
| Processing | Walking on the sphere, camera, "together" rule, flowers, stones, calling, flying, houses and rooms, boats, signs, birds, sitting, animals, emotes, actions and high five, chat, hats, landmarks, map | Browser (`world.js`) | Built |
| Change | Positions, flowers, tree, who may fly, rooms, hats and looks, album, fishing | Browser memory (lost when you reload) | Built; saving is planned |
| Output | 3D picture, sound, signs, hints, speech bubbles, friend arrows, map, album | Browser → screen and speakers | Built |
| Online sync | Sends positions (15 times a second) with look and hat, new flowers, calls, emotes, actions, chat, fishing, start over | Browser ↔ browser (WebRTC). PeerJS server only to connect | Built |
| Hosting | Gives the files to browsers | GitHub Pages (server) | Built |
| Saving, a computer friend for one player, journal | — | Browser (saving might need a server) | Planned |

### System diagram in the class format (redrawn Dec 7)

I drew my system on Nov 30 in class but did not take a photo, so I redrew it by hand on Dec 7 in the same four-column format the class used (person, browser, server, service provider). "PS server" means the PeerJS server.

![Hand-drawn system diagram of Calm Earth, Dec 7](docs/system-diagram-hand-dec7.jpg)

A clean computer version of the same diagram, with labels in English and Chinese. Solid boxes are built; dashed boxes are planned (save server) or off (Claude, no AI in the game); the star is the key interaction; yellow notes are open questions.

![Calm Earth system diagram: person, browser, server, service provider](docs/system-diagram-dec7.png)

### How it works (in words)

**Input.** Each player uses the keyboard (W A S D or the arrow keys to walk, E or Enter to act), a mouse click or a tap (to say hello to an animal), or buttons on the screen (emotes, chat, hats, map, album). On a phone there is a joystick on the screen.

**Processing.** All the rules run in the **browser**, in `world.js`. It moves each traveler on the sphere, checks the "together" rule (close to each other, and both doing the same thing), grows flowers, opens doors, rows boats, decides when a fish bites, and moves the camera. `online.js` sends and checks the messages between two players.

**What changes.** The positions of the two travelers, the flowers, the big tree, which houses you visited, your hats and looks, and your album. All of this is kept **in the browser's memory**, so it is gone when you reload.

**Output.** A 3D picture (WebGL), soft sounds made in code (Web Audio), small signs ("Go in together 1/2"), speech bubbles, a paper map and the album, on the **screen and speakers** of each device.

**Where each part runs.** The game runs in each player's **browser**. **GitHub Pages** (a server) only sends the files. When two people play online, their browsers talk **directly** (WebRTC); a **PeerJS server** only helps them find each other. Both computers build the **same earth** from the same random seed, so the earth itself is never sent. There is **no AI** in the game.

**How it will work (planned).** Saving the earth between visits (in the browser first; a server would need accounts and a privacy plan), and a "computer friend" who walks with you when you play alone, so all the "together" rules can stay.

**中文：怎么运作**

**输入：** 每个玩家用键盘（W A S D 或方向键走路，E 或 Enter 互动）、鼠标点击或手指点一下（和动物打招呼），或屏幕上的按钮（表情、聊天、帽子、地图、相册）。手机上有屏幕摇杆。

**处理：** 所有规则都在**浏览器**里的 `world.js` 运行：在球面上移动旅人，检查“一起”的规则（两人靠近、并且都在做同一件事），长花、开门、划船、决定鱼什么时候咬钩、移动镜头。`online.js` 负责两个玩家之间发送和检查消息。

**什么会变化：** 两个旅人的位置、花、大树、去过的房子、帽子和外观、相册。这些都只存在**浏览器的内存**里，刷新页面就没了。

**输出：** 3D 画面（WebGL）、代码生成的柔和声音（Web Audio）、小提示牌（“Go in together 1/2”）、对话气泡、纸地图和相册，显示在每台设备的**屏幕和扬声器**上。

**每部分在哪里运行：** 游戏在每个玩家的**浏览器**里运行。**GitHub Pages**（服务器）只负责把文件发给浏览器。两人联机时，两个浏览器**直接**通信（WebRTC），**PeerJS 服务器**只帮它们找到对方。两台电脑用同一个随机种子生成**同一个地球**，所以地球本身不需要传输。游戏里**没有 AI**。

**以后会怎么运作（计划中）：** 保存地球（先存在浏览器里；存到服务器需要账号和隐私方案），以及一个人玩时有一个“电脑控制的同伴”陪你走，这样所有“一起”的规则都能保留。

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
| **net** | `mode` (`local`, `host`, `guest`), `me` (0 or 1) | Each computer | `world.js`, `net` |
| **traveler, new parts (Dec 6)** | `trying` (a walk key is held), `action` (jump, spin, dance, high five), `emote`, `bubble` (text above the head), `hatId` | Each computer for its own traveler | `world.js`, `act()`, `emote()`, `say()`, `wear()` |
| **sit** | `on` (sitting by the water), `still` (how long both stood still), `seaDir` (which way the water is) | Each computer decides by itself from both positions | `world.js`, section 7h |
| **wardrobe** | `found` (which hats you found) | Each computer (both find it in the same room) | `world.js`, `HATS`, `wardrobe` |
| **bird flock** (12) | `center`, `flying` (time in the air), `from`, `to` | Each computer by itself (not sent) | `world.js`, `groundBirds` |
| **landmark** (6) | `dir`, `kind`, `told` (seen it) | Fixed | `world.js`, `LANDMARKS` |
| **visited** | continents you have been to (for the map stamps) | Each computer | `world.js`, section 7k |
| **album** (Dec 7) | pages: `kind`, `name`, `place`, `date`, `photo` (a small picture) | Each computer; the friend's catches and hellos add pages too | `world.js`, `album`, `addToAlbum()` |
| **fishing** (per traveler) | `phase` (wait, bite, done), `until`, `spot` (the float) | Each computer for its own traveler | `world.js`, section 7l |
| **look** (per traveler) | `hair`, `hairColor`, `skin`, `coat` (numbers) | Each computer for its own traveler | `world.js`, `setLook()` |

The world itself (land, trees, houses, animals) is **not** stored. It is made the same way every time from the land map (`earth-data.js`) and a fixed random seed, so both computers build the same earth.

### What the two computers send each other

| Message | When | What is inside |
|---|---|---|
| `pos` | 15 times a second | my traveler: `dir`, `face`, `moving`, `trying` (a walk key is held, to stand up from sitting), `hat`, `lift` (how high I am when flying), `look` (four numbers: hair, hair color, skin, coat), my place in a room, my rowing direction; from the host also the boat (`dir`, `face`, `speed`) |
| `pet` | I said hello to an animal | the animal's number |
| `emote` | I chose an emote | 0, 1 or 2 |
| `act` | I chose an action | 0–3 (jump, spin, dance, high five) |
| `fish` | I cast, caught a fish, or stopped | `cast`, `got` (and which fish), or `stop` |
| `say` | I sent a chat message | the text (cut to 60 letters; at most 4 are accepted in 3 seconds) |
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

No names, no accounts. Every message is checked (numbers, colors, sizes, known hat names, text length) and strange messages are ignored (`online.js`, `onMessage()`).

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
| Dec 6 | Teacher feedback: keep the calm core, no task system; fix overlapping houses; make visitable houses clear; gentle prompts when close; points of interest instead of tasks; better multiplayer communication; performance. | I made a plan in phases and did **one small change at a time, tested it, then committed it**, so each step is easy to explain and to undo. |
| Dec 6 | Houses: no overlap rule, fewer villages | 53 pairs of houses overlapped and many looked the same. A distance rule is simple to explain and to check (a test script counts overlaps: 0). |
| Dec 6 | Less flicker; simpler small shapes | Flicker came from a very wide camera depth range and surfaces too close together. Small balls (bushes, flowers, wool) used many triangles nobody can see; I kept the big round ones. |
| Dec 6 | One sign style with "1/2, 2/2" | The rule "both of you must be here" was invisible. The count shows it without a task list. |
| Dec 6 | Small moments: birds fly away, sit by the water, say hello to animals | My teacher suggested points of interest. These are things you can notice and enjoy, with no reward and no score. Sitting by the water needs both of you; the birds are just alive. |
| Dec 6 | Single click is free; Space or double-click changes the view | I want to click on things in the world (animals). |
| Dec 6 | Emotes, actions, high five, chat (quick phrases + free text) | Better ways to talk with a friend, like party games. The high five needs both, so it fits "together". Chat is not saved and goes only to the friend. |
| Dec 6 | Hats found in houses, chosen by climate | A light reason to visit houses on every continent, without a shop or a task. Climate, not traditional clothes, so it does not turn cultures into costumes. |
| Dec 6 | Landmarks, color mood and things in the air per continent | Each continent should feel different, like the maps in a racing game. Only nature and plain buildings, no copies of famous buildings. |
| Dec 6 | Treasure map on Q (not Tab) | A map helps people find the landmarks and houses. Tab stays for keyboard users moving between buttons. |
| Dec 6 | Opening fly-in | The earth takes a few seconds to build; an opening makes the start feel intentional. |
| Dec 7 | Animals of each continent + an album without a total | A reason to visit every continent that fits "cozy" (like a museum in Animal Crossing), without a checklist. A total like "12/30" would feel like a task. |
| Dec 7 | Travelers: Kenney's skeleton and animations with my own soft parts (not Kenney's blocky models) | I tried three things: my own bigger-headed version ("like a big-head doll"), Kenney's models made rounder by code (looked melted) and Kenney's skeleton with my own parts. The last one keeps my face, colors and wardrobe, and the walking looks much more alive. |
| Dec 7 | Use free CC0 model packs for trees (KayKit), keep my own colors, and make missing trees myself in the same style | Better-looking trees without losing the game's soft colors and seasons. Only shapes are used, so the whole earth still looks like one world. The data is a small JS file, so the game still opens by double-clicking `index.html`. Trees cost more triangles (0.80M → 1.12M), so I change one kind at a time and check. |
| Dec 7 | Fishing, faster with a friend | A calm thing to do by the water; the friend makes it better, not required. |
| Dec 7 | Looks without a gender choice | People can show who they are with any mix of hair and colors; a two-way choice leaves people out and adds nothing here. |
| Dec 7 | Clearer seasons (seasons were already there) | The real-time seasons were hard to notice. Blossom, falling snow and leaves make them visible. |
| Dec 7 | Not now: cutting trees to build a cabin, decorating houses | Collecting wood is a resource loop, which is the "task system" my teacher asked me to avoid, and it is the biggest change. Kept for later. |
| Dec 6 | Not now: a computer friend for single play, iPad for two on one screen, sleeping for a reward | "Sleep → get an item" feels like Minecraft and turns the house into a task. Single play and iPad are bigger changes; I keep them for later. |
| Nov 30 | Painted style "between" NAIAD and soft 3D: color steps, brush and paper grain, soft shadows, smooth ground, coast foam, new colors from my references; rounder travelers with eyes and scarves; fluffy sheep, deer, ducks, koi, lily pads, grass | I liked the painted feel of my references, not a "3D model" look, and the house colors were too strong. A painted look also leads back to my strength: hand-drawn textures next. |
| Nov 30 | Middle scale: travelers at 55%, camera at about 50°; people now have arms, legs and a backpack; houses have a two-sided roof, door, windows and chimney; gentle coasts instead of cliffs | The 35% version was too small and too top-down; the first version too big and too flat. I asked for the middle. |
| Nov 30 | Travelers made much smaller (35%), with slower walking; flowers much smaller; air glow only in the whole-earth view | After the visual pass, people looked too big next to houses, and flowers were as big as trees. Making people smaller works like a bigger earth, so a continent takes longer to cross (my friend's "too small"), without making the planet heavier to draw. A colored circle under each traveler shows where you are under trees. |

### Feedback from class (Nov 30) → one change at a time

My classmates and my teacher looked at my system diagram and gave me ideas. I changed one thing at a time, tested it, and committed it. "Result" is what I checked; most were checked by test scripts and screenshots, and by my own play test on Dec 7, **not yet by new players**.

| Feedback (from) | What I changed | Result | Commit |
|---|---|---|---|
| Day and night, time zones, seasons (classmates) | Sun, night lights and seasons follow the real clock; later blossom, falling snow and leaves | Same place looks different in Jan, Apr, Jul, Oct (screenshots) | real-earth branch, `4c96d26` |
| Houses overlap and repeat (teacher) | A spacing rule for houses, fewer villages | 53 overlapping pairs → 0; 107 → 62 houses | `7758a00` |
| Flicker on coasts (z-fighting) (teacher) | Camera depth range changes with the view; sea floor lower at coasts | Still to check on a real screen (my software test cannot show flicker) | `925b2f4` |
| Performance, too many polygons (teacher) | Simpler small shapes; hidden animals wait | 1.08 M → 0.77 M triangles | `dd6eb35` |
| Make houses you can enter clear; gentle prompts (teacher) | Yellow doors, a bigger lantern; one sign style "Go in together 1/2" | Sign shows 1/2 and 2/2 (screenshots) | `69118a9`, `579163f` |
| Points of interest, not tasks (teacher) | Birds that fly away, sitting by the water, saying hello to animals | Each works alone and online (test scripts) | `69d9174`, `c1061a4`, `b1fe0bb` |
| Talk to your friend: emotes, chat, "follow me" (teacher) | Emotes, actions, high five, chat with quick phrases | Works online; chat limits work | `6ac1b0f`, `3b6c0ae`, `8946531` |
| Clothes, a map, an opening, each continent different (classmates) | Hats in houses, looks, treasure map, opening fly-in, landmarks and color moods | Screenshots | `6d55551`, `dc0fff8`, `5577d09`, `5becc5f`, `08eb03f` |
| Fishing; a museum of animals; animals per continent (classmates) | Fishing; an album with photos; panda, koala, kangaroo and more | 9 animals and fish go into the album (test) | `0d1d832`, `48b002e` |
| Cut trees and build a cabin (classmates) | **Not done (decision):** it is a resource and task loop | In the planned list as "maybe a light version later" | — |
| Fruit trees (classmates) | Not done yet | In the planned list | — |

### Feedback from the class play test → fixes

Classmates played the game in class and told me what went wrong. These are their words (shortened), written down after the play test. I fixed one thing at a time, tested it with scripts and screenshots, and committed it. **Not yet re-tested by the same classmates.**

| Feedback (classmates, after playing) | What I changed | Result (how I checked) | Commit |
|---|---|---|---|
| The circle under the character is too strong, and sometimes it is on top of the character, mostly on hills | The circle is drawn after the ground and trees but before the travelers; smaller and lighter (opacity 0.75 → 0.45); number labels closer to the head | On a hill in the Alps, the circle stays under the feet (before/after screenshots) | `bd1c93d` |
| You can walk through houses and trees | Houses are solid boxes (turned like the house), trees are solid circles around the trunk; you slide along them. Trees right by doors, docks and the start are left out so they never block them | Walking into a house from behind stops at the wall; walking at a tree goes around it (test script) | `0eedd83` |
| Going into a house should happen at the door, and it often did not work | "At the door" is a little bigger (0.25 → 0.3), and you stand in front of it now (solid house). Pressing E beside a house you can visit says "Go to the yellow door to go in." | Hint by the wall, enter at the door (test script) | `0eedd83` |
| Getting on the boat often did not work | Standing at the land end of the dock also counts as "by the boat", for both players | Boarding works at all four tested docks (test script) | `0eedd83` |
| The character gets stuck on some shores and some ground | If you end up in the shallow water at the edge, you can always walk back inland; when a way is blocked, you slide more to the side (up to 86°) | Walking inland from the water's edge works (test script) | `0eedd83` |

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
- **Dec 6–7:** I read my teacher's feedback, decided the order of work and which ideas to keep or leave for later (hats by climate, no sleep reward, map, opening, actions like party games), and played the new version myself. Claude made the gap analysis and plan, wrote the code one small change at a time, checked each change with test scripts and screenshots, and updated this README. Things that only a real screen can show (flicker, smoothness) were left for me to check on my Mac.
- **Automated checks by Claude, not user tests:** both walking close → flowers; one walking → no flowers; one person on a stone → no tree; both → tree; far call → flying offer; close call → no offer; rest time works; a friend who disappears is noticed after 6 seconds; strange network messages are ignored. These ran in a fake two-tab setup, not on two real computers.

### Edge cases

- **Normal case:** two players walk close together → flowers grow and stay. ✔
- **Found in my own test (Nov 30):** I could not find the together stones. A house and a tree were placed right on top of them. Fixed (see version log).
- **Edge cases handled:** only one player by a boat → "The boat needs both of you."; E in the open sea → "Row to a shore, then press E to get off."; rowing into land → the boat stops; nobody can fly to a friend in a boat (they would land in the sea); only one player at a door → "The door opens when you are both here."; only one player walks → nothing grows; players walk into each other → they are gently pushed apart; a window loses focus while a key is down → keys are cleared; someone is on one stone alone → one quiet hint; a friend's Wi-Fi drops → after 6 s, "Your friend left", and traveler 2 goes back to the arrow keys; a third person opens the link → "This game already has two travelers".

- **Dec 6 checks (automated):** house overlaps = 0; E at the start still calls (no door too close); birds land on land, not in the sea; sitting: both sit after 2 s, a walk key stands both up, also when the sea stops you; the same on both computers online; clicking an animal too far → "Walk closer to say hello."; typing in the chat does not move the traveler; a long message is cut to 60 letters; `<b>` in a message shows as plain text; 10 fast messages → only 4 accepted; high five only when both choose it while close; a friend's hat shows online.

### Known issues (Dec 7)

- Signs and hearts fade with the frame rate, so on a very slow computer they fade slowly.
- The color mood is a CSS layer over the whole picture; it also tints the travelers a little.
- After the landmarks were added the random world changed a little: 15 visitable houses (was 16), and the nearest house is about 1.3 units from the start.
- Animals and birds are not sent online, so the two screens can show them in slightly different places.
- The album is not saved: it is empty again after a reload.
- More things I found in my own play test will be added here.

### Still to check

- Online play on different networks (some school or company Wi-Fi blocks direct connections).
- Speed and performance on an older laptop and on phones.
- Whether the new stones, calling and flying feel like "connection" to real players. I need a proper observation with one clear task.
- Sound volume and whether the tones get annoying.
- Accessibility: playing with sound off, color-blind check, and touch targets on phones.
- Flicker and smoothness (30–60 fps) on my Mac and on an older laptop; the new things in the air and the opening on a phone or iPad.
- Whether the signs, birds, sitting and high five make "together" clearer for real players.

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
| `7758a00` | main | Houses: no overlaps, fewer villages (107 → 62 houses, 53 → 0 overlapping pairs) | Teacher feedback (Dec 6) |
| `925b2f4` | main | Less flicker: camera depth range changes with the view, lower sea floor at the coast, rivers a little higher | Teacher feedback |
| `dd6eb35` | main | Performance: simpler small shapes, hidden animals wait (−29% triangles) | Teacher feedback |
| `69118a9` | main | Visitable houses: yellow door, bigger lantern | Teacher feedback |
| `21309b6` | main | Single click no longer switches the view; clearer key help | I want to click on things |
| `b156d04` | main | Time-lapse: only off / 1 hour per second | 6 hours a second was too fast |
| `579163f` | main | One kind of sign for doors, boats and stones (1/2, 2/2) | Teacher feedback: gentle prompts |
| `69d9174` | main | Little birds that fly away; fix: dark doors (color buffer size) | Points of interest |
| `c1061a4` | main | Sit by the water together | Points of interest |
| `cf227ec` | main | Rooms: more small details | My own feedback |
| `b1fe0bb` | main | Say hello to animals (click) | Points of interest |
| `6ac1b0f` | main | Emotes: wave, heart, follow me | Teacher feedback: multiplayer |
| `3b6c0ae` | main | Chat: quick phrases and short messages | Teacher feedback: multiplayer |
| `8946531` | main | Actions: jump, spin, dance, high five | Like party games; the high five needs both |
| `6d55551` | main | Hats: one per continent, found in houses | My idea: clothes per continent |
| `08eb03f` | main | Landmarks, color mood and things in the air per continent | Each continent should feel different |
| `5577d09` | main | Treasure map | My idea: a map that unfolds |
| `5becc5f` | main | Opening fly-in and title | My idea: an opening |
| `e2365cb` | main | README: Dec 6–7 changes, how the world is built, new data and messages, privacy, known issues | Documentation for Dec 7 |
| `48b002e` | main | Animals of each continent, and an album | My idea: animals per continent, a museum |
| `0d1d832` | main | Fishing | My idea |
| `dc0fff8` | main | Wardrobe: hair, hair color, skin, coat | My idea: choose how you look |
| `4c96d26` | main | Seasons easier to see | Seasons were there but hard to notice |
| (this) | main | README: Dec 7 features | Documentation |

(Earlier commits on `main` are the November 23 proposal.)

## Sources and credits

- **Made by:** Aria (Xinyu Hang): idea, design decisions, testing. Code, the land map script and placeholder 3D shapes written with Claude (Anthropic).
- **Shapes drawn by hand:** mountain ridges, rivers, lakes and areas of each kind of land were traced roughly from a world map (my own approximation, not a dataset).
- **Map data:** coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain), 1:50m land, through [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 (ISC license). I turned it into `earth-data.js` with a small script.
- **Libraries (in `lib/`, MIT license):** [three.js](https://threejs.org/) r128 (3D), [PeerJS](https://peerjs.com/) 1.5.4 (online connection), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase (QR codes). License files are in `lib/`.
- **Travelers:** skeleton and the walk, idle and sit animations from [Kenney Mini Characters](https://kenney.nl/assets/mini-characters) 2.0 by Kenney ([kenney.nl](https://www.kenney.nl)), CC0 1.0, taken out by `models/kenney_rig.py` into `models/kenney-rig.js` (no Kenney meshes or textures are used). The body parts, face, hair and hats are my own. Rounded boxes use `RoundedBoxGeometry` from the three.js r128 examples (MIT, `lib/`).
- **3D models:** round, pine, jungle and savanna tree, bush and rock shapes from the [KayKit Forest Nature Pack](https://kaylousberg.itch.io/kaykit-forest) 1.0 (free version) by Kay Lousberg ([kaylousberg.com](https://www.kaylousberg.com)), CC0 1.0. Converted by `models/kaykit_convert.py` into `models/kaykit.js` (split into trunk and leaves, recolored in the game).
- **Service:** the free PeerJS cloud server (0.peerjs.com) helps two devices find each other. Google's public STUN server is used by WebRTC for the same reason.
- **Inspiration (nothing copied):** *NAIAD* (calm exploration), *Sky: Children of the Light* (suggested by my friend), *Journey*, *Pikmin Bloom*, and several "little planet" web demos I saw on Xiaohongshu (their authors' work; used only as a style reference).
- **Sounds:** all made in code. **Fonts:** only fonts already on your device; no font files in this repository.

## Privacy

- No accounts, no names, no saving. Everything is in the browser's memory and is gone when you reload.
- Nothing goes online until someone presses **Play with a friend** or opens an invite link.
- When you play online, the PeerJS server and STUN server see your device's IP address while connecting. After that, the two devices send only game messages (positions, flowers, calls, emotes, actions, hats, "start over"; full list in the data model above).
- **Chat** messages go straight from one device to the other (peer to peer). They are **not saved anywhere**, not on a server and not in the browser; they disappear from the screen after 5 seconds. They are shown as plain text (never as web code), at most 60 letters.
- Messages from the other device are checked (numbers, colors, sizes) and strange messages are ignored.

## Accessibility (first check)

- Fully playable with a keyboard; buttons have a visible focus ring.
- Travelers have numbers, not only colors. The friend arrow has the number too.
- Everything important is shown as text (hints, prompts), not only sound; sound can be turned off.
- With "reduce motion" on, the camera changes view without a long animation, the opening does not fly in, and arrows and text don't pulse.
- New buttons (emotes, chat, hats, map) have text labels for screen readers and work with the keyboard, mouse and touch. The map opens with Q, not Tab, so Tab still moves between buttons.
- Signs say the key and what happens in words, not only with an icon.
- Shadows are only drawn in the close view, to keep it smooth on slower computers. Still to check on an older laptop and phones.
- To do: test with real color-blind players, screen readers (the 3D world is not described yet), and phone touch sizes.

## Files

```
index.html     the page
earth-data.js  the land map (from Natural Earth)
style.css      the look of the page
world.js       the 3D world and all game rules
online.js      play with a friend online, touch joystick
lib/           three.js (+ its RoundedBoxGeometry), PeerJS, qrcode-generator (+ licenses)
models/        free CC0 assets as small JS data (KayKit tree shapes, Kenney skeleton and animations) and the scripts that convert them
v1-2d/         the first 2D prototype (Steps 1–5), kept as a record
docs/          the November 23 proposal, the system map, the dry-run plan and user test sheet
```

Every folder has one job: the root holds the game itself (open `index.html`); `lib/` holds the three libraries I did not write, with their licenses; `models/` holds free CC0 assets (tree shapes, a skeleton and animations) and the scripts that convert them; `v1-2d/` is the first 2D prototype (Steps 1–5), kept on purpose as a record of the process; `docs/` holds the proposal, diagrams, notes and test sheets. There are no old prompt files or unused ideas in the repository.
