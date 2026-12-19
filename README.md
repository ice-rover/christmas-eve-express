# Christmas Eve Express

A steam-train game for a four-year-old who is good at games. On Christmas Eve a little steam engine carries
children and toys through a snowy night to the North Pole. In each chapter you **fill the gaps in the track**, then
**drive the train** along it.

Play: https://ice-rover.github.io/christmas-eve-express/ (GitHub Pages, from `main`)

This is an original story and world. It is not based on any book or film, and it uses no characters, names or
scenes from one.

## The plan

**Build, then drive.** Each chapter shows a snowy map with a railway that has gaps in it. Big track pieces wait in
a tray: straight, curve, bridge (over water) and tunnel (through a hill). Drag a piece into a glowing gap. If it's
the right kind it turns itself to fit and clicks in; if not, it hops back to the tray. When
every gap is filled the engine whistles and it's "All aboard!"

**Drive.** The view moves behind the engine. There's one big lever: push it for faster, pull it back to brake.
Pull the cord to sound the horn (it lasts as long as you hold it), and you stop at the glowing platform to pick up passengers or load toys. Puffs of steam
and the chuff speed up with the train.

**Chapters** (each one adds a little more):

1. **Snowy Village.** One straight gap. Pick up the children at the station.
2. **Pine Forest.** Two gaps, including a curve.
3. **Frozen Lake.** A bridge piece over the ice.
4. **Snowy Mountain.** A tunnel through the hill, then a climb.
5. **Reindeer Crossing.** Slow down and wait while reindeer cross the line.
6. **The North Pole.** The last gaps, then arrive at the toy workshop under the northern lights.

Then the journey home, through real landscapes shrunk to train size (the same places as the sleigh game deck-the-halls):

7. **Bergen.** Up and down the town's hills, beside a Norwegian fjord with boats.
8. **Innsbruck.** Long climbs and descents above an Alpine valley town, with a cable car up the mountain.
9. **Lauterbrunnen.** Between huge Swiss cliffs with waterfalls.

**Free drive** (the green fork button on the title screen). Pick Bergen, Innsbruck or Lauterbrunnen and just drive: no
track to build, no end. Two big arrows come up near a switch and set it, and a green strip on the track shows the way it is set. Every
branch joins up again. Stopping at a station is optional; if he does, the children hop on. The round map turns with the train; a tap shows the whole railway, with the way ahead in green.

**For a four-year-old:**
- Big buttons, no reading needed (pictures, not words), and works on a phone or tablet.
- No game over. Turtle signs, a flashing lever and a line on the lever show when to slow down for a turn. Too fast,
  and the train rocks and slows itself. (Derailing was tried; the player didn't like it.)
- Real recorded steam sounds: whistle, chuff, hiss of steam, bell, wheels on the rails (see `sounds/CREDITS.md`).

## Tech

Plain ES modules and three.js (`vendor/three`), no build step. It is a static site on GitHub Pages. Offline play
(a service worker) is not done yet.

- `js/chapters.js`: the six tracks as short strings of pieces. Change a chapter here.
- `js/places.js` and `places/*.bin`: the real landscapes (route, houses, heights). Made by
  `node tools/bake-places.mjs /path/to/deck-the-halls`, which also finds a scenic route with plenty
  of climbs and descents (`MAX_STEEP` limits them). Houses (c) OpenStreetMap
  contributors (ODbL); heights from AWS Terrain Tiles (Mapzen and its sources). Both are credited in the game.
- `js/network.js`: the free-drive railway: the loop with its switches, and the way the train takes through it.
- `js/map.js`: the free-drive map. `icons/icon.svg` is the app icon; `node tools/make-icons.mjs` turns it into PNGs,
  and `manifest.webmanifest` lets phones add the game to the home screen.
- `js/world.js`: snow, railway, stations, bridges, tunnels. `js/models.js`: the train, people, animals, houses.
- `js/main.js`: the game itself (title, build, drive) and the camera. `js/audio.js`: the recordings.
- Add `?all` to the address to open every chapter.
- `tools/serve-static.mjs` serves it for the tests.

```
npm install          # playwright for the tests
npm run serve        # http://localhost:8000
npm test             # plays all nine chapters and free drive in headless Chromium; screenshots in test-results/
```
