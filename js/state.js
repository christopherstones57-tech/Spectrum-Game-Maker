/* Project model, saved in the device's own storage, plus the memory budget
   that keeps a game inside 48K or 128K of Spectrum RAM. */
(function (SGM) {
  'use strict';

  SGM.LEVEL_COLS = 32;
  SGM.LEVEL_ROWS = 24;
  SGM.LEVEL_CELLS = SGM.LEVEL_COLS * SGM.LEVEL_ROWS;
  SGM.MAX_SCREENS = 3;

  SGM.BLOCK_KINDS = [
    { value: 'empty', label: 'Empty (walk through)' },
    { value: 'solid', label: 'Solid (wall / floor)' },
    { value: 'ladder', label: 'Ladder (climb up and down)' },
    { value: 'hazard', label: 'Hazard (kills on touch)' },
    { value: 'pickup', label: 'Pickup (collect)' },
    { value: 'exit', label: 'Exit (next room)' },
    { value: 'door', label: 'Door (leads to a room)' },
    { value: 'key', label: 'Key (opens locks)' },
    { value: 'locked', label: 'Locked (needs a key)' },
    { value: 'crumble', label: 'Crumbling (breaks when stood on)' },
    { value: 'conveyor', label: 'Conveyor (carries the hero sideways)' },
    { value: 'moving', label: 'Moving (slides back and forth)' },
    { value: 'appearing', label: 'Appearing (stands solid, then vanishes)' },
    { value: 'spring', label: 'Spring (bounces the hero up)' }
  ];

  SGM.BEHAVIOURS = [
    { value: 'patrol', label: 'Patrol left and right' },
    { value: 'chaser', label: 'Chase the hero' },
    { value: 'jumper', label: 'Jump up and down' },
    { value: 'shooter', label: 'Shoot at the hero' },
    { value: 'static', label: 'Stay put' }
  ];

  /* The beeper's range and the shape of a sound pattern. */
  SGM.SOUND_MIN_PITCH = 36;      /* C2 */
  SGM.SOUND_MAX_PITCH = 96;      /* C7 */
  SGM.MAX_NOTES = 16;            /* per pattern */
  SGM.MAX_FRAMES = 50;           /* a note lasts at most a second */

  function block(name, kind, ink, paper, bright, rows, target) {
    var b = { name: name, kind: kind, ink: ink, paper: paper, bright: bright, rows: SGM.copyRows(rows) };
    if (kind === 'door') b.target = SGM.clampRoomTarget(target);
    if (kind === 'conveyor') b.direction = 'right';
    if (kind === 'moving') b.travel = 2;
    if (kind === 'appearing') b.period = 2;
    return b;
  }

  SGM.clampTravel = function (value) {
    var n = Math.round(Number(value));
    if (isNaN(n)) n = 2;
    return Math.max(1, Math.min(8, n));
  };

  SGM.clampPeriod = function (value) {
    var n = Math.round(Number(value));
    if (isNaN(n)) n = 2;
    return Math.max(1, Math.min(8, n));
  };

  /* Door blocks name the room they lead to, as the room number shown in the
     Level tab, counting from 1. */
  SGM.clampRoomTarget = function (value) {
    var t = Math.round(Number(value));
    if (isNaN(t) || t < 1) t = 1;
    return Math.min(99, t);
  };

  function sound(key, name, notes) {
    return {
      key: key,
      name: name,
      notes: notes.map(function (pair) {
        return { pitch: pair[0], duration: pair[1] };
      })
    };
  }

  SGM.clampPitch = function (pitch) {
    var p = Math.round(Number(pitch));
    if (isNaN(p)) p = 60;
    return Math.max(SGM.SOUND_MIN_PITCH, Math.min(SGM.SOUND_MAX_PITCH, p));
  };

  function clampInt(value, min, max, fallback) {
    var n = Math.round(Number(value));
    if (isNaN(n)) n = fallback;
    return Math.max(min, Math.min(max, n));
  }

  /* One short beep pattern for each thing that happens in the game. */
  SGM.defaultSounds = function () {
    return [
      sound('baddie', 'Bad guy', [[57, 3], [52, 5]]),
      sound('pickup', 'Pickup', [[72, 2], [76, 2], [79, 5]]),
      sound('jump', 'Jump', [[64, 2], [72, 3]]),
      sound('death', 'Death', [[67, 3], [64, 3], [60, 3], [55, 8]]),
      sound('exit', 'Exit', [[72, 3], [76, 3], [79, 3], [84, 8]])
    ];
  };

  function sprite(name, kind, ink, bright, behaviour, speed, frames) {
    return {
      name: name,
      kind: kind,
      ink: ink,
      bright: bright,
      behaviour: behaviour,
      speed: speed,
      frames: frames.map(function (rows) { return SGM.copyRows(rows); })
    };
  }

  SGM.mkBlock = block;
  SGM.mkSprite = sprite;

  SGM.defaultBlocks = function () {
    return [
      block('Empty', 'empty', 0, 0, false, [
        '........', '........', '........', '........',
        '........', '........', '........', '........'
      ]),
      block('Brick', 'solid', 2, 0, false, [
        '########', '#......#', '#.####.#', '#.#..#.#',
        '#.#..#.#', '#.####.#', '#......#', '########'
      ]),
      block('Ground', 'solid', 4, 0, false, [
        '########', '#.#.#.#.', '########', '.#.#.#.#',
        '########', '#.#.#.#.', '########', '.#.#.#.#'
      ]),
      block('Platform', 'solid', 5, 0, false, [
        '########', '########', '#......#', '#......#',
        '........', '........', '........', '........'
      ]),
      block('Spikes', 'hazard', 2, 0, true, [
        '........', '........', '........', '..#..#..',
        '..#..#..', '.####...', '######..', '########'
      ]),
      block('Coin', 'pickup', 6, 0, true, [
        '..####..', '.#....#.', '#..##..#', '#..##..#',
        '#..##..#', '#..##..#', '.#....#.', '..####..'
      ]),
      block('Exit', 'exit', 5, 0, true, [
        '..####..', '..#..#..', '..#.##..', '..#.##..',
        '..#.##..', '..#.##..', '..#..#..', '..####..'
      ]),
      block('Rock', 'solid', 7, 0, false, [
        '..####..', '.#....#.', '#..##..#', '#.####.#',
        '#..##..#', '.#....#.', '..####..', '........'
      ]),
      block('Ladder', 'ladder', 5, 0, false, [
        '.#....#.', '.#....#.', '.######.', '.#....#.',
        '.#....#.', '.######.', '.#....#.', '.#....#'
      ]),
      block('Door', 'door', 3, 0, true, [
        '..####..', '.#....#.', '#......#', '#......#',
        '#......#', '#.....##', '#......#', '########'
      ], 2),
      block('Key', 'key', 6, 0, true, [
        '..###...', '.#...#..', '.#...#..', '..###...',
        '...#....', '...##...', '...#....', '...####.'
      ]),
      block('Locked', 'locked', 1, 0, true, [
        '..####..', '.#....#.', '.#....#.', '.######.',
        '########', '###..###', '###..###', '########'
      ]),
      block('Crumbling', 'crumble', 6, 0, false, [
        '########', '#..#...#', '#..#..#.', '#...#..#',
        '#...#..#', '#..#.#.#', '#..#...#', '########'
      ]),
      block('Conveyor', 'conveyor', 5, 0, true, [
        '........', '..#.....', '..##....', '..###...',
        '..####..', '..###...', '..##....', '..#.....'
      ]),
      block('Appearing', 'appearing', 4, 0, true, [
        '#.#.#.#.', '........', '#......#', '........',
        '#......#', '........', '#......#', '#.#.#.#.'
      ]),
      block('Spring', 'spring', 6, 0, true, [
        '..####..', '..#..#..', '..####..', '..#..#..',
        '..####..', '..#..#..', '..####..', '########'
      ])
    ];
  };

  SGM.defaultSprites = function () {
    return [
      sprite('Hero', 'player', 6, true, 'static', 0, [
        [
          '..####..', '..####..', '..#..#..', '.######.',
          '#.####.#', '..####..', '..#..#..', '.#....#.'
        ],
        [
          '..####..', '..####..', '..#..#..', '.######.',
          '#.####.#', '..####..', '..#..#..', '.#....#.'
        ]
      ]),
      sprite('Blob', 'enemy', 3, false, 'patrol', 20, [
        [
          '........', '..####..', '.######.', '##.##.##',
          '########', '########', '.#.##.#.', '........'
        ],
        [
          '........', '..####..', '.######.', '##.##.##',
          '########', '########', '#.####.#', '........'
        ]
      ]),
      sprite('Skull', 'enemy', 2, false, 'patrol', 16, [
        [
          '..####..', '.#....#.', '#.#..#.#', '#.#..#.#',
          '#..##..#', '.#....#.', '..####..', '........'
        ]
      ]),
      sprite('Bat', 'enemy', 5, true, 'chaser', 26, [
        [
          '........', '#......#', '##....##', '.######.',
          '########', '..####..', '........', '........'
        ],
        [
          '........', '........', '.##..##.', '.######.',
          '########', '..####..', '........', '........'
        ]
      ])
    ];
  };

  SGM.blankLevel = function (name, width) {
    var screens = Math.max(1, Math.min(SGM.MAX_SCREENS, width || 1));
    var cols = SGM.LEVEL_COLS * screens;
    var cells = [];
    var i;
    for (i = 0; i < cols * SGM.LEVEL_ROWS; i++) cells.push(0);
    for (i = 0; i < cols; i++) {
      cells[(SGM.LEVEL_ROWS - 2) * cols + i] = 2;
      cells[(SGM.LEVEL_ROWS - 1) * cols + i] = 2;
    }
    return {
      name: name || 'Room 1',
      width: screens,
      cells: cells,
      enemies: [],
      start: { x: 2, y: SGM.LEVEL_ROWS - 3 }
    };
  };

  /* Grow or shrink a room to a number of screens, keeping what is already drawn. */
  SGM.resizeLevel = function (level, screens) {
    var width = Math.max(1, Math.min(SGM.MAX_SCREENS, screens || 1));
    if (width === (level.width || 1) && level.cells.length === SGM.LEVEL_COLS * width * SGM.LEVEL_ROWS) return level;
    var oldCols = level.width ? SGM.LEVEL_COLS * level.width : SGM.LEVEL_COLS;
    var cols = SGM.LEVEL_COLS * width;
    var cells = [];
    var x;
    var y;
    for (y = 0; y < SGM.LEVEL_ROWS; y++) {
      for (x = 0; x < cols; x++) {
        cells.push(x < oldCols && x < level.cells.length - y * oldCols
          ? level.cells[y * oldCols + x] || 0
          : 0);
      }
    }
    if (width > (level.width || 1)) {
      /* a new screen starts with a floor, like a fresh room */
      for (x = oldCols; x < cols; x++) {
        cells[(SGM.LEVEL_ROWS - 2) * cols + x] = 2;
        cells[(SGM.LEVEL_ROWS - 1) * cols + x] = 2;
      }
    }
    level.width = width;
    level.cells = cells;
    level.enemies = level.enemies.filter(function (e) {
      return e.x >= 0 && e.x < cols;
    });
    if (level.start.x >= cols) level.start.x = Math.max(0, cols - 3);
    return level;
  };

  SGM.levelColumns = function (level) {
    return SGM.LEVEL_COLS * (level.width || 1);
  };

  SGM.defaultProject = function () {
    var level = SGM.blankLevel('Room 1');
    var x;
    for (x = 8; x <= 12; x++) level.cells[17 * SGM.LEVEL_COLS + x] = 3;
    /* a ladder from the floor up through the platform, so the height can be climbed */
    for (var y = 17; y <= 21; y++) level.cells[y * SGM.LEVEL_COLS + 8] = 8;
    for (x = 18; x <= 21; x++) level.cells[13 * SGM.LEVEL_COLS + x] = 1;
    level.cells[20 * SGM.LEVEL_COLS + 14] = 5;
    level.cells[20 * SGM.LEVEL_COLS + 20] = 5;
    level.cells[12 * SGM.LEVEL_COLS + 20] = 5;
    level.cells[21 * SGM.LEVEL_COLS + 29] = 6;
    level.cells[21 * SGM.LEVEL_COLS + 24] = 4;
    level.enemies.push({ x: 10, y: 16, sprite: 1, dir: 1 });

    return {
      version: 1,
      name: 'My First Game',
      target: 48,
      lives: 3,
      pickupScore: 1,
      jump: 200,
      walk: 70,
      stompOn: false,
      titleOn: false,
      titleRoom: 0,
      blocks: SGM.defaultBlocks(),
      sprites: SGM.defaultSprites(),
      sounds: SGM.defaultSounds(),
      levels: [level],
      activeLevel: 0
    };
  };

  /* A wiped game: nothing drawn anywhere, just the empty cell to paint from,
     the hero, the stock sounds and one blank room. */
  SGM.wipedProject = function () {
    var level = SGM.blankLevel('Room 1');
    for (var i = 0; i < level.cells.length; i++) level.cells[i] = 0;
    return {
      version: 1,
      name: 'My First Game',
      target: 48,
      lives: 3,
      pickupScore: 1,
      jump: 200,
      walk: 70,
      stompOn: false,
      titleOn: false,
      titleRoom: 0,
      blocks: [SGM.defaultBlocks()[0]],
      sprites: [SGM.defaultSprites()[0]],
      sounds: SGM.defaultSounds(),
      levels: [level],
      activeLevel: 0
    };
  };

  SGM.normalise = function (project) {
    var p = project || SGM.defaultProject();
    if (!p.blocks || !p.blocks.length) p.blocks = SGM.defaultBlocks();
    if (!p.sprites || !p.sprites.length) p.sprites = SGM.defaultSprites();
    if (!p.levels || !p.levels.length) p.levels = [SGM.blankLevel('Room 1')];
    if (p.target !== 128) p.target = 48;
    if (typeof p.activeLevel !== 'number' || p.activeLevel >= p.levels.length) p.activeLevel = 0;
    if (!p.name) p.name = 'Untitled Game';

    /* game settings: starting lives, pickup score, jump, walk, stomping and the title screen */
    p.lives = clampInt(p.lives, 1, 9, 3);
    p.pickupScore = clampInt(p.pickupScore, 0, 100, 1);
    p.jump = clampInt(p.jump, 60, 320, 200);
    p.walk = clampInt(p.walk, 20, 200, 70);
    p.stompOn = !!p.stompOn;
    p.titleOn = !!p.titleOn;
    p.titleRoom = clampInt(p.titleRoom, 0, Math.max(0, p.levels.length - 1), 0);

    var savedSounds = {};
    (p.sounds || []).forEach(function (s) {
      if (s && s.key) savedSounds[s.key] = s;
    });
    p.sounds = SGM.defaultSounds().map(function (fresh) {
      var saved = savedSounds[fresh.key];
      if (!saved || !saved.notes || typeof saved.notes.length !== 'number') return fresh;
      fresh.notes = [];
      for (var n = 0; n < saved.notes.length && n < SGM.MAX_NOTES; n++) {
        var raw = saved.notes[n];
        if (!raw) continue;
        fresh.notes.push({
          pitch: SGM.clampPitch(raw.pitch),
          duration: Math.max(1, Math.min(SGM.MAX_FRAMES, Math.round(Number(raw.duration)) || 1))
        });
      }
      return fresh;
    });

    p.levels.forEach(function (level) {
      if (typeof level.width !== 'number' || level.width < 1 || level.width > SGM.MAX_SCREENS) level.width = 1;
      if (!level.cells || level.cells.length !== SGM.LEVEL_COLS * level.width * SGM.LEVEL_ROWS) {
        var width = level.cells && level.cells.length > SGM.LEVEL_CELLS
          ? Math.ceil(level.cells.length / SGM.LEVEL_CELLS)
          : 1;
        var fresh = SGM.blankLevel(level.name, Math.max(1, Math.min(SGM.MAX_SCREENS, width)));
        level.cells = fresh.cells;
        level.start = fresh.start;
        level.width = fresh.width;
      }
      if (!level.enemies) level.enemies = [];
      if (!level.start) level.start = { x: 2, y: SGM.LEVEL_ROWS - 3 };
      level.enemies.forEach(function (e) {
        if (typeof e.sprite !== 'number' || e.sprite >= p.sprites.length) e.sprite = 0;
        if (!e.dir) e.dir = 1;
      });
    });

    p.blocks.forEach(function (b, i) {
      if (i === 0) { b.kind = 'empty'; b.name = 'Empty'; }
      if (b.kind === 'door') b.target = SGM.clampRoomTarget(b.target);
      if (b.kind === 'conveyor') b.direction = b.direction === 'left' ? 'left' : 'right';
      if (b.kind === 'moving') b.travel = SGM.clampTravel(b.travel);
      if (b.kind === 'appearing') b.period = SGM.clampPeriod(b.period);
      if (!b.rows || b.rows.length !== 8) b.rows = SGM.blankRows();
    });

    return p;
  };

  /* Memory the finished game eats on the target machine. */
  SGM.memoryReport = function (project) {
    var screenBytes = 6912;                                   /* 6144 bitmap + 768 attributes */
    var systemBytes = project.target === 128 ? 8192 : 6144;  /* engine code, stack, variables */
    var total = project.target === 128 ? 131072 : 49152;

    var blockBytes = project.blocks.length * 9;              /* 8 bytes of bits + 1 attribute */
    var spriteBytes = 0;
    project.sprites.forEach(function (s) { spriteBytes += s.frames.length * 9; });
    var levelBytes = 0;
    var cellBytes = 0;
    project.levels.forEach(function (l) {
      var cols = SGM.levelColumns(l);
      levelBytes += cols * SGM.LEVEL_ROWS;                   /* one byte per 8x8 cell */
      levelBytes += l.enemies.length * 3;                    /* x, y, sprite id */
      levelBytes += 2;                                       /* start column and row */
      for (var i = 0; i < l.cells.length; i++) if (l.cells[i]) cellBytes++;
    });

    var noteCount = 0;
    var soundBytes = 0;
    (project.sounds || []).forEach(function (s) {
      soundBytes += 1 + s.notes.length * 2;                  /* count byte, then pitch and duration */
      noteCount += s.notes.length;
    });

    var parts = [
      { label: 'Screen', note: '6144 bitmap + 768 attributes', bytes: screenBytes },
      { label: 'Engine, stack, variables', note: project.target === 128 ? '128K edition' : '48K edition', bytes: systemBytes },
      { label: 'Blocks', note: project.blocks.length + ' x 9 bytes', bytes: blockBytes },
      { label: 'Bad guys and hero', note: project.sprites.length + ' sprites, ' + (spriteBytes / 9) + ' frames', bytes: spriteBytes },
      { label: 'Sounds', note: (project.sounds || []).length + ' patterns, ' + noteCount + ' notes', bytes: soundBytes },
      { label: 'Rooms', note: project.levels.length + ' rooms, ' + cellBytes + ' cells used, ' + levelBytes + ' bytes', bytes: levelBytes }
    ];

    var used = 0;
    parts.forEach(function (p) { used += p.bytes; });
    return {
      total: total,
      used: used,
      free: total - used,
      over: used > total,
      parts: parts
    };
  };

  SGM.formatBytes = function (bytes) {
    var n = Math.abs(bytes);
    if (n >= 1024) return (bytes / 1024).toFixed(1) + 'K';
    return bytes + 'B';
  };

  var STORE_KEY = 'spectrum-game-maker.v1';

  SGM.store = {
    save: function (project) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(project));
        return true;
      } catch (err) {
        return false;
      }
    },
    load: function () {
      try {
        var raw = localStorage.getItem(STORE_KEY);
        if (!raw) return null;
        var parsed = JSON.parse(raw);
        if (!parsed || !parsed.blocks || !parsed.sprites || !parsed.levels) return null;
        return SGM.normalise(parsed);
      } catch (err) {
        return null;
      }
    },
    clear: function () {
      try { localStorage.removeItem(STORE_KEY); } catch (err) { /* ignore */ }
    }
  };
})(window.SGM);
