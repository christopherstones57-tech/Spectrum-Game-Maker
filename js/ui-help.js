/* Instructions panel: the whole guide to the app in one place. */
(function (SGM) {
  'use strict';

  SGM.createHelpPanel = function (root) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'INSTRUCTIONS'));
    head.appendChild(SGM.el('p', null,
      'The full guide to making a Spectrum game with the app: what every tab does and how the ' +
      'game is put together.'));
    root.appendChild(head);

    /* **word** in the text marks it out in cyan, as a tab name or a button does. */
    function addText(parent, text) {
      var parts = String(text).split('**');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        if (i % 2 === 1) parent.appendChild(SGM.el('strong', null, parts[i]));
        else parent.appendChild(document.createTextNode(parts[i]));
      }
    }

    function addSection(title, blocks) {
      var section = SGM.el('section', 'help-section');
      section.appendChild(SGM.el('h3', null, title));
      blocks.forEach(function (block) {
        if (block.list) {
          var list = SGM.el(block.ordered ? 'ol' : 'ul');
          block.list.forEach(function (item) {
            var li = SGM.el('li');
            addText(li, item);
            list.appendChild(li);
          });
          section.appendChild(list);
        } else {
          var p = SGM.el('p');
          addText(p, block.p);
          section.appendChild(p);
        }
      });
      root.appendChild(section);
    }

    addSection('WHAT SPECTRUM GAME MAKER IS', [
      { p: 'Spectrum Game Maker builds ZX Spectrum games out of blocks, in the spirit of Arcade Game ' +
        'Designer. It runs in the browser and keeps the limits of the real machine: 256x192 pixels, ' +
        '32x24 cells of 8x8, and one ink, paper and bright attribute per cell, exactly as the ULA ' +
        'shows them.' },
      { p: 'A game is built from **blocks** (the 8x8 tiles a room is painted with), **bad guys** ' +
        '(the hero and the enemies, drawn as sprites), **rooms** (each one screen of cells, up to ' +
        'three screens wide), **sounds** (beeper patterns) and **Game settings** (lives, score, jump, ' +
        'walk, stomping bad guys and the title screen). Everything is kept in the device\'s own ' +
        'storage, so the game survives closing the app.' }
    ]);

    addSection('QUICK START', [
      { p: 'Work in any order: the tabs along the top each do one job, and nothing is lost when ' +
        'you move between them.', list: [
        '**Blocks**: pick a tile (or **+ New block**) and draw it, then set its type, colours and ' +
        'bright flag.',
        '**Bad Guys**: draw the hero and the enemies, and give each enemy a behaviour and a speed.',
        '**Level**: use **Paint blocks** to paint the room, then place the start point and any bad ' +
        'guys. Stop at the exit, or paint a Door to link to another room.',
        '**Sounds**: give the bad guy, pickup, jump, death and exit a short pattern of notes.',
        '**Play**: open **Game settings** to set starting lives, what a pickup is worth, how high ' +
        'the hero jumps, how fast he walks, whether he can stomp bad guys, and an optional title ' +
        'screen. Then tap **RUN** and play the room.',
        '**Save**: export a **.tap** tape, a **.sna** snapshot or a standalone HTML game, or ' +
        'download the project file. **Saves** keeps named work in progress on the device.',
        'Watch the memory meter along the bottom: it shows what the finished game would cost on ' +
        'the chosen 48K or 128K machine.'
      ], ordered: true }
    ]);

    addSection('BLOCKS TAB', [
      { p: 'Every block is an 8x8 cell with one ink and one paper colour, and one type:' },
      { list: [
        '**Empty**: walkable and does nothing. Block 0 is always the empty cell, and everything ' +
        'left unpainted stays empty or walkable.',
        '**Solid**: stops the hero, the bad guys and bullets.',
        '**Ladder**: walked through until the hero climbs it: standing on it, up and down climb ' +
        'instead of jumping, and stepping off at the top lands him on the solid block beside it.',
        '**Hazard**: spikes that cost the hero a life and send him back to the room\'s start.',
        '**Pickup**: a coin the hero collects for the pickup score in Game settings.',
        '**Exit**: opens the next room, or wins the game from the last one.',
        '**Door**: carries the number of the room it leads to. The hero arrives at the matching ' +
        'door of that room, or at its start when there is none.',
        '**Key**: collected like a pickup and kept until a locked block is touched.',
        '**Locked**: stands solid until the hero touches it holding a key, which opens it, spends ' +
        'the key and lets him through.',
        '**Crumbling**: stands solid until the hero steps on it, then breaks away after a moment ' +
        'and is gone for the rest of the room. It comes back when the room is entered again.',
        '**Conveyor**: carries the hero along it at half the Walk speed while he stands on it, ' +
        'though he can still walk against it, jump off or climb. Set its direction to Left or ' +
        'Right; it is solid to everything, and only the hero is carried.',
        '**Moving**: a solid platform that slides along its row at 16 pixels a second, back and ' +
        'forth, carrying the hero while he stands on it and turning at a solid block or the room ' +
        'edge. Set its Travel to 1 to 8 cells (default 2); it starts where it was painted again ' +
        'when the room is entered.',
        '**Appearing**: stands solid for its Period, vanishes for the same time, then comes back ' +
        'again, so a gap opens and closes. Set its Period to 1 to 8 seconds (default 2); it ' +
        'starts solid and the pattern resets when the room is entered, and it is solid only ' +
        'while it is showing.',
        '**Spring**: solid like a floor to everything, and landing on it bounces the hero up at ' +
        'about one and a half times the Jump setting.'
      ] },
      { p: 'Tap or drag on the pixel grid to toggle pixels; the pixel grid is ruled so every pixel ' +
        'shows. **Flip** turns the tile over left to right and **Mirror** top to bottom. **Zoom** ' +
        'grows and shrinks the grid, the grid sits in a viewing box with large scroll bars for when ' +
        'it is bigger than the screen, and **Full screen** blows the editor up to the whole display. ' +
        '**Clear pixels** and **Fill pixels** wipe or fill the tile, and **Delete block** removes ' +
        'the block you are editing.' }
    ]);

    addSection('BAD GUYS TAB', [
      { p: 'Draw the hero and the enemies, 8x8 with a transparent background, up to four frames ' +
        'each. Pick a sprite from the list, draw in its pixel grid, and use **Flip**, **Mirror**, ' +
        '**Zoom** and the scroll bars as in the Blocks tab. **+ Frame** adds a frame, **- Frame** ' +
        'removes one, **Clear frame** wipes the one you are on and **Copy to next frame** repeats ' +
        'the drawing in the next frame.' },
      { p: 'Every enemy has a behaviour and a speed. The behaviours are **patrol** (walks back and ' +
        'forth, turning at walls and the edge of the room), **chase** (walks towards the hero), ' +
        '**jump** (hops as it patrols), **shooter** (stays put and fires a bullet along its row ' +
        'towards the hero every second or so, costing a life on touch and stopping at solid blocks ' +
        'and the edge of the room) and **static** (stays put). Touching any bad guy costs the hero ' +
        'a life.' }
    ]);

    addSection('SOUNDS TAB', [
      { p: 'Each sound is a short beep pattern for the Spectrum\'s single speaker: a list of note ' +
        'pitches and durations, drawn as a bar chart with pitch as height and duration as width. ' +
        'There is one pattern for the **bad guy**, **pickup**, **jump**, **death** and **exit**.' },
      { p: 'Pick a pattern, add notes with **+ Note** and remove them with **- Note**, set each ' +
        'note\'s pitch and length, and tap **Play pattern** to hear it through the square-wave ' +
        'beeper. Playing the room in the Play tab plays them as their events happen. Every button ' +
        'press in the app gives a small, quiet beep of its own.' }
    ]);

    addSection('LEVEL TAB', [
      { p: 'A room is one Spectrum screen of 32x24 cells, and a room can be set to 2 or 3 screens ' +
        'wide; a wide room scrolls to follow the hero as he walks past the edge. Paint with the ' +
        'block palette: pick **Paint blocks**, **Erase**, **Bad guys** or **Start point**, then ' +
        'tap or drag on the room. The cell grid is ruled over the room and **Full screen** fits ' +
        'the room to the whole display with the tools and block palette in a scrolling strip. ' +
        '**Zoom +** and **Zoom −** grow and shrink the room, and the red bars move a room zoomed ' +
        'bigger than its box.' },
      { p: 'Each extra room costs 768 bytes of memory, and each extra screen of a room costs 768 ' +
        'bytes more. The width control beside the room sets it to 1, 2 or 3 screens.' },
      { p: 'The doors list shows every door painted in the room and the room it leads to, in red ' +
        'when a door leads nowhere.' }
    ]);

    addSection('MAP TAB', [
      { p: 'Every room is a card: a thumbnail, its number and name, and a line for every exit and ' +
        'door naming the room it reaches. A door that leads nowhere shows in red and the room ' +
        'being edited has a yellow border. Tap a card to make that room the active one and open it ' +
        'in the Level tab.' }
    ]);

    addSection('PLAY TAB', [
      { p: '**RUN** plays the room you are editing and then on through the rest: walk, jump, ' +
        'climb, shoot, collect, avoid hazards and bad guys, and reach the exit. The HUD shows ' +
        'lives, held keys and score over the game, with a K and the number of keys carried ' +
        'beside the lives and hidden at zero, and when the game ends it returns to the title ' +
        'screen or starts again.' },
      { p: 'Controls in the Play tab: arrow keys or **A** and **D** to walk, **up** or **space** ' +
        'to jump, **up** and **down** on a ladder to climb, **X** or the **SHOOT** button to fire ' +
        'a bullet that knocks out a bad guy, and the on-screen pad for the same moves on a ' +
        'touch screen. A wired or Bluetooth joypad works too: the left stick or D-pad moves and ' +
        'climbs, A jumps, and B, X, Y, a shoulder or a trigger fires. Bullets fly straight from ' +
        'the hero, stop at solid blocks and the edge of ' +
        'the room, and have a short cool-down between shots.' },
      { p: '**Game settings** sets the starting lives, what a pickup is worth, how high the hero ' +
        'jumps (**Jump**) and how fast he walks (**Walk**), and an optional **Title screen**: a ' +
        'room of your choice with the game name drawn in Spectrum block letters, shown before ' +
        'play and again when the game ends. **Stomp bad guys** is off at first; with it on, landing ' +
        'on a bad guy from above knocks him out and bounces the hero, while touching one from the ' +
        'side or below still costs a life.' }
    ]);

    addSection('TAPE TAB', [
      { p: 'The tape test screen runs the assembled Z80 program in the app\'s own emulator, inside ' +
        'a grey television-style frame, so the exported tape can be checked without leaving the ' +
        'editor: the emulated Spectrum screen, the tape\'s controls on the keyboard, and a status ' +
        'line of frames run, room reached and program counter.' },
      { p: '**Run** starts the program, **Stop** pauses it and **Restart** starts it again from ' +
        'the beginning. **O** and **P** walk, **Q** and **A** climb, **SPACE** jumps and **X** ' +
        'fires, just as on the exported tape. A wired or Bluetooth joypad does the same: left ' +
        'stick or D-pad moves and climbs, A jumps and X fires.' }
    ]);

    addSection('SAVE TAB', [
      { p: 'The memory map shows the finished game as it sits in the target machine: the screen, ' +
        'the engine and stack, the blocks, sprites, sounds, rooms and font, each with its address ' +
        'and size.' },
      { list: [
        '**Download .json**: the whole project as a file, which **Load project** reads back.',
        '**Export playable HTML**: a standalone page carrying the engine, font, beeper sounds and ' +
        'the whole project, so the game plays on its own, with its pad on a touch screen and ' +
        'with a wired or Bluetooth joypad. Sprites ' +
        'are drawn on the 8x8 cell grid.',
        '**Export .tap tape**: real Z80 code at #8000 written into a cassette image with a BASIC ' +
        'loader, for an emulator or a real machine. A wide room flips to the screen beside the ' +
        'hero at either edge, a door leaves him at the start point of the room it names, and the ' +
        'beeper sounds from the Sounds tab play through the Spectrum speaker.',
        '**Export .sna**: the same code in a 48K snapshot that starts by itself, beeper sounds ' +
        'included.'
      ] },
      { p: 'Before a tape or a snapshot is handed over, the app runs the assembled code in its own ' +
        'Z80 emulator for three frames and checks that it reaches the frame loop and draws the ' +
        'screen, checks that each of the five sounds loads its own pattern, and reads the tape\'s ' +
        'BASIC loader back line by line. If the test fails, the file ' +
        'is not written and the reason is reported instead. ' +
        'The exported game plays with **O** and **P** to walk, **Q** and **A** to climb, ' +
        '**SPACE** to jump and **X** to fire, with the same blocks, bad guys, rooms, beeper ' +
        'sounds and Game ' +
        'settings as the editor, including Stomp bad guys and the held-key count in the HUD. ' +
        '**Start over** returns the editor to a fresh project.' }
    ]);

    addSection('SAVES TAB', [
      { p: 'Work in progress kept on this device: give the game a name, **Save** the whole of it, ' +
        'and load or delete any save from the list later. Loading a save replaces the project you ' +
        'are working on; the current one is saved first if you want to keep it.' }
    ]);

    addSection('WIPE GAME TAB', [
      { p: 'Wipes the game and all its blocks, leaving an empty game to build again, or puts the ' +
        'demo game back. Tapping **Wipe game and all its blocks** asks first, because it cannot ' +
        'be undone.' },
      { list: [
        'Every block you drew is deleted and the Blocks tab is left with just the empty cell, ' +
        'which is always block 0.',
        'Every room is blanked of blocks and bad guys and cut back to one blank room with the ' +
        'start point where it began.',
        'The bad guys go back to the hero alone, and the sounds and Game settings back to their ' +
        'defaults.',
        'The game name goes back to My First Game. The named saves in the Saves tab are kept.',
        '**Restore demo game** puts the demo game, Spectrum Demo, back: a ladder up to the exit, ' +
        'a key and a locked gate, crumbling bridges over spikes, linked doors, a gunner who shoots ' +
        'back, a room two screens wide and a title screen. It asks first too, because it replaces ' +
        'the game you are working on; the named saves in the Saves tab are kept.'
      ] }
    ]);

    addSection('MEMORY', [
      { p: 'The footer and the Save tab show what the finished game would cost on the target ' +
        'machine: 6912 bytes of screen, the engine and stack, then 9 bytes per block and per ' +
        'sprite frame, 2 bytes per beep note plus 1 per sound pattern, and 768 bytes per room ' +
        '(plus 768 for each extra screen of a room). Switch between 48K and 128K in the top bar; ' +
        'the 128K map is four times larger.' }
    ]);

    addSection('THE KEYBOARD, BOTH WAYS', [
      { list: [
        '**Play tab**: arrow keys or A/D walk, up or space jumps, up/down climb ladders, X or the ' +
        'SHOOT button fires, the on-screen pad does the same, and a wired or Bluetooth joypad ' +
        'moves with the left stick or D-pad, jumps with A and fires with B, X, Y, a shoulder or a trigger.',
        '**Tape tab and exported tape**: O and P walk, Q and A climb, SPACE jumps (Q jumps too ' +
        'off a ladder), X fires.',
        '**Tape tab buttons**: Run, Stop and Restart.',
        '**Top bar**: the game name and the 48K / 128K target machine.'
      ] }
    ]);

    return {
      render: function () { /* the guide is the same every time */ }
    };
  };
})(window.SGM);
