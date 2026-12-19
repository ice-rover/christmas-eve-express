# Christmas Eve Express: notes for Claude

The README has the game plan. Who and how:

- The player is four, and good at games. Keep it no-reading, big touch targets, no game over, works on a phone.
  Derailing in turns was tried and the player didn't like it, so don't bring back crashes or level restarts.
- The owner usually drives sessions from their phone through Remote Control and tests on the live Pages link.
  They can't hear sounds or see screens on the computer, so screenshot-check in headless Chromium yourself and push
  for them to try.
- **Original story only.** Don't use the name, characters, scenes, songs or look of any existing book, film or game
  (in particular not "The Polar Express"). Generic Christmas things (steam train, snow, Santa, reindeer, North Pole)
  are fine.
- Sounds must be real recordings with a licence that allows reuse (public domain, CC0, CC BY, CC BY-SA). Record the
  source, author and licence of each in `sounds/CREDITS.md`, and credit them in the game.

## Repo

- Public repo `ice-rover/christmas-eve-express`; GitHub Pages serves `main` at
  https://ice-rover.github.io/christmas-eve-express/. A push updates it in about a minute.
- Commit with the GitHub noreply address `194182576+ice-rover@users.noreply.github.com` (set in this repo's
  local git config). Never commit with the owner's personal email.
- The pattern that works: build it, run the tests, then commit and push when they pass.

## Real landscapes (levels 7-9)

- The player asked for "more terrain like the Santa flight sim" (deck-the-halls). To add a place: add it to `PLACES` in
  `tools/bake-places.mjs` and to `CHAPTERS`, then rerun the tool with a deck-the-halls checkout. Don't edit `js/places.js`.
- The tool also fits a free-drive railway with switches to each place. With a place id as an extra argument it only tries
  that one and writes nothing.

## Tech (same approach as ice-rover/deck-the-halls, which can be borrowed from)

- three.js r170 vendored in `vendor/three` through an import map. Plain ES modules, no build step.
- Headless Chromium and Playwright are installed. Launch with
  `--use-angle=swiftshader --enable-unsafe-swiftshader`; it's slow, so run long test suites in the background.
- `tools/serve-static.mjs` serves the folder for tests.
- If a service worker is added (like deck-the-halls' `sw.js` + `tools/build-sw.mjs`), regenerate it after every
  game-file change.
