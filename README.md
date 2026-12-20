# Spectrum Game Maker

A block-based game maker in the spirit of Arcade Game Designer, running entirely in the browser and
keeping the constraints of the real machine: 256x192 pixels, 32x24 cells of 8x8, and one
ink/paper/bright attribute per cell.

Everything is stored in the device's own storage (`localStorage`), so a game survives closing the app.

## The tabs

- **Blocks** — design the 8x8 tiles a level is built from. Each has an ink and paper colour, a
  bright flag and a type: empty, solid, ladder, hazard, pickup, exit or door. Block 0 is always the
  empty cell. A ladder is walked through until the hero climbs it. A door carries the number of the
  room it leads to.
- **Bad Guys** — draw the hero and the enemies, 8x8 with a transparent background, up to four
  frames each. Give an enemy a behaviour (patrol, chase, jump, stay put) and a speed.
- **Sounds** — a short beep pattern for the bad guy, pickup, jump, death and exit: a list of note
  pitches and durations drawn as a bar chart, played with a square-wave oscillator. Playing the room
  in the Play tab plays them as their events happen.
- **Level** — a room is one Spectrum screen of 32x24 cells. Paint blocks, place bad guys, set the
  start point. Extra rooms each cost 768 bytes of memory. The doors list shows every door painted in
  a room and the room it leads to, warning when it leads nowhere; the hero arrives at the matching
  door of the target room, or at its start when there is none.
- **Play** — run the room you are editing and on through the rest: walk, jump, climb, shoot, collect, avoid
  spikes and enemies, reach the exit. Arrow keys / A-D, up and down on a ladder, space to jump, X or the
  SHOOT button to fire a bullet that knocks out a bad guy, or the on-screen pad. The Game settings section sets the starting lives, what a pickup is worth, and an
  optional title screen: a room of your choice with the game name drawn in Spectrum block letters,
  shown before play and again when the game ends. Lives and score sit over the game as you play.
- **Save** — the memory map, project download and upload, and the exports: a standalone HTML game, a `.tap` cassette image and a `.sna` 48K snapshot.

## Memory

The footer and the Save tab show what the finished game would cost on the target machine:
6912 bytes of screen, the engine and stack, then 9 bytes per block and per sprite frame,
2 bytes per beep note plus 1 per sound pattern and 768 bytes per room. Switch between 48K and 128K
in the top bar; the 128K map is four times larger.

## The native exports

`Export .tap tape` assembles the game into real Z80 code at `#8000` and writes a tape with a BASIC
loader (`LOAD "" CODE`, then `RANDOMIZE USR 32768`), so it loads and runs on an emulator or a real
machine. `Export .sna snapshot` puts the same code into a 48K memory image with the entry address on
the stack, so the snapshot starts by itself.

Before a tape is handed over, the app runs the assembled code in its own Z80 emulator for three
frames and checks that it reaches the frame loop and draws the screen. If that test fails the tape is
not written and the failure is reported instead.

The exported game plays with O and P to walk and SPACE to jump, and uses the same blocks, bad guys
and rooms as the editor. Two differences from the in-app game: sprites are drawn on the 8x8 cell
grid, and a room wider than one screen flips to its next screen at the edge rather than scrolling
smoothly.

## Files

- `js/spectrum.js` — palette, attribute model, pixel screen with `drawBits` / `drawSprite`
- `js/state.js` — project model, defaults, the memory report and storage
- `js/sound.js` — the beeper: note names and frequencies, the square-wave player
- `js/font.js` — the 8x8 block font the title screen draws the game name with
- `js/engine.js` — the game engine (physics, collisions, enemies, rendering, title screen)
- `js/z80.js`, `js/export-tap.js`, `js/z80cpu.js` — the assembler, the export engine and the
  emulator that tests it
- `js/ui-blocks.js`, `js/ui-sprites.js`, `js/ui-sounds.js`, `js/ui-level.js`, `js/ui-play.js`,
  `js/ui-save.js` — panels
- `js/main.js` — tabs, storage wiring, memory meter
