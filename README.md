# Spectrum Game Maker

A block-based game maker in the spirit of Arcade Game Designer, running entirely in the browser and
keeping the constraints of the real machine: 256x192 pixels, 32x24 cells of 8x8, and one
ink/paper/bright attribute per cell.

Everything is stored in the device's own storage (`localStorage`), so a game survives closing the app.
Opening the app shows a splash screen for seven seconds: "Made by Stonky73@itch.io" in gold letters
over a golden starburst.

## The tabs

- **Blocks** — design the 8x8 tiles a level is built from. Each has an ink and paper colour, a
  bright flag and a type: empty, solid, ladder, hazard, pickup, exit, door, key, locked,
  crumbling, conveyor, moving, appearing or spring. Block 0 is always the empty cell. A ladder is
  walked through until the
  hero climbs it. A door carries the number of the room it leads to. A key is collected like a
  pickup, and a locked block stands solid until the hero touches it holding a key, which opens it
  and is spent. A crumbling block stands until the hero steps on it, then breaks away after a
  moment for the rest of the room. A conveyor has a Left or Right direction and carries the hero
  along at half his walking speed while he stands on it, though he can still walk against it,
  jump off or climb. A moving block slides along its row at 16 pixels a second, back and forth,
  turning at a solid block or the room edge, carrying the hero while he stands on it; its Travel
  select is 1 to 8 cells, default 2. An appearing block stands solid for its Period, vanishes
  for the same time and then repeats, so a gap opens and closes; its Period select is 1 to 8
  seconds, default 2, it starts solid and the pattern resets when the room is entered, and it
  is solid only while it is showing. A spring is solid like a floor to everything, and landing
  on it bounces the hero up at about one and a half times the Jump setting. The pixel grid is
  ruled so every pixel shows, Flip and
  Mirror turn the tile
  over left or right or top to bottom, Zoom grows and shrinks the grid, and Full screen blows it
  up to the whole display.
- **Bad Guys** — draw the hero and the enemies, 8x8 with a transparent background, up to four
  frames each. Flip and Mirror turn the frame you are drawing over either way, and Zoom grows and
  shrinks the grid. Both pixel editors sit in a viewing box with large scroll bars on the bottom
  and the right for when the grid is bigger than the screen. Give an enemy a behaviour (patrol,
  chase, jump, shoot at the hero, stay put) and a
  speed. A shooter stays put and fires a bullet along its row towards the hero every second or so;
  a bullet that touches the hero costs him a life, and bullets stop at solid blocks and at the edge
  of the room.
- **Sounds** — a short beep pattern for the bad guy, pickup, jump, death and exit: a list of note
  pitches and durations drawn as a bar chart, played with a square-wave oscillator. Playing the room
  in the Play tab plays them as their events happen, and the `.tap` and `.sna` exports play the same
  patterns through the Spectrum's own speaker (bad guy when one touches the hero, stomps on him or
  his bullet hits, pickup when a coin is taken, jump when he jumps, death when a hazard kills him,
  and exit when he leaves through an exit block or a door). Every button press in the app gives a
  small, quiet beep of its own.
- **Level** — a room is one Spectrum screen of 32x24 cells. Paint blocks, erase cells, place bad guys, set the
  start point. The cell grid is ruled over the room, and Full screen fits the room to the whole
  display with the tools and block palette in a scrolling strip. Zoom + and Zoom − grow and shrink
  the room, with red scroll bars moving a room zoomed bigger than its viewing box. Extra rooms each cost 768 bytes of memory. The doors list shows every door painted in
  a room and the room it leads to, warning when it leads nowhere; the hero arrives at the matching
  door of the target room, or at its start when there is none.
- **Map** — a card per room with a thumbnail, its number and name, and a line for every exit and
  door naming the room it reaches, with a door that leads nowhere in red. Tap a card to make that
  room the active one and open it in the Level tab.
- **Play** — run the room you are editing and on through the rest: walk, jump, climb, shoot, collect, avoid
  spikes and enemies, reach the exit. Arrow keys / A-D, up and down on a ladder, space to jump, X or the
  SHOOT button to fire a bullet that knocks out a bad guy, or the on-screen pad. A wired or Bluetooth
  joypad works too: the left stick or D-pad moves and climbs, A jumps, and X, B, Y, a shoulder or a
  trigger fires. The Game settings section sets the starting lives, what a pickup is worth, how high the hero jumps, how fast he walks and whether he can stomp bad guys, and an optional title screen: a room of your choice with the game name drawn in Spectrum block letters,
  shown before play and again when the game ends. Lives and score sit over the game as you play, and
  while keys are held a K and their number sit beside the lives, hidden at zero.
- **Tape** — the tape test screen: the assembled Z80 program runs in the app's own emulator inside a
  grey television-style frame, with Run, Stop and Restart buttons and a status line of frames run,
  room reached and program counter. O and P walk, Q and A climb, SPACE jumps and X fires, as on the
  exported tape; a wired or Bluetooth joypad does the same.
- **Save** — the memory map, project download and upload, and the exports: a standalone HTML game, a `.tap` cassette image and a `.sna` 48K snapshot.
- **Saves** — work in progress kept on this device: name the game, save the whole of it, and load or
  delete any save from the list later.
- **View instructions** — the full guide to the app in one place: what it is, a quick start, every
  tab and its controls, memory and the exports.
- **Wipe game** — wipe the game and all its blocks: every block but the empty cell is deleted, the
  rooms are blanked and cut back to one, the bad guys, sounds, Game settings and game name go back to
  the defaults, leaving an empty game to build again. It asks first, and the saves in the Saves tab
  are kept. **Restore demo game** puts the demo game, Spectrum Demo, back: three rooms (Courtyard,
  Vault and Sky Run, two screens wide) with a ladder up to an exit, a key and a locked gate,
  crumbling bridges over spikes, linked doors, a gunner who shoots back and a title screen over the
  first room. It asks first too, because it replaces the game being worked on; the saves in the
  Saves tab are kept.

## Memory

The footer and the Save tab show what the finished game would cost on the target machine:
6912 bytes of screen, the engine and stack, then 9 bytes per block and per sprite frame,
2 bytes per beep note plus 1 per sound pattern and 768 bytes per room. Switch between 48K and 128K
in the top bar; the 128K map is four times larger.

## The native exports

`Export .tap tape` assembles the game into real Z80 code at `#8000` and writes a tape with a BASIC
loader (`CLEAR 32767: LOAD "" CODE: RANDOMIZE USR 32768`), so it loads and runs on an emulator or a
real machine. `Export .sna snapshot` puts the same code into a 48K memory image with the entry address
on the stack, so the snapshot starts by itself.

Before a tape is handed over, the app runs the assembled code in its own Z80 emulator for three
frames and checks that it reaches the frame loop and draws the screen, checks that each of the five
sounds loads its note from a pattern of its own (51 bytes after the one before), and reads the
tape's BASIC loader back the way a real ROM does: every line ends where its length says, the program
ends on its marker, and every number in the loader is held in the ROM's own binary form, so the line
can be run. If that test fails the tape is not written and the failure is reported instead.

The exported game plays with O and P to walk, Q and A to climb, SPACE (or Q off a ladder) to jump
and X to fire, and uses the same blocks, bad guys, rooms and Game settings as the editor: hazards
cost a life, doors lead to
the room they name, keys open locked blocks, crumbling blocks break away, conveyors carry the hero
sideways, moving blocks slide back and forth and carry him too, appearing blocks come and go on
their period and are solid only while showing, springs bounce him at one and a half times Jump,
ladders are climbed, shooting bad guys fire back,
touching a bad guy costs a life unless
Stomp bad guys is on and the hero lands on him from above, which knocks the bad guy out and bounces
the hero, lives, the keys held and the score show in a HUD over the game with the key count hidden
at zero, an optional title screen shows the chosen room with the game name in block letters, and the
Jump and Walk settings set how high he jumps and how fast he walks.
Its gravity is a fifth of a pixel a frame, so the arc is as high and lasts as long as it does in the
Play tab. A room wider than one screen flips to the screen beside it at either edge of the hero's
walk, and going through a door puts him at the start point of the room it names.
The exported game carries the five beeper sound patterns after the font, 51 bytes each: sixteen
notes of three bytes, a half period in T-state steps and a length in frames, and a nought end note,
so a sound with fewer notes than sixteen and one with all sixteen both end cleanly. They play
through the Spectrum's speaker on port `#FE` at the events the Play tab uses. Where the machine's
ROM ticks its frame counter at `#5C78` on every interrupt, the frame loop takes its 50 frames a
second from that counter and spends what is left of each frame on the speaker, so a sound plays
for the frames it was written for; where no counter ticks (the app's own tape test), the loop
falls back to `HALT` frames and a fixed slice of steps. The standalone HTML export carries the
engine, the font, the beeper sounds and the whole project, so it plays as it does in the Play tab,
keyboard, touch pad or a wired or Bluetooth joypad alike. Its one difference from the in-app game: sprites are drawn on the 8x8 cell grid.

## Files

- `js/spectrum.js` — palette, attribute model, pixel screen with `drawBits` / `drawSprite`
- `js/state.js` — project model, defaults, the memory report and storage
- `js/demo.js` — the demo game put back by Restore demo game
- `js/sound.js` — the beeper: note names and frequencies, the square-wave player and the button-press beep
- `js/font.js` — the 8x8 block font the title screen draws the game name with
- `js/engine.js` — the game engine (physics, collisions, enemies, rendering, title screen)
- `js/z80.js`, `js/export-tap.js`, `js/z80cpu.js` — the assembler, the export engine and the
  emulator that tests and runs it
- `js/ui-blocks.js`, `js/ui-sprites.js`, `js/ui-sounds.js`, `js/ui-level.js`, `js/ui-map.js`,
  `js/ui-play.js`, `js/ui-tape.js`, `js/ui-save.js`, `js/ui-saves.js`, `js/ui-wipe.js`,
  `js/ui-help.js` — panels
- `js/panbox.js` — the scroll box the pixel editors sit in
- `js/main.js` — tabs, storage wiring, memory meter, and the opening splash
- `windows/` — the small Go launcher that serves the app's files on `127.0.0.1` and opens them in a
  browser window for the Windows build on Game Jolt
- `.github/workflows/gamejolt.yml` — builds the browser zip and the Windows zip and uploads both to
  Game Jolt (see `GAMEJOLT.md`)
- `.github/workflows/pages.yml` — publishes the app to GitHub Pages
- `scripts/gamejolt-files.txt` — the app's own files packed into the Game Jolt builds

## Changing the files

The stylesheet and scripts are linked with a version (`?v=1` in `index.html`, and in the export
fetches in `js/ui-save.js`) because the server lets the browser keep `.js` and `.css` for an hour;
the page itself is never cached. Bump the version on both when the files change, so the app picks
the change up at once instead of running a cached copy.
