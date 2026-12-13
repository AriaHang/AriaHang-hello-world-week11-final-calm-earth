# Notes: making a three.js game run smoothly

What I learned from my instructor Bruno Kruse's pull request
[#3](https://github.com/AriaHang/AriaHang-hello-world-week11-final-calm-earth/pull/3)
(merged Dec 12) and his class feedback. I keep these for my next 3D game.

These are general methods. They work in any three.js project, not only in Calm Earth.

## 1. Warm up before the game starts

**Problem.** The first time the browser draws a new kind of object, it must prepare a
small program for the graphics card (a *shader*) and upload its pictures. If that first
time happens during play, the game freezes for a moment. In Calm Earth the opening
fly-in froze 3 times (0.6 to 2.6 s), as Bruno measured on his computer.

**Method.** While the loading screen is still showing, draw every object once, even the
hidden ones. Then hide them again and draw the normal first frame.

```js
// warmup.js (from PR #3), the short version
scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
renderer.compile(scene, camera);   // newer three.js: await renderer.compileAsync(...)
draw();                            // one real frame, so shadows get ready too
hidden.forEach(o => (o.visible = false));
draw();                            // the frame people actually see
```

Also: load slow libraries (here PeerJS, about 0.7 s to start) **before** the game
script, so their start-up happens behind the loading screen too.

## 2. Do not make new geometry every frame

**Problem.** The dotted line between the two travelers was rebuilt every frame with
`setFromPoints()` and `computeLineDistances()`. Each call makes a new buffer, and
three.js never freed the old ones. So graphics memory grew for as long as the two
walked together, which is the main action of the game (2,142 → 5,946 buffers in 40 s,
Bruno's measurement).

**Method.** Make the shape once. Each frame, only change its numbers and mark them as
changed.

```js
// once
const line = new THREE.Line(lineGeo, dashedMaterial);
line.computeLineDistances();
// every frame: move the two ends of the same line
lineGeo.attributes.position.setXYZ(0, a.x, a.y, a.z).setXYZ(1, b.x, b.y, b.z).needsUpdate = true;
lineGeo.attributes.lineDistance.setX(1, a.distanceTo(b)).needsUpdate = true;
```

Things to look for in other code: `new THREE.…Geometry`, `setFromPoints`, `clone()`,
`new THREE.Vector3()` inside the animation loop. If something really must be replaced,
call `.dispose()` on the old geometry, material or texture.

## 3. Shadows are expensive

Bruno's class feedback: the shadow map is 2048 × 2048; a smaller one (for example
1024) runs faster, especially on school laptops. Shadow cost grows with the size of
the shadow map and with everything that casts a shadow (all of it is drawn a second time
for the shadow).

**Method.** Keep shadows only where they matter (Calm Earth already redraws them only in
the close view), try a smaller shadow map, and measure before and after on a real laptop.

## How to measure (no code needed)

In Chrome: ⌘ + Shift + P → type **"Show frame rendering stats"** → an FPS counter appears.
Test on the computer you will present on, not only on a fast one.

In the console, `renderer.info.render` shows draw calls and triangles for one frame,
and `renderer.info.memory` shows how many geometries and textures exist. If
`memory.geometries` keeps going up while nothing new appears on screen, something is
being made every frame.
