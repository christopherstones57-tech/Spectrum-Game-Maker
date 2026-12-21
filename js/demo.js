/* The demo game: a finished three-room game that puts every kind of block,
   bad guy, door and setting to work, so the maker can be tried at once and a
   sample put back after a wipe. */
(function (SGM) {
  'use strict';

  /* Block numbers as SGM.defaultBlocks() lists them, plus the extra door
     that leads back to the courtyard. */
  var BRICK = 1;
  var PLATFORM = 3;
  var SPIKES = 4;
  var COIN = 5;
  var EXIT = 6;
  var LADDER = 8;
  var DOOR = 9;         /* the stock Door block, leading to room 2 */
  var KEY = 10;
  var LOCKED = 11;
  var CRUMBLE = 12;
  var DOOR_HOME = 14;   /* added in demoProject, after the stock Conveyor, leading to room 1 */

  /* Sprite numbers as SGM.defaultSprites() lists them, plus the gunner. */
  var BLOB = 1;
  var SKULL = 2;
  var BAT = 3;
  var GUNNER = 4;

  function paint(level, x, y, width, height, block) {
    var cols = SGM.levelColumns(level);
    for (var cy = y; cy < y + height; cy++) {
      if (cy < 0 || cy >= SGM.LEVEL_ROWS) continue;
      for (var cx = x; cx < x + width; cx++) {
        if (cx < 0 || cx >= cols) continue;
        level.cells[cy * cols + cx] = block;
      }
    }
  }

  function put(level, x, y, block) {
    paint(level, x, y, 1, 1, block);
  }

  function coins(level, cells) {
    cells.forEach(function (cell) { put(level, cell[0], cell[1], COIN); });
  }

  function badGuy(level, x, y, sprite, dir) {
    level.enemies.push({ x: x, y: y, sprite: sprite, dir: dir || 1 });
  }

  /* A pit cut down through the floor, with spikes at the bottom and a
     crumbling bridge level with the floor above: run across before it gives
     way, or jump the gap. */
  function bridge(level, x, width) {
    paint(level, x, 22, width, 1, CRUMBLE);
    paint(level, x, 23, width, 1, SPIKES);
  }

  /* Room 1: the gentle start, with coins to collect, spikes to jump, a
     ladder up to the exit and a door past the patrolling blob. */
  function courtyard() {
    var level = SGM.blankLevel('Courtyard', 1);

    coins(level, [[4, 21], [5, 21]]);
    paint(level, 9, 21, 2, 1, SPIKES);
    coins(level, [[9, 19], [10, 18], [11, 19]]);

    /* the platform high enough that only the ladder reaches it */
    paint(level, 13, 16, 7, 1, PLATFORM);
    paint(level, 13, 16, 1, 6, LADDER);
    coins(level, [[15, 15], [16, 15], [17, 15]]);
    put(level, 19, 15, EXIT);

    put(level, 21, 21, DOOR);
    paint(level, 23, 19, 1, 3, BRICK);
    badGuy(level, 26, 21, BLOB, -1);

    return level;
  }

  /* Room 2: the key opens the locked gate, the bridge crumbles over the
     spikes, the gunner shoots along the floor, and the door leads back. */
  function vault() {
    var level = SGM.blankLevel('Vault', 1);

    put(level, 1, 21, DOOR_HOME);
    put(level, 4, 21, KEY);
    paint(level, 9, 13, 1, 8, BRICK);
    put(level, 9, 21, LOCKED);

    coins(level, [[11, 21]]);
    bridge(level, 13, 3);
    coins(level, [[19, 21], [20, 21]]);

    paint(level, 21, 18, 4, 1, PLATFORM);
    coins(level, [[22, 17], [23, 17]]);
    badGuy(level, 27, 21, GUNNER, -1);
    put(level, 30, 21, EXIT);

    return level;
  }

  /* Room 3: two screens wide, so the view scrolls as the hero runs, with
     two crumbling bridges, a brick pillar to jump and all the bad guys. */
  function skyRun() {
    var level = SGM.blankLevel('Sky Run', 2);

    coins(level, [[4, 21], [5, 21]]);
    paint(level, 8, 21, 3, 1, SPIKES);
    coins(level, [[8, 19], [9, 18], [10, 19]]);

    paint(level, 14, 18, 5, 1, PLATFORM);
    coins(level, [[15, 17], [16, 17], [17, 17]]);
    bridge(level, 22, 3);
    badGuy(level, 28, 21, SKULL, 1);

    coins(level, [[33, 21], [34, 21]]);
    paint(level, 37, 21, 3, 1, SPIKES);
    coins(level, [[37, 19], [38, 18], [39, 19]]);
    paint(level, 43, 19, 1, 3, BRICK);
    bridge(level, 47, 3);
    coins(level, [[52, 21], [53, 21]]);

    paint(level, 54, 18, 5, 1, PLATFORM);
    coins(level, [[55, 17], [56, 17], [57, 17]]);
    badGuy(level, 59, 21, BAT, -1);
    put(level, 61, 21, EXIT);

    return level;
  }

  SGM.demoProject = function () {
    var blocks = SGM.defaultBlocks();
    /* the demo's own colours: the lock is the same gold as its key, the
       bridge is bare stone and the ladders are wood, so nothing reads alike */
    blocks[LOCKED].ink = 6;
    blocks[LOCKED].bright = true;
    blocks[CRUMBLE].ink = 7;
    blocks[CRUMBLE].bright = false;
    blocks[LADDER].ink = 6;
    blocks[LADDER].bright = false;
    blocks[EXIT].ink = 7;
    blocks[EXIT].bright = true;
    blocks.push(SGM.mkBlock('Door home', 'door', 3, 0, true, blocks[DOOR].rows, 1));

    var sprites = SGM.defaultSprites();
    sprites.push(SGM.mkSprite('Gunner', 'enemy', 4, true, 'shooter', 16, [[
      '..####..',
      '.#....#.',
      '.#.##.#.',
      '.######.',
      '########',
      '#..##..#',
      '.#....#.',
      '.#.#.#..'
    ]]));

    return SGM.normalise({
      version: 1,
      name: 'Spectrum Demo',
      target: 48,
      lives: 3,
      pickupScore: 10,
      jump: 220,
      walk: 80,
      titleOn: true,
      titleRoom: 0,
      blocks: blocks,
      sprites: sprites,
      sounds: SGM.defaultSounds(),
      levels: [courtyard(), vault(), skyRun()],
      activeLevel: 0
    });
  };
})(window.SGM);
