/* The game engine: runs a project as a Spectrum-shaped platform game, one
   screen per room, 8x8 cells, attributes per cell. No DOM beyond the screen. */
(function (SGM) {
  'use strict';

  var COLS = 32 * 3;
  var ROWS = 24;
  var CELL = 8;

  var GRAVITY = 540;
  var WALK = 70;
  var JUMP = 200;
  var TERMINAL = 300;
  var CLIMB = 56;
  var SHOT = 240;
  var SHOT_GAP = 0.28;
  var ENEMY_SHOT = 150;
  var SHOT_PERIOD = 1.1;
  var CRUMBLE_TIME = 0.5;

  /* A wired or Bluetooth joypad — an Xbox, PlayStation or any other pad the
     browser reports as a standard gamepad — drives the hero the same way the
     keys do: the left stick or D-pad moves and climbs, A jumps, and B, X, Y,
     the shoulders and the triggers fire. The pad is polled once a frame while
     a game runs, so an untouched pad is left alone and one taken away lets go
     of what it was holding. */
  var PAD_DEADZONE = 0.28;
  var PAD_FIRE_BUTTONS = [1, 2, 3, 4, 5, 6, 7]; /* B, X, Y, LB, RB, LT, RT */

  SGM.gamepadButton = function (pad, index) {
    var b = pad.buttons && pad.buttons[index];
    if (!b) return false;
    return !!b.pressed || (b.value || 0) > 0.5;
  };

  SGM.connectedGamepad = function () {
    if (typeof navigator.getGamepads !== 'function') return null;
    var pads;
    try { pads = navigator.getGamepads(); } catch (err) { return null; }
    if (!pads) return null;
    var other = null;
    for (var i = 0; i < pads.length; i++) {
      var pad = pads[i];
      if (!pad || pad.connected === false) continue;
      if (pad.mapping === 'standard' || /xbox|dualshock|dualsense|gamepad/i.test(pad.id || '')) return pad;
      if (!other) other = pad;
    }
    return other;
  };

  SGM.gamepadName = function (pad) {
    return (pad.id || 'Controller').replace(/\s*\(.*$/, '').trim() || 'Controller';
  };

  SGM.gamepadInput = function () {
    var pad = SGM.connectedGamepad();
    var state = { pad: pad, left: false, right: false, up: false, down: false, jump: false, fire: false };
    if (!pad) return state;
    var dx = 0;
    var dy = 0;
    var axes = pad.axes || [];
    var ax = Number(axes[0]) || 0;
    var ay = Number(axes[1]) || 0;
    var mag = Math.sqrt(ax * ax + ay * ay);
    if (mag > PAD_DEADZONE) {
      var nx = ax / mag;
      var ny = ay / mag;
      if (nx > 0.38) dx = 1;
      else if (nx < -0.38) dx = -1;
      if (ny > 0.38) dy = 1;
      else if (ny < -0.38) dy = -1;
    }
    /* The D-pad is buttons 12-15 in the standard mapping and takes over the
       axis it is pressed on: a stick resting off-centre never fights it. */
    if (SGM.gamepadButton(pad, 12)) dy = -1;
    if (SGM.gamepadButton(pad, 13)) dy = 1;
    if (SGM.gamepadButton(pad, 14)) dx = -1;
    if (SGM.gamepadButton(pad, 15)) dx = 1;
    state.left = dx < 0;
    state.right = dx > 0;
    state.up = dy < 0;
    state.down = dy > 0;
    state.jump = SGM.gamepadButton(pad, 0);
    for (var i = 0; i < PAD_FIRE_BUTTONS.length; i++) {
      if (SGM.gamepadButton(pad, PAD_FIRE_BUTTONS[i])) { state.fire = true; break; }
    }
    return state;
  };

  /* A line that names the connected joypad, or says how one connects. */
  SGM.gamepadHint = function (el, idleText, connectedText) {
    function show() {
      var pad = SGM.connectedGamepad();
      el.textContent = pad ? connectedText(SGM.gamepadName(pad)) : idleText;
    }
    window.addEventListener('gamepadconnected', show);
    window.addEventListener('gamepaddisconnected', show);
    show();
    return show;
  };

  /* Game settings set in the Play tab: the lives a game starts with and the
     score one pickup is worth. */
  SGM.gameLives = function (project) {
    var n = Math.round(Number(project && project.lives));
    if (isNaN(n)) n = 3;
    return Math.max(1, Math.min(9, n));
  };

  SGM.gamePickupScore = function (project) {
    var n = Math.round(Number(project && project.pickupScore));
    if (isNaN(n)) n = 1;
    return Math.max(0, Math.min(100, n));
  };

  SGM.gameJump = function (project) {
    var n = Math.round(Number(project && project.jump));
    if (isNaN(n)) n = JUMP;
    return Math.max(60, Math.min(320, n));
  };

  SGM.gameWalk = function (project) {
    var n = Math.round(Number(project && project.walk));
    if (isNaN(n)) n = WALK;
    return Math.max(20, Math.min(200, n));
  };

  SGM.gameStomp = function (project) {
    return !!(project && project.stompOn);
  };

  function Game(screen, project, levelIndex, options) {
    var self = this;
    this.screen = screen;
    this.project = project;
    this.levelIndex = levelIndex || 0;
    this.startIndex = levelIndex || 0;
    this.options = options || {};
    this.onEvent = this.options.onEvent || function () {};

    this.baseKeys = { left: false, right: false, up: false, down: false, jump: false, fire: false };
    this.keys = { left: false, right: false, up: false, down: false, jump: false, fire: false };
    this.running = false;
    this.raf = null;
    this.last = 0;
    this.lives = SGM.gameLives(project);
    this.score = 0;
    this.state = 'playing';
    this.titleTimer = 0;
    this.keyCount = 0;
    this.enemies = [];
    this.movers = [];
    this.appearTime = 0;
    this.doorLock = false;
    this.bullets = [];
    this.enemyShots = [];
    this.fireCooldown = 0;
    this.crumble = {};
    this.stompFalling = false;
    this.stompPrevFoot = 0;

    this._loop = function (ts) { self.loop(ts); };
    this._keyDown = function (e) { self.handleKey(e, true); };
    this._keyUp = function (e) { self.handleKey(e, false); };

    this.prepare();
    this.begin();
  }

  Game.prototype.prepare = function () {
    this.blockBits = this.project.blocks.map(function (b) {
      return SGM.rowsToBits(b.rows);
    });
    this.spriteBits = this.project.sprites.map(function (s) {
      return s.frames.map(function (frame) { return SGM.rowsToBits(frame); });
    });
    this.playerSprite = 0;
    for (var i = 0; i < this.project.sprites.length; i++) {
      if (this.project.sprites[i].kind === 'player') { this.playerSprite = i; break; }
    }
  };

  /* The room used as the title screen, or -1 when there is no title screen. */
  Game.prototype.titleRoomIndex = function () {
    var p = this.project;
    if (!p || !p.titleOn) return -1;
    var levels = p.levels || [];
    if (!levels.length) return -1;
    var room = Math.round(Number(p.titleRoom));
    if (isNaN(room) || room < 0 || room >= levels.length) room = 0;
    return room;
  };

  /* The first frame of a game: its title screen when it has one, otherwise
     straight into the room the game starts at. */
  Game.prototype.begin = function () {
    this.lives = SGM.gameLives(this.project);
    this.score = 0;
    this.keyCount = 0;
    this.onEvent('keys', this.keyCount);
    this.titleTimer = 0;
    if (this.titleRoomIndex() >= 0) this.showTitle();
    else this.loadLevel(this.startIndex);
  };

  Game.prototype.showTitle = function () {
    var room = this.titleRoomIndex();
    if (room < 0) {
      this.loadLevel(this.startIndex);
      return;
    }
    var level = this.project.levels[room];
    this.state = 'title';
    this.levelIndex = room;
    this.cells = level.cells.slice();
    this.cols = Math.max(1, Math.round(this.cells.length / ROWS));
    this.width = this.cols * CELL;
    this.cameraX = 0;
    this.enemies = [];
    this.movers = [];
    this.appearTime = 0;
    this.doorLock = false;
    this.bullets = [];
    this.enemyShots = [];
    this.fireCooldown = 0;
    this.crumble = {};
    this.onEvent('title');
  };

  /* Jump on the title screen and the game itself begins. */
  Game.prototype.startGame = function () {
    this.lives = SGM.gameLives(this.project);
    this.score = 0;
    this.keyCount = 0;
    this.titleTimer = 0;
    this.onEvent('lives', this.lives);
    this.onEvent('keys', this.keyCount);
    this.onEvent('score', this.score);
    this.loadLevel(this.startIndex);
  };

  /* Hold the end message for a moment, then back to the title screen. */
  Game.prototype.endMessage = function () {
    if (this.titleRoomIndex() >= 0) this.titleTimer = 1.4;
  };

  /* The game name in block letters over the title room. */
  Game.prototype.drawTitle = function () {
    var name = String(this.project.name || '').toUpperCase();
    if (!name.replace(/ /g, '')) name = 'GAME';
    if (name.length > SGM.COLS) name = name.slice(0, SGM.COLS);
    var col = Math.floor((SGM.COLS - name.length) / 2);
    SGM.drawBlockText(this.screen, name, col, 6, 15, 0);
  };

  Game.prototype.loadLevel = function (index, fromRoom) {
    var levels = this.project.levels;
    if (!levels.length) return;
    if (index < 0 || index >= levels.length) index = 0;

    this.levelIndex = index;
    var level = levels[index];
    this.cells = level.cells.slice();
    this.cols = Math.max(1, Math.round(this.cells.length / ROWS));
    this.width = this.cols * CELL;
    this.cameraX = 0;

    this.enemies = (level.enemies || []).map(function (e) {
      return {
        sprite: e.sprite,
        x: e.x * CELL,
        y: e.y * CELL,
        baseY: e.y * CELL,
        dir: e.dir || 1,
        frame: 0,
        anim: 0,
        timer: 0
      };
    });

    this.movers = [];
    for (var i = 0; i < this.cells.length; i++) {
      var blockIndex = this.cells[i];
      var block = this.project.blocks[blockIndex];
      if (!block || block.kind !== 'moving') continue;
      var cx = i % this.cols;
      var cy = Math.floor(i / this.cols);
      var origin = cx * CELL;
      var travel = Math.max(1, Math.min(8, Math.round(Number(block.travel)) || 2)) * CELL;
      var max = Math.min(origin + travel, this.width - CELL);
      var dir = 1;
      var min = origin;
      if (max <= origin) {
        min = Math.max(0, origin - travel);
        max = origin;
        dir = -1;
      }
      this.movers.push({
        x: origin,
        y: cy * CELL,
        origin: min,
        max: max,
        dir: dir,
        block: blockIndex
      });
      this.cells[i] = 0;
    }

    var start = level.start || { x: 2, y: ROWS - 3 };
    var arrive = typeof fromRoom === 'number' ? this.findDoor(index, fromRoom) : null;
    var at = arrive || start;
    this.startCell = { x: at.x, y: at.y };
    this.player = {
      x: at.x * CELL + 1,
      y: at.y * CELL,
      w: 6,
      h: 8,
      vx: 0,
      vy: 0,
      onGround: false,
      face: 1,
      anim: 0
    };
    /* Coming through a door does not set a door off again until the hero
       steps off it, so two linked doors do not bounce him between rooms. */
    this.doorLock = typeof fromRoom === 'number';
    this.bullets = [];
    this.enemyShots = [];
    this.fireCooldown = 0;
    this.crumble = {};
    this.appearTime = 0;
    this.state = 'playing';
    this.updateCamera(true);
    this.onEvent('level', index);
  };

  /* Where the hero lands in the room a door leads to: the door there that
     leads back, else the room's first door, else null for the start point. */
  Game.prototype.findDoor = function (roomIndex, fromRoom) {
    var level = this.project.levels[roomIndex];
    if (!level) return null;
    var cols = SGM.levelColumns(level);
    var first = null;
    for (var i = 0; i < level.cells.length; i++) {
      var block = this.project.blocks[level.cells[i]];
      if (!block || block.kind !== 'door') continue;
      var cell = { x: i % cols, y: Math.floor(i / cols) };
      if (Math.round(Number(block.target)) === fromRoom + 1) return cell;
      if (!first) first = cell;
    }
    return first;
  };

  Game.prototype.useDoor = function (block) {
    var target = Math.round(Number(block.target));
    if (!(target >= 1 && target <= this.project.levels.length)) return;
    this.onEvent('exit');
    this.loadLevel(target - 1, this.levelIndex);
  };

  Game.prototype.blockAt = function (cx, cy) {
    if (cx < 0 || cx >= this.cols || cy < 0 || cy >= ROWS) return null;
    return this.project.blocks[this.cells[cy * this.cols + cx]] || null;
  };

  /* Appearing blocks start solid when a room is entered and alternate
     between showing and vanishing every Period seconds. */
  Game.prototype.appearingShown = function (block) {
    var period = Math.round(Number(block.period));
    if (isNaN(period)) period = 2;
    period = Math.max(1, Math.min(8, period));
    return (this.appearTime % (period * 2)) < period;
  };

  Game.prototype.solidBlock = function (b) {
    if (!b) return false;
    if (b.kind === 'solid' || b.kind === 'locked' ||
      b.kind === 'crumble' || b.kind === 'conveyor' ||
      b.kind === 'spring') return true;
    return b.kind === 'appearing' && this.appearingShown(b);
  };

  Game.prototype.isSolid = function (cx, cy) {
    if (cx < 0 || cx >= this.cols) return true;
    if (cy < 0) return false;
    if (cy >= ROWS) return true;
    return this.solidBlock(this.project.blocks[this.cells[cy * this.cols + cx]]);
  };

  /* The row of the cells that hold the hero up: he comes to rest a fraction of
     a pixel above them, so the cell just below his feet is the one he stands
     on, not the one his feet's own pixel falls in. */
  Game.prototype.supportRow = function () {
    return Math.floor((this.player.y + this.player.h + 1) / CELL);
  };

  /* True when the cell under the hero's feet is a spring. */
  Game.prototype.springUnder = function () {
    var p = this.player;
    var x0 = Math.floor(p.x / CELL);
    var x1 = Math.floor((p.x + p.w - 0.001) / CELL);
    var y0 = Math.floor((p.y + 1) / CELL);
    var y1 = Math.floor((p.y + 1 + p.h - 0.001) / CELL);
    for (var cy = y0; cy <= y1; cy++) {
      if (cy < 0 || cy >= ROWS) continue;
      for (var cx = x0; cx <= x1; cx++) {
        if (cx < 0 || cx >= this.cols) continue;
        var b = this.project.blocks[this.cells[cy * this.cols + cx]];
        if (b && b.kind === 'spring') return true;
      }
    }
    return false;
  };

  Game.prototype.kindAt = function (cx, cy) {
    var block = this.blockAt(cx, cy);
    return block ? block.kind : 'solid';
  };

  /* The hero holds a ladder when one is in the cell at his centre column and
     either at his feet, just above them, or just below them: standing on the
     top of a ladder counts, so he can step off it to either side. */
  Game.prototype.onLadder = function () {
    var p = this.player;
    var col = Math.floor((p.x + p.w / 2) / CELL);
    var row = Math.floor((p.y + p.h - 1) / CELL);
    return this.kindAt(col, row) === 'ladder' || this.kindAt(col, row - 1) === 'ladder' ||
           this.kindAt(col, row + 1) === 'ladder';
  };

  /* Which way a conveyor under the hero's feet moves him: -1 left, 1 right,
     and 0 when he is not standing on one. Belts pulling opposite ways cancel. */
  Game.prototype.conveyorDirection = function () {
    var p = this.player;
    if (!p.onGround) return 0;
    var row = this.supportRow();
    if (row < 0 || row >= ROWS) return 0;
    var x0 = Math.floor(p.x / CELL);
    var x1 = Math.floor((p.x + p.w - 0.001) / CELL);
    var sum = 0;
    for (var cx = x0; cx <= x1; cx++) {
      if (cx < 0 || cx >= this.cols) continue;
      var b = this.project.blocks[this.cells[row * this.cols + cx]];
      if (!b || b.kind !== 'conveyor') continue;
      sum += b.direction === 'left' ? -1 : 1;
    }
    if (sum > 0) return 1;
    if (sum < 0) return -1;
    return 0;
  };

  /* True while the hero's body would still be on a ladder at that height, so
     climbing stops with him on top of the topmost ladder cell, level with the
     blocks beside it, ready to walk off either way. */
  Game.prototype.canClimbTo = function (y) {
    var p = this.player;
    var col = Math.floor((p.x + p.w / 2) / CELL);
    var feet = y + p.h - 1;
    return this.kindAt(col, Math.floor(feet / CELL)) === 'ladder' ||
           this.kindAt(col, Math.floor((feet - 1) / CELL)) === 'ladder' ||
           this.kindAt(col, Math.floor((feet + 1) / CELL)) === 'ladder';
  };

  /* Move vertically a pixel at a time, stopping at solid blocks only. */
  Game.prototype.climb = function (dy) {
    var p = this.player;
    if (!dy) return false;
    var step = dy > 0 ? 1 : -1;
    var remaining = Math.abs(dy);
    var moved = false;
    while (remaining > 0) {
      var amount = remaining > 1 ? 1 : remaining;
      var ny = p.y + step * amount;
      if (this.hits(p.x, ny)) break;
      if (!this.canClimbTo(ny)) {
        /* climbing up past the top of the ladder: stand him exactly on its
           top surface, level with the blocks beside it */
        if (step < 0) {
          var top = Math.floor(p.y / CELL) * CELL;
          if (top < p.y) {
            p.y = top;
            moved = true;
          }
        }
        break;
      }
      p.y = ny;
      remaining -= amount;
      moved = true;
    }
    return moved;
  };

  /* A block right beside the top of a ladder whose top is one cell higher:
     pressing that way climbs the hero up onto the top of the block. */
  Game.prototype.climbOnto = function (dir) {
    var p = this.player;
    if (!dir) return false;
    if (this.canClimbTo(p.y - 1)) return false;
    var row = Math.floor(p.y / CELL);
    if (row < 1) return false;
    var x0 = Math.floor(p.x / CELL);
    var x1 = Math.floor((p.x + p.w - 0.001) / CELL);
    var ahead = dir > 0 ? x1 + 1 : x0 - 1;
    if (ahead < 0 || ahead >= this.cols) return false;
    var block = this.project.blocks[this.cells[row * this.cols + ahead]];
    if (!this.solidBlock(block)) return false;
    var nx = ahead * CELL + 1;
    var ny = (row - 1) * CELL;
    if (this.hits(nx, ny)) return false;
    p.x = nx;
    p.y = ny;
    p.vy = 0;
    p.onGround = true;
    return true;
  };

  /* Keep the hero in the middle of the view, easing in when he walks, but
     never show anything outside the room. A one-screen room never scrolls. */
  Game.prototype.updateCamera = function (snap) {
    var half = SGM.SCREEN_W / 2;
    var target = this.player.x + this.player.w / 2 - half;
    var maxX = Math.max(0, this.width - SGM.SCREEN_W);
    if (target < 0) target = 0;
    if (target > maxX) target = maxX;
    if (snap) {
      this.cameraX = target;
    } else {
      this.cameraX += (target - this.cameraX) * 0.18;
      if (Math.abs(target - this.cameraX) < 0.5) this.cameraX = target;
    }
  };

  Game.prototype.hits = function (x, y) {
    var p = this.player;
    var x0 = Math.floor(x / CELL);
    var x1 = Math.floor((x + p.w - 0.001) / CELL);
    var y0 = Math.floor(y / CELL);
    var y1 = Math.floor((y + p.h - 0.001) / CELL);
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (this.isSolid(cx, cy)) return true;
      }
    }
    for (var i = 0; i < this.movers.length; i++) {
      var m = this.movers[i];
      if (x < m.x + CELL && x + p.w > m.x &&
          y < m.y + CELL && y + p.h > m.y) return true;
    }
    return false;
  };

  Game.prototype.moveX = function (dx) {
    var p = this.player;
    if (!dx) return;
    var step = dx > 0 ? 1 : -1;
    var remaining = Math.abs(dx);
    while (remaining > 0) {
      var amount = remaining > 1 ? 1 : remaining;
      var nx = p.x + step * amount;
      if (this.hits(nx, p.y)) { p.vx = 0; return; }
      p.x = nx;
      remaining -= amount;
    }
  };

  Game.prototype.moveY = function (dy) {
    var p = this.player;
    if (!dy) return '';
    var step = dy > 0 ? 1 : -1;
    var remaining = Math.abs(dy);
    while (remaining > 0) {
      var amount = remaining > 1 ? 1 : remaining;
      var ny = p.y + step * amount;
      if (this.hits(p.x, ny)) { p.vy = 0; return step > 0 ? 'floor' : 'ceil'; }
      p.y = ny;
      remaining -= amount;
    }
    return '';
  };

  Game.prototype.moverBlocked = function (mover, nx) {
    if (nx < 0 || nx + CELL > this.width) return true;
    var row = Math.floor(mover.y / CELL);
    var x0 = Math.floor(nx / CELL);
    var x1 = Math.floor((nx + CELL - 0.001) / CELL);
    for (var cx = x0; cx <= x1; cx++) {
      if (this.isSolid(cx, row)) return true;
    }
    return false;
  };

  /* Moving blocks slide at 16 pixels a second, turn at a wall, the room edge
     or the end of their travel, and carry the hero while he stands on one. */
  Game.prototype.updateMovers = function (dt) {
    var p = this.player;
    for (var i = 0; i < this.movers.length; i++) {
      var m = this.movers[i];
      var riding = p.onGround && (p.y + p.h) - m.y > -1.5 && (p.y + p.h) - m.y < 1.5 &&
        p.x < m.x + CELL && p.x + p.w > m.x;
      var dx = m.dir * 16 * dt;
      var nx = m.x + dx;
      var hit = false;
      if (dx > 0 && nx > m.max) hit = true;
      else if (dx < 0 && nx < m.origin) hit = true;
      else if (this.moverBlocked(m, nx)) hit = true;
      else if (!riding && nx < p.x + p.w && nx + CELL > p.x &&
               m.y < p.y + p.h && m.y + CELL > p.y) hit = true;
      if (hit) {
        m.dir = -m.dir;
        continue;
      }
      m.x = nx;
      if (riding) {
        this.moveX(dx);
        p.onGround = this.hits(p.x, p.y + 1);
      }
    }
  };

  Game.prototype.update = function (dt) {
    if (this.state === 'title') {
      if (this.keys.jump || this.keys.up) this.startGame();
      return;
    }
    if (this.state !== 'playing') {
      if (this.titleTimer > 0) {
        this.titleTimer -= dt;
        if (this.titleTimer <= 0) this.showTitle();
      }
      return;
    }
    var p = this.player;
    this.stompFalling = false;
    this.stompPrevFoot = p.y + p.h;
    this.appearTime += dt;
    this.updateMovers(dt);

    var dir = 0;
    if (this.keys.left) dir -= 1;
    if (this.keys.right) dir += 1;
    if (dir !== 0) {
      p.face = dir;
      p.anim += dt * 9;
    }
    p.vx = dir * SGM.gameWalk(this.project);
    this.moveX(p.vx * dt);

    var onLadder = this.onLadder();
    var climbing = false;

    if (onLadder && (this.keys.up || this.keys.down)) {
      climbing = this.climb((this.keys.up ? -CLIMB : CLIMB) * dt);
      if (climbing) {
        p.vy = 0;
        p.onGround = false;
        p.anim += dt * 7;
      }
    }

    if (dir !== 0 && onLadder && !climbing) this.climbOnto(dir);

    if (dir === 0 && !climbing) p.anim = 0;

    if (!climbing) {
      if ((this.keys.jump || this.keys.up) && p.onGround && !onLadder) {
        p.vy = -SGM.gameJump(this.project);
        p.onGround = false;
        this.onEvent('jump');
      }

      var grounded = this.hits(p.x, p.y + 1);
      if (onLadder && !grounded) {
        /* holding the ladder: no fall, no jump, you climb or step off */
        p.vy = 0;
        p.anim = 0;
      } else {
        p.vy += GRAVITY * dt;
        if (p.vy > TERMINAL) p.vy = TERMINAL;
      }

      var beforeY = p.y;
      var beforeFoot = p.y + p.h;
      var landing = this.moveY(p.vy * dt);
      p.onGround = landing === 'floor';
      this.stompFalling = p.y > beforeY;
      this.stompPrevFoot = beforeFoot;
      if (p.onGround && this.springUnder()) {
        p.vy = -SGM.gameJump(this.project) * 1.5;
        p.onGround = false;
      }
    }

    if (!climbing) {
      var belt = this.conveyorDirection();
      if (belt) {
        this.moveX(belt * SGM.gameWalk(this.project) / 2 * dt);
        p.onGround = this.hits(p.x, p.y + 1);
      }
    }

    this.updateCrumble(dt);
    this.openLocks();
    this.updateCamera(false);

    this.updateEnemies(dt);
    this.updateShots(dt);
    this.updateEnemyShots(dt);
    if (this.state !== 'playing') return;
    this.checkCells();
    if (this.state !== 'playing') return;
    this.checkEnemies();
  };

  Game.prototype.enemyBlocked = function (nx, y, dir) {
    var x0 = Math.floor(nx / CELL);
    var x1 = Math.floor((nx + CELL - 0.001) / CELL);
    var y0 = Math.floor(y / CELL);
    var y1 = Math.floor((y + CELL - 0.001) / CELL);
    var front = dir > 0 ? x1 : x0;
    for (var cy = y0; cy <= y1; cy++) {
      if (this.isSolid(front, cy)) return true;
    }
    return false;
  };

  Game.prototype.updateEnemies = function (dt) {
    var sprites = this.project.sprites;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      var sprite = sprites[e.sprite];
      if (!sprite) continue;
      var speed = sprite.speed || 16;
      var behaviour = sprite.behaviour || 'patrol';

      if (behaviour === 'patrol' || behaviour === 'chaser') {
        if (behaviour === 'chaser') {
          if (this.player.x > e.x + 1) e.dir = 1;
          else if (this.player.x < e.x - 1) e.dir = -1;
        }
        var nx = e.x + e.dir * speed * dt;
        if (this.enemyBlocked(nx, e.y, e.dir)) {
          e.dir = -e.dir;
        } else {
          e.x = nx;
        }
      } else if (behaviour === 'jumper') {
        e.timer += dt;
        e.y = e.baseY - Math.abs(Math.sin(e.timer * 2.2)) * 10;
      } else if (behaviour === 'shooter') {
        e.timer += dt;
        if (e.timer >= SHOT_PERIOD) {
          e.timer = 0;
          this.fireEnemyShot(e);
        }
      }

      if (sprite.frames.length > 1) {
        e.anim += dt;
        if (e.anim > 0.18) {
          e.anim = 0;
          e.frame = (e.frame + 1) % sprite.frames.length;
        }
      }
    }
  };

  /* Fire a bullet the way the hero faces, then fly every bullet straight on
     until it meets something; the cooldown keeps the screen from flooding. */
  Game.prototype.updateShots = function (dt) {
    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.keys.fire && this.fireCooldown <= 0) {
      this.shoot();
      this.fireCooldown = SHOT_GAP;
    }

    var flying = [];
    for (var i = 0; i < this.bullets.length; i++) {
      var shot = this.bullets[i];
      shot.x += shot.dir * SHOT * dt;
      if (!this.shotHits(shot)) flying.push(shot);
    }
    this.bullets = flying;
  };

  Game.prototype.shoot = function () {
    var p = this.player;
    var dir = p.face < 0 ? -1 : 1;
    this.bullets.push({
      x: dir > 0 ? p.x + p.w : p.x - 4,
      y: p.y + 3,
      w: 4,
      h: 2,
      dir: dir
    });
  };

  /* True when a bullet is done: it left the room, met a solid block, or
     touched a bad guy, which it knocks out. */
  Game.prototype.shotHits = function (shot) {
    if (shot.x + shot.w <= 0 || shot.x >= this.width) return true;
    if (shot.y + shot.h <= 0 || shot.y >= ROWS * CELL) return true;

    var x0 = Math.floor(shot.x / CELL);
    var x1 = Math.floor((shot.x + shot.w - 0.001) / CELL);
    var y0 = Math.floor(shot.y / CELL);
    var y1 = Math.floor((shot.y + shot.h - 0.001) / CELL);
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (this.isSolid(cx, cy)) return true;
      }
    }

    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (shot.x < e.x + CELL && shot.x + shot.w > e.x &&
          shot.y < e.y + CELL && shot.y + shot.h > e.y) {
        this.enemies.splice(i, 1);
        return true;
      }
    }
    return false;
  };

  /* A shooting bad guy fires along its own row, towards the hero. */
  Game.prototype.fireEnemyShot = function (enemy) {
    var dir = this.player.x < enemy.x ? -1 : 1;
    this.enemyShots.push({
      x: dir > 0 ? enemy.x + CELL : enemy.x - 4,
      y: enemy.y + 3,
      w: 4,
      h: 2,
      dir: dir
    });
  };

  Game.prototype.updateEnemyShots = function (dt) {
    var flying = [];
    for (var i = 0; i < this.enemyShots.length; i++) {
      var shot = this.enemyShots[i];
      shot.x += shot.dir * ENEMY_SHOT * dt;
      if (!this.enemyShotHits(shot)) flying.push(shot);
    }
    this.enemyShots = flying;
  };

  /* True when a bad guy's bullet is done: it left the room, met a solid
     block, or touched the hero, which costs him a life. */
  Game.prototype.enemyShotHits = function (shot) {
    if (shot.x + shot.w <= 0 || shot.x >= this.width) return true;
    if (shot.y + shot.h <= 0 || shot.y >= ROWS * CELL) return true;

    var x0 = Math.floor(shot.x / CELL);
    var x1 = Math.floor((shot.x + shot.w - 0.001) / CELL);
    var y0 = Math.floor(shot.y / CELL);
    var y1 = Math.floor((shot.y + shot.h - 0.001) / CELL);
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (this.isSolid(cx, cy)) return true;
      }
    }

    var p = this.player;
    if (shot.x < p.x + p.w && shot.x + shot.w > p.x &&
        shot.y < p.y + p.h && shot.y + shot.h > p.y) {
      this.die('enemy');
      return true;
    }
    return false;
  };

  /* A crumbling block stands until the hero steps on it, then breaks away a
     moment later and is gone for the rest of the room. */
  Game.prototype.updateCrumble = function (dt) {
    var p = this.player;
    if (p.onGround && this.hits(p.x, p.y + 1)) {
      var row = this.supportRow();
      if (row >= 0 && row < ROWS) {
        var x0 = Math.floor(p.x / CELL);
        var x1 = Math.floor((p.x + p.w - 0.001) / CELL);
        for (var cx = x0; cx <= x1; cx++) {
          if (cx < 0 || cx >= this.cols) continue;
          var idx = row * this.cols + cx;
          var b = this.project.blocks[this.cells[idx]];
          if (b && b.kind === 'crumble' && this.crumble[idx] === undefined) {
            this.crumble[idx] = CRUMBLE_TIME;
          }
        }
      }
    }

    for (var key in this.crumble) {
      var left = this.crumble[key] - dt;
      if (left <= 0) {
        this.cells[key | 0] = 0;
        delete this.crumble[key];
      } else {
        this.crumble[key] = left;
      }
    }
  };

  /* A key in hand opens the locked block the hero is touching: the block
     vanishes, the key is spent, and the way is clear. He comes to rest a
     fraction of a pixel short of a solid block, so the box he probes is his
     own grown by one pixel all round. */
  Game.prototype.openLocks = function () {
    if (this.keyCount <= 0) return;
    var p = this.player;
    var x0 = Math.floor((p.x - 1) / CELL);
    var x1 = Math.floor((p.x + p.w + 1) / CELL);
    var y0 = Math.floor((p.y - 1) / CELL);
    var y1 = Math.floor((p.y + p.h + 1) / CELL);
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (cx < 0 || cx >= this.cols || cy < 0 || cy >= ROWS) continue;
        var idx = cy * this.cols + cx;
        var b = this.project.blocks[this.cells[idx]];
        if (b && b.kind === 'locked') {
          this.cells[idx] = 0;
          this.keyCount -= 1;
          this.onEvent('keys', this.keyCount);
          return;
        }
      }
    }
  };

  Game.prototype.checkCells = function () {
    var p = this.player;
    var x0 = Math.floor(p.x / CELL);
    var x1 = Math.floor((p.x + p.w - 0.001) / CELL);
    var y0 = Math.floor(p.y / CELL);
    var y1 = Math.floor((p.y + p.h - 0.001) / CELL);
    var onDoor = false;
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) {
        if (cx < 0 || cx >= this.cols || cy < 0 || cy >= ROWS) continue;
        var idx = cy * this.cols + cx;
        var b = this.project.blocks[this.cells[idx]];
        if (!b) continue;
        if (b.kind === 'pickup') {
          this.cells[idx] = 0;
          this.score += SGM.gamePickupScore(this.project);
          this.onEvent('score', this.score);
        } else if (b.kind === 'key') {
          this.cells[idx] = 0;
          this.keyCount += 1;
          this.onEvent('keys', this.keyCount);
        } else if (b.kind === 'hazard') {
          this.die('hazard');
          return;
        } else if (b.kind === 'exit') {
          this.reachExit();
          return;
        } else if (b.kind === 'door') {
          onDoor = true;
          if (!this.doorLock) {
            this.useDoor(b);
            return;
          }
        }
      }
    }
    if (!onDoor) this.doorLock = false;
  };

  Game.prototype.checkEnemies = function () {
    var p = this.player;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.x < p.x + p.w && e.x + CELL > p.x && e.y < p.y + p.h && e.y + CELL > p.y) {
        if (SGM.gameStomp(this.project) && this.stompFalling &&
            this.stompPrevFoot <= e.y) {
          this.enemies.splice(i, 1);
          p.vy = -SGM.gameJump(this.project) / 2;
          p.onGround = false;
          this.onEvent('death', 'enemy');
          return;
        }
        this.die('enemy');
        return;
      }
    }
  };

  Game.prototype.die = function (cause) {
    if (this.state !== 'playing') return;
    this.onEvent('death', cause || 'hazard');
    this.lives -= 1;
    this.onEvent('lives', this.lives);
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.onEvent('gameover', this.score);
      this.endMessage();
      return;
    }
    this.player.x = this.startCell.x * CELL + 1;
    this.player.y = this.startCell.y * CELL;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = false;
    this.player.anim = 0;
    this.doorLock = true;
    this.updateCamera(true);
  };

  Game.prototype.reachExit = function () {
    if (this.state !== 'playing') return;
    this.onEvent('exit');
    var next = this.levelIndex + 1;
    if (next < this.project.levels.length) {
      this.loadLevel(next);
    } else {
      this.state = 'won';
      this.onEvent('win', this.score);
      this.endMessage();
    }
  };

  Game.prototype.render = function () {
    var s = this.screen;
    var blocks = this.project.blocks;
    var camera = Math.round(this.cameraX);
    var firstCol = Math.max(0, Math.floor(camera / CELL));
    s.clear(0);

    for (var row = 0; row < ROWS; row++) {
      for (var step = 0; step <= SGM.COLS; step++) {
        var cx = firstCol + step;
        if (cx >= this.cols) break;
        var idx = this.cells[row * this.cols + cx];
        if (!idx) continue;
        var b = blocks[idx];
        if (!b) continue;
        if (b.kind === 'appearing' && !this.appearingShown(b)) continue;
        s.drawBitsAt(cx * CELL - camera, row * CELL, this.blockBits[idx], SGM.inkIndex(b), SGM.paperIndex(b));
      }
    }

    /* the title screen is the chosen room with the game name over it */
    if (this.state === 'title') {
      this.drawTitle();
      s.present();
      return;
    }

    for (var m = 0; m < this.movers.length; m++) {
      var mover = this.movers[m];
      var moverBlock = blocks[mover.block];
      if (!moverBlock) continue;
      var mx = mover.x - camera;
      if (mx < -CELL || mx > SGM.SCREEN_W) continue;
      s.drawBitsAt(mx, mover.y, this.blockBits[mover.block],
        SGM.inkIndex(moverBlock), SGM.paperIndex(moverBlock));
    }

    var sprites = this.project.sprites;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      var enemy = sprites[e.sprite];
      var frames = this.spriteBits[e.sprite];
      if (!enemy || !frames) continue;
      var frame = frames[e.frame % frames.length];
      var ex = e.x - camera;
      if (ex < -CELL || ex > SGM.SCREEN_W) continue;
      s.drawSprite(ex, e.y, frame, SGM.inkIndex(enemy));
    }

    var hero = sprites[this.playerSprite];
    var heroFrames = this.spriteBits[this.playerSprite];
    if (hero && heroFrames) {
      var p = this.player;
      var heroFrame = heroFrames[0];
      if (heroFrames.length > 1 && p.anim > 0) {
        heroFrame = heroFrames[Math.floor(p.anim) % heroFrames.length];
      }
      s.drawSprite(p.x - camera, p.y, heroFrame, SGM.inkIndex(hero));
    }

    /* bullets are small bright bars over everything else */
    for (var b = 0; b < this.bullets.length; b++) {
      var shot = this.bullets[b];
      var sx = Math.round(shot.x - camera);
      var sy = Math.round(shot.y);
      for (var by = 0; by < shot.h; by++) {
        for (var bx = 0; bx < shot.w; bx++) s.plot(sx + bx, sy + by, 14);
      }
    }

    /* a bad guy's bullets are the same bar in bright red */
    for (var r = 0; r < this.enemyShots.length; r++) {
      var eshot = this.enemyShots[r];
      var exs = Math.round(eshot.x - camera);
      var eys = Math.round(eshot.y);
      for (var ey = 0; ey < eshot.h; ey++) {
        for (var exx = 0; exx < eshot.w; exx++) s.plot(exs + exx, eys + ey, 10);
      }
    }

    s.present();
  };

  /* Fold the joypad into the keys this frame: a button the pad holds is down
     alongside whatever the keyboard or the on-screen pad is holding. */
  Game.prototype.pollPad = function () {
    var pad = SGM.gamepadInput();
    var b = this.baseKeys;
    this.keys.left = b.left || pad.left;
    this.keys.right = b.right || pad.right;
    this.keys.up = b.up || pad.up;
    this.keys.down = b.down || pad.down;
    this.keys.jump = b.jump || pad.jump;
    this.keys.fire = b.fire || pad.fire;
  };

  Game.prototype.loop = function (ts) {
    if (!this.running) return;
    if (!this.last) this.last = ts;
    this.pollPad();
    var dt = (ts - this.last) / 1000;
    this.last = ts;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this._loop);
  };

  Game.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    window.addEventListener('keydown', this._keyDown);
    window.addEventListener('keyup', this._keyUp);
    this.raf = requestAnimationFrame(this._loop);
  };

  Game.prototype.stop = function () {
    this.running = false;
    if (this.raf) {
      cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
  };

  Game.prototype.setKey = function (name, down) {
    if (name in this.baseKeys) this.baseKeys[name] = !!down;
  };

  Game.prototype.handleKey = function (e, down) {
    var k = e.key;
    var used = true;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.baseKeys.left = down;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') this.baseKeys.right = down;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') this.baseKeys.up = down;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') this.baseKeys.down = down;
    else if (k === ' ' || k === 'Spacebar' || k === 'z' || k === 'Z') this.baseKeys.jump = down;
    else if (k === 'x' || k === 'X') this.baseKeys.fire = down;
    else used = false;
    if (used && e.preventDefault) e.preventDefault();
  };

  Game.prototype.restart = function () {
    this.state = 'playing';
    this.prepare();
    this.begin();
  };

  SGM.Game = Game;
})(window.SGM);
