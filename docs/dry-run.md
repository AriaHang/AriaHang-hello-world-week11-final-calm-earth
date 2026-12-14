# Dry run (Dec 7): what people did, my one change, what I leave alone

The plan I brought to class (demo steps and a test sheet) is in [dry-run-dec7.md](dry-run-dec7.md).

**How this was recorded.** Dec 7 was a workshop: the class and Bruno played Calm Earth and we talked about it together. We did not fill in cards, so there is no card photo. What follows is from **my own notes** of what people did and said, not their written words.

## What people did (from my notes)

| What I saw | The question behind it |
|---|---|
| It was not clear at first that a door, a boat or the glowing stones needed two people. | What do I do here? |
| Players pressed F to fish and could not tell when to press again. | Did it work? |
| Bruno joined from his phone with the QR code, but only at the end of my demo, because the join was easy to miss. | What do I do here? |
| Players could not close a panel ("there's no close button"). | What do I do here? |
| Players walked through houses and trees, got stuck on shores, and missed the exact spot to enter a house or a boat. | Did it work? |
| Players said Jump was "only an animation" and wanted to get over rocks and hills. | Did it work? |
| Players asked for small games along the way, like *It Takes Two*, and a photo check-in. | (an idea, not a problem) |

## The one change, and why

**Make "this needs both of you" visible: the co-op badge** (`7a91f50`). Over a door, a boat or the glowing stones, a round badge shows two halves, "1" and "2". Your half lights up when you are there; when both of you are, the halves close into one glowing key with a small bounce.

Why this one: the whole game is built on "nothing important works alone", and the most basic problem I saw was a player not knowing a thing needed two. The badge answers both questions at once: *what do I do here* (bring your friend) and *did it work* (the key appears). It uses numbers as well as colors, so it does not depend on color alone.

I fixed the smaller problems too, one change and one test at a time (fishing feedback, the yellow join button, Close on every panel, solid houses and trees, a real jump, a photo button). Each is listed with its commit in the README.

## What I leave alone, and why

- **Small games along the way** (*It Takes Two*). Bruno: "I don't think you need more interactions… just polish the ones." I made the existing ones clearer first.
- **A bigger open world.** The game is already about exploring with a friend; more content would mean less polish.
- **Meals in the houses, seeds to plant.** Inside a house, sitting and lying down together is enough; meals and seeds stay as ideas in the README.
- **T stays a time-lapse.** I tried T as a day/night switch and went back: the sun follows the real clock, and T only speeds it up.
- **The night stays dark.** It follows the real time where you stand. I want to test it with more people before I change it.
- **Tree shadows.** Up close the shadows still draw every tree on the earth. Fixing it means splitting the trees by area, too big a change before the final.
- **Sharper versus faster on Retina screens.** I kept the full pixel ratio, so the picture stays sharp; it makes no difference on a projector.
- **Animals online.** They are not sent between the two devices, so two screens can show them in slightly different places.

## Stopping date

**December 13, 2026.** After that day, only fixes, documentation and rehearsal. Small exceptions, my own choice on the morning of December 14 after a last play test: the two travelers hold hands when they stand or walk side by side, the wardrobe has "No hat", and you can call your friend whenever they can't see you.
