# Calm Earth

**A game about exploring a small earth with your friend.** Walk together, try things, and see what happens. Some things only happen when you are both there.

**Play:** https://ariahang.github.io/AriaHang-hello-world-week11-final-calm-earth/ · press the yellow **Play with a friend** button and let your friend scan the QR code. **2 players.**

Aria (Xinyu Hang) · SVA MFA Interaction Design · Hello World: The Logic of Interaction · Final project, December 2026

## The world

A small earth with real coastlines, mountains, rivers and the animals of each continent. Day, night and the seasons follow the real clock where you stand. There are no tasks, timers or scores: when two travelers walk side by side, flowers grow between them and stay, so the earth slowly becomes a record of your trips.

## Things to do

| Activity | Alone | Needs both of you | How |
|---|---|---|---|
| Walk and explore every continent | ✓ | | W A S D / arrow keys, or the joystick on a phone |
| Grow flowers | | ✓ | Walk side by side, both moving |
| Grow the big tree | | ✓ | Stand on the two glowing stones, one each |
| Visit a house, find a hat, rest on the sofa | | ✓ | Both at the yellow door, then E |
| Open a chest in a house: a souvenir for the Bag, or something to wear | | ✓ | Both by the chest, then E |
| Sit on a chair, lie on the bed | ✓ | | E by it, inside a house |
| Sail to another continent | drifts slowly | ✓ to get on, 5× faster rowing together | Both at a dock, then E |
| Call your friend and fly to them | | ✓ | E to call when your friend is far away or can't see you; they answer |
| Sit by the water | | ✓ | Stand still together by the sea or a lake |
| High five | | ✓ | Both choose it in Emotes, close together |
| Hold hands | | ✓ | Stand or walk right next to each other: each reaches out to the friend (Dec 14) |
| Fish | ✓ | faster together | F by the water; press again when you see "!" |
| Say hello to animals (they go into your album) | ✓ | | Click or tap an animal near you |
| Change your look, wear the hats you found | ✓ | | Wardrobe (H) |
| Emotes, actions, chat | ✓ | | Emotes (G), chat (C) |
| Map (with a star on each continent you have been to), album, your own photos, the bag | ✓ | | Map (Q), Album (B), Photo (K), Bag (J) |

A round **co-op badge** floats over things you do together: a circle in two halves, "1" and "2". Your half lights up when you are there; when both of you are, it closes into a glowing key.

## Play with a friend

1. Open the game and press **Play with a friend** (the yellow button at the top).
2. Your friend **scans the QR code** with a phone, or you **copy the link** and send it.
3. Your friend joins the same earth on their own device as traveler 2. You see "Your friend joined!"
4. Explore together. Computers, iPads and phones can play together. **Up to 2 travelers.**

No friend online? Two people can also play on **one computer**: traveler 1 uses W A S D and E, traveler 2 uses the arrow keys and Enter.

<details>
<summary><b>All controls</b></summary>

| Action | Traveler 1 | Traveler 2 |
|---|---|---|
| Walk (and row a boat) | W A S D | Arrow keys |
| Call · go in a door · get on a boat (both stand there) | E | Enter |
| Look closer / whole earth | V or double-click (Space from far away) | |
| Jump (over steep bits and small trees) | Space (close up) | Right Shift |
| Emotes (with actions) · Wardrobe · Map · Photo · Bag · Album | G · H · Q · K · J · B | G · H · Q · K · J · B |
| Emotes · actions (jump, spin, dance, high five) | 1–3 · 4–7 | 8 9 0 · U I O P |
| Chat · fish | C · F | C · / |
| Time-lapse · next month · back to now | T · Shift+T · N | |
| Sound · start over | M · R | |

**How to play** (top right) explains everything in the game too.
</details>

**Run it yourself:** `git clone https://github.com/ariahang/AriaHang-hello-world-week11-final-calm-earth.git`, then double-click `index.html`. No install and no server.

## How it works

![Hand-drawn system diagram of Calm Earth: person, browser, server, service provider](docs/system-diagram-hand-dec7.jpg)

- **Input:** keyboard, mouse or touch, and the buttons on screen.
- **Processing:** all rules run in each player's browser (`world.js`); `online.js` sends and checks messages.
- **What changes:** positions, flowers, the tree, visited houses and looks live in browser memory and reset on reload. The album, the Bag, the things you found and the continents you have been to are saved in your own browser (localStorage), so they are still there next time.
- **Output:** a 3D picture (WebGL), sounds made in code, signs and bubbles.
- **Where it runs:** GitHub Pages only sends the files. Online, the two browsers talk directly (WebRTC); the PeerJS server only helps them find each other. Both computers build the same earth from one random seed, so the earth is never sent.

The key rule, in `growFlowers()` (`world.js`). The stones, doors, boats and the high five use the same idea:

```js
// "Together" = close AND both walking. One person alone grows nothing.
if (!isTogether() || !a.moving || !b.moving || a.flight || b.flight) { lastSpawn = null; return; }
```

Data model, network messages and how the world is generated: [docs/process.md](docs/process.md).

## User testing and feedback

### Bruno (instructor), Dec 7, in class

Bruno played on my laptop, then joined from his phone by scanning the QR code, and we sailed a boat together. What happened:

| What I saw or heard | Status | Commit |
|---|---|---|
| He found the QR join only at the end of my demo ("that QR code was really cool… you didn't show me until the end") | Fixed: "Play with a friend" is the yellow button at the top; the panel says "Up to 2 travelers" | `633a250`, `e2664eb` |
| He asked how many people can join | Fixed: the panel and this README say 2 | `633a250` |
| Shadow performance (shadow map 2048); the far-view shadows were black and jumpy | Fixed: no shadows in the far view, 1024 up close | `83cef6e` |
| On his phone the screen looked tiny | Partly fixed: the phone layout no longer overlaps; the top buttons are still small | `e2664eb` |
| "It needs both": at first it was not clear that a thing needed two people | Planned: show a waiting state when one person is there | — |
| Too many choices ("choice paralysis") | Planned: find which signs and make the order clearer | — |
| It feels a little crowded ("you get stuck in between trees") | Planned: about 20% fewer decorative houses and forest trees | — |
| The README should be simple: the world, the activities, one or two players, how to connect | Done: this page | (this change) |
| "I don't think you need more interactions… just polish the ones" | My plan now: polish, no new features before the final | — |

He also sent a pull request (#3) that made the opening smooth and fixed a memory leak; I merged it.

### Classmates, Dec 7, in class

Classmates played the game and told me what went wrong. I fixed one point at a time and checked each with test scripts and screenshots. **Not yet re-tested by the same classmates.**

| Feedback | What I changed | Commit |
|---|---|---|
| The circle under the character is too strong, and on hills it covers the character | Drawn under the travelers, smaller and lighter | `bd1c93d` |
| You can walk through houses and trees | Houses and trees are solid; you slide along them | `0eedd83` |
| Going into a house only works at an exact spot | A slightly bigger door area; beside the house, E says "Go to the yellow door" | `0eedd83` |
| Getting on the boat often did not work | Standing at the land end of the dock also counts | `0eedd83` |
| The character gets stuck on shores and some ground | You can always walk back inland | `0eedd83` |
| "Everything in one bag" does not make sense | Four buttons on the right: Emotes, Wardrobe, Map, Album | `633a250` |
| "I can't close this, there's no close button" | Every panel has the same ✕ Close at the top right | `633a250` |
| Why is it so dark? (it was night) | Waiting: I will test night with more people first | — |
| How do I fish? When do I press? | A clearer bite (the float bobs, bubbles come up, "A bite! Press F now!"), and fishing starts anywhere near the sea or a lake (Dec 13, after my own play test too) | `d13ac69` … `38c3f37` |
| I want a real jump; make it more surprising, even ridiculous | Later, after the course | — |

### More classmate feedback, Dec 7 (Bruno's class)

What classmates asked for the same day (in my words; part of the class was not recorded):

| Feedback | What I did | Commit |
|---|---|---|
| Add small games along the way, like *It Takes Two* | Not added this time. Following Bruno ("you have a lot of interactions… just polish"), I made the existing ones better first: fishing is easy to start, the fish jumps out with a name card, emotes use drawn icons, the album keeps your pages | `d13ac69` … `c28928e` |
| A real jump, to get over rocks and hills ("Jump is only an animation") | Close up, Space jumps (right Shift for traveler 2, a Jump button on phones). In a jump you get over steep ground and small trees; houses, big trees and the sea still stop you. V now switches the view | `9dcaa3d` |
| Photo check-in | K or the Photo button saves what you see as a page in the album | `73591e2` |
| Open world, exploring | Not added as something new; Bruno: the game is already "about exploring with your friends" | — |

### Remote online test with a friend, Nov 29

A friend and I played online from far away, each on our own device. This is why the game is online at all. My friend's feedback (close to their words, translated): add more to explore, like stepping on something to trigger an interaction; the land is too small and finished fast; more detail; more connection between the two players; look at *Sky: Children of the Light*.

What I changed: the two glowing stones, calling and flying to your friend, slower walking, then bigger and more detailed continents. I did not write down what my friend did while playing, only the feedback afterwards; next time I will. More in [docs/process.md](docs/process.md).

## Process, a decision, a success and a limitation

**Final presentation (Dec 14):** [docs/presentation.pdf](docs/presentation.pdf), 12 slides; the speaker notes are in the online deck.

**Stopping date: December 13, 2026.** After that day only fixes, documentation and rehearsal, with small exceptions I chose on the morning of December 14 after a last play test: holding hands when you stand or walk side by side, a "No hat" choice, and calling when your friend can't see you. The same play test also took out the landing dust and every jump sound, and made the background sound softer (it sounded like a computer fan). See *Last play test* below. What people did at the Dec 7 dry run, the one change I chose and what I leave alone: [docs/dry-run.md](docs/dry-run.md).

- **Nov 29:** changed from my first idea to "travel together"; chose walking together (calm, continuous) over pressing at the same time. 2D prototype → 3D small earth → online play, because my friend lives far away.
- **Dec 6 – 8:** my teacher's and classmates' feedback, one small change at a time, tested, then committed. Free CC0 models (KayKit trees, Kenney animations), always recolored to my palette.
- **Dec 12 – 13:** polish only (Bruno: "you have a lot of interactions… just polish"): performance, panels, phone layout, icons drawn for the game. My own play test: fishing was hard to start (fixed), a fish jump and a name card for each catch, and a photo button from classmate feedback.
- **Dec 13 – 14 (last night):** classmates said many things "could not be touched", so inside the houses you can now sit, lie down and open a chest together. Then one look for the whole game, from my own references (cute, round game type and picture maps): see *Final polish* below.

**One decision:** nothing important works alone. Flowers, the stones, doors and boats need both players; fishing is only faster together. This keeps "together" at the center without tasks or scores.

**One success:** I kept my idea from the proposal to the end: most interactions only happen when **both** players are there (flowers, the stones, doors, boats, the high five). Along the way I was tempted to make it a one-player game, but I kept it for two, because playing together is the point.

**One limitation:** only the album, the Bag, the things you found and the continents you visited are kept (in your own browser); flowers and visited houses reset on reload. And with the time I had, the visuals and some interactions are not as fine as I wanted. With more time I would make both more detailed.

**Next (ideas I wrote down):** when you have been everywhere, maybe a choice to start a fresh journey (not decided yet); seeds from the chests that you plant together; a meal to share in some houses; small games along the way (classmates); a real map division of regions.

**Known issues:** animals and birds are not sent online, so two screens can show them in slightly different places; some school Wi-Fi blocks direct connections; smoothness still needs checking on an older laptop. In the close view the shadow pass still draws every tree on the earth (about 1,900 trees, 600,000 triangles), because each kind of tree is one instanced mesh; splitting them by area would fix it, but it is too big a change for the last day.

**A method others can reuse:** [docs/notes-performance.md](docs/notes-performance.md): warm up before the game starts, never make new geometry every frame, and keep shadows only where they matter.

## Final polish (Dec 13 – 14), before and after

My own play test and classmates' notes: the text looked like a browser default, the panels did not belong to the game, the map looked like a retro game, and on a phone or iPad some things sat on top of each other. Each change was tested and committed on its own.

**Type and spacing.** Two free fonts that come with the game (Darumadrop One for titles and names, Nunito for reading), five sizes (12/14/16/20/28) and five spaces (4/8/12/16/24) for every panel. The place name (Europe…) is bigger, because classmates missed it. *Alternative I considered:* a serif, and two other rounded pairs (Fredoka + Nunito, Baloo 2 + Nunito); I compared all of them in real screenshots and kept the one with the most hand-made title and the clearest small text.

![Before and after: type and spacing](docs/images/compare-type.jpg)

**Map.** From brown "treasure" paper to a bright picture map: blue sea, sand, green land, pink name tags, pins for the two of you, a star where you have been (now remembered).

![Before and after: the map](docs/images/compare-map.jpg)

**Panels.** The big panels are frosted glass, like the buttons on the right, with one corner size (16px) for every box and button.

![Before and after: the album panel](docs/images/compare-album.jpg)

**Phones and tablets.** A test opens the hint, a prompt, two chat lines, Jump and Call at once and measures every pair of boxes on iPhone 13, iPhone SE and iPad, upright and sideways. Before: overlaps on every device. After: none.

![Before and after: iPad](docs/images/compare-ipad.jpg)

**Inside the houses.** You sit on the seat (not in it), the bed fits two travelers, and the walls no longer shimmer while you walk (the toon light changed in steps, and pixels at a step flipped as the camera moved; the room now uses smooth light).

![Before and after: the bed](docs/images/compare-bed.jpg)

**Last play test (Dec 14, morning).** I played it once more, with a friend, and fixed what bothered us:

- Jumping no longer leaves a ring of yellow-looking dust, and makes no sound when you jump or land (also inside the houses). The star trail behind a long flight is gone too.
- The background sound was a looping noise that sounded like a computer fan. Now, when you are not walking together, there is only a very soft wind (about a third as loud, slowly rising and falling). I tried soft notes now and then instead, but they made you sleepy.
- Walking together made a long note very often and was too busy; one slow note a second was sleepy. Now each new flower plays the next note of a little tune that walks up and down the scale, as a short soft pluck, about three notes a second at most.
- You can call your friend to fly to you whenever they cannot see you on their screen, not only when you are very far apart (my friend's idea).
- "No hat" in the wardrobe: the travelers always wore a hat; now you can take it off.
- Hold hands (the one new feature after the stopping date): standing or walking right next to each other, each traveler reaches out to the other.

**Performance check (Dec 14).** Measured in a test browser: no memory growth while walking together for 15 s (Bruno's line fix holds), nothing loaded that is not used. The biggest per-frame cost in code was the 360 animals, which made about 4,000 throwaway objects every frame; they now reuse a few, with exactly the same result (checked with the same random numbers) and about 14% less time. Still open: tree shadows (see *Known issues*).

## AI use and credits

- **I did:** the idea and all direction changes, the core rule, which feedback to follow and which ideas to leave out, the visual direction, the hand-drawn system diagram, the tests with real people, and choosing every version.
- **Claude (Anthropic) did:** wrote most of the code from my decisions, made the placeholder shapes and the icons, compared options, ran automated tests in a test browser, and helped me write the docs in simple English.
- **There is no AI inside the game.** Nothing is sent to an AI service while you play.

**Sources:**
- **Map:** coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain) via [world-atlas](https://github.com/topojson/world-atlas) 2.0.2 (ISC); mountains, rivers and kinds of land traced roughly by hand.
- **Libraries (MIT, in `lib/` with licenses):** [three.js](https://threejs.org/) r128 (and its RoundedBoxGeometry), [PeerJS](https://peerjs.com/) 1.5.4, [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4.
- **3D:** trees, bushes and rocks from the [KayKit Forest Nature Pack](https://kaylousberg.itch.io/kaykit-forest) by Kay Lousberg (CC0); the travelers' skeleton and walk, idle and sit animations from [Kenney Mini Characters](https://kenney.nl/assets/mini-characters) by Kenney (CC0). Recolored in the game; the travelers' bodies, faces, hair and hats are my own. Conversion scripts are in `models/`.
- **Performance fix:** `warmup.js` and the dotted-line fix by my instructor Bruno Kruse, [pull request #3](https://github.com/AriaHang/AriaHang-hello-world-week11-final-calm-earth/pull/3).
- **UI icons:** drawn for this game as small SVG pictures in `index.html`, not phone emoji.
- **Service:** the free PeerJS server and Google's public STUN server, only to connect two devices.
- **Inspiration (nothing copied):** *NAIAD*, *Sky: Children of the Light*, *Journey*, *Animal Crossing*, *It Takes Two*, party games like *Eggy Party*. **Sounds:** made in code.
- **Fonts (SIL Open Font License, in `fonts/` with licenses):** [Darumadrop One](https://github.com/ManiackersDesign/darumadrop) by Maniackers Design for titles and names, [Nunito](https://github.com/googlefonts/nunito) by Vernon Adams and others for all other text. Copied from the [Fontsource](https://fontsource.org/) packages (Latin letters only); they load from the game itself, not from the internet.

## Privacy and accessibility

- No accounts, no names. The only things saved are your album, your bag, the things you found (hats, things to wear) and which continents you have been to (the stars on the map), and only in your own browser (localStorage); they are never sent anywhere. Nothing goes online until someone presses **Play with a friend**. While connecting, the PeerJS and STUN servers see your IP address; after that, only game messages go between the two devices.
- **Chat** goes straight from one device to the other and is not saved anywhere; it is plain text, at most 60 letters. Strange messages from the other device are ignored.
- Fully playable with a keyboard; buttons have a visible focus ring and text labels. Travelers have numbers, not only colors. Hints are text, not only sound; sound can be turned off. "Reduce motion" turns off the fly-in and pulsing.
- To do: test with color-blind players, screen readers and more phones.

## Files

```
index.html, style.css   the page (and the icons)
world.js                the 3D world and all game rules
online.js               online play, panels, touch joystick
warmup.js               draws everything once before the opening (Bruno's PR #3)
earth-data.js           the land map (from Natural Earth)
lib/                    libraries I did not write (+ licenses)
models/                 free CC0 shapes and animations as small JS data, and the scripts that convert them
v1-2d/                  the first 2D prototype, kept as a record
fonts/                  the two fonts (Darumadrop One, Nunito; OFL licenses inside)
docs/                   proposal, hand-drawn system diagram, process record, performance notes, dry-run plan and dry-run record (dry-run.md)
docs/presentation.pdf   the slides I showed on December 14
docs/images/            before-and-after pictures for this README
.git/                   (hidden) Git's own history of the project; no keys or secrets are stored anywhere
```
