/* Export: assemble a Z80 engine, pack the project into it, and write a .tap
   tape image or a .sna 48K snapshot that an emulator can load and run.

   Native build notes: sprites are drawn on the 8x8 cell grid, enemies patrol
   the row they are placed on, and a room wider than one screen flips to the
   next screen when the hero reaches the edge. */
(function (SGM) {
  'use strict';

  var ORG = 0x8000;
  var STACK_TOP = 0xff00;

  var ENGINE = [
    'org %CODE%',
    'start:',
    '  di',
    '  im 1',
    '  ld sp, 0xff00',
    '  xor a',
    '  ld (proom), a',
    '  ld a, 7',
    '  out (0xfe), a',
    '  call clearScreen',
    '  call enterRoom',
    '  ei',
    'main:',
    '  halt',
    '  call readKeys',
    '  call eraseAll',
    '  call movePlayer',
    '  call moveEnemies',
    '  call drawAll',
    '  jr main',
    '',
    'clearScreen:',
    '  ld hl, 0x4000',
    '  ld de, 0x4001',
    '  ld bc, 0x17ff',
    '  ld (hl), 0',
    '  ldir',
    '  ld hl, 0x5800',
    '  ld de, 0x5801',
    '  ld bc, 0x02ff',
    '  ld (hl), 0',
    '  ldir',
    '  ret',
    '',
    'cellIndex:',
    '  ld a, (tmpr)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  ld a, (tmpc)',
    '  add a, l',
    '  ld l, a',
    '  ret',
    '',
    'cellPtr:',
    '  call cellIndex',
    '  push hl',
    '  ld hl, (curCells)',
    '  pop de',
    '  add hl, de',
    '  ret',
    '',
    'cellKind:',
    '  call cellPtr',
    '  ld a, (hl)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  ld de, BLOCKS',
    '  add hl, de',
    '  ld de, 9',
    '  add hl, de',
    '  ld a, (hl)',
    '  ret',
    '',
    'drawCell:',
    '  call cellPtr',
    '  ld a, (hl)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  ld de, BLOCKS',
    '  add hl, de',
    '  ld (blockPtr), hl',
    '  call cellIndex',
    '  add hl, hl',
    '  ld de, CELLADDR',
    '  add hl, de',
    '  ld a, (hl)',
    '  inc hl',
    '  ld l, (hl)',
    '  ld h, a',
    '  ld d, h',
    '  ld e, l',
    '  ld hl, (blockPtr)',
    '  ld b, 8',
    'dcLoop:',
    '  ld a, (hl)',
    '  ld (de), a',
    '  inc hl',
    '  inc d',
    '  djnz dcLoop',
    '  ld a, (hl)',
    '  call setAttr',
    '  ret',
    '',
    'setAttr:',
    '  push af',
    '  call cellIndex',
    '  ld de, 0x5800',
    '  add hl, de',
    '  pop af',
    '  ld (hl), a',
    '  ret',
    '',
    'drawSprite:',
    '  ld (sprPtr), hl',
    '  call cellIndex',
    '  add hl, hl',
    '  ld de, CELLADDR',
    '  add hl, de',
    '  ld a, (hl)',
    '  inc hl',
    '  ld l, (hl)',
    '  ld h, a',
    '  ld d, h',
    '  ld e, l',
    '  ld hl, (sprPtr)',
    '  ld b, 8',
    'dwLoop:',
    '  ld a, (de)',
    '  or (hl)',
    '  ld (de), a',
    '  inc hl',
    '  inc d',
    '  djnz dwLoop',
    '  ld a, (hl)',
    '  call setAttr',
    '  ret',
    '',
    'drawScreen:',
    '  xor a',
    '  ld (tmpr), a',
    'dsc1:',
    '  xor a',
    '  ld (tmpc), a',
    'dsc2:',
    '  call drawCell',
    '  ld a, (tmpc)',
    '  inc a',
    '  ld (tmpc), a',
    '  cp 32',
    '  jr nz, dsc2',
    '  ld a, (tmpr)',
    '  inc a',
    '  ld (tmpr), a',
    '  cp 24',
    '  jr nz, dsc1',
    '  ret',
    '',
    'setCells:',
    '  ld a, (pscreen)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  ld d, h',
    '  ld e, l',
    '  add hl, hl',
    '  add hl, de',
    '  ex de, hl',
    '  ld hl, (roomPtr)',
    '  ld bc, 5',
    '  add hl, bc',
    '  add hl, de',
    '  ld (curCells), hl',
    '  ret',
    '',
    'enterRoom:',
    '  ld a, (proom)',
    '  cp ROOMCOUNT',
    '  jr c, er1',
    '  xor a',
    '  ld (proom), a',
    'er1:',
    '  ld a, (proom)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  ld de, ROOMPTRS',
    '  add hl, de',
    '  ld e, (hl)',
    '  inc hl',
    '  ld d, (hl)',
    '  ld h, d',
    '  ld l, e',
    '  ld (roomPtr), hl',
    '  ld a, (hl)',
    '  ld (roomScreens), a',
    '  inc hl',
    '  ld a, (hl)',
    '  ld (startX), a',
    '  inc hl',
    '  ld a, (hl)',
    '  ld (startY), a',
    '  inc hl',
    '  ld a, (hl)',
    '  ld (pscreen), a',
    '  inc hl',
    '  ld a, (hl)',
    '  ld (enemyN), a',
    '  inc hl',
    '  ld (enemyPtr), hl',
    '  call setCells',
    '  call drawScreen',
    '  call resetPlayer',
    '  ret',
    '',
    'resetPlayer:',
    '  ld a, (startX)',
    '  ld l, a',
    '  ld h, 0',
    '  ld (px), hl',
    '  ld a, (startY)',
    '  ld l, a',
    '  ld h, 0',
    '  ld (py), hl',
    '  xor a',
    '  ld (vy), a',
    '  ld (onGround), a',
    '  ret',
    '',
    'readKeys:',
    '  xor a',
    '  ld (keys), a',
    '  ld a, 0xdf',
    '  in a, (0xfe)',
    '  bit 1, a',
    '  jr nz, rk1',
    '  ld a, (keys)',
    '  or 1',
    '  ld (keys), a',
    'rk1:',
    '  ld a, 0xdf',
    '  in a, (0xfe)',
    '  bit 0, a',
    '  jr nz, rk2',
    '  ld a, (keys)',
    '  or 2',
    '  ld (keys), a',
    'rk2:',
    '  ld a, 0x7f',
    '  in a, (0xfe)',
    '  bit 0, a',
    '  jr nz, rk3',
    '  ld a, (keys)',
    '  or 4',
    '  ld (keys), a',
    'rk3:',
    '  ret',
    '',
    'probeColumn:',
    '  ld a, (py)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, probeBlocked',
    '  ld a, (py)',
    '  add a, 7',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, probeBlocked',
    '  xor a',
    '  ret',
    'probeBlocked:',
    '  scf',
    '  ret',
    '',
    'tryLeft:',
    '  ld hl, (px)',
    '  ld a, h',
    '  or a',
    '  jr nz, tl1',
    '  ld a, l',
    '  or a',
    '  ret z',
    'tl1:',
    '  ld a, (px)',
    '  dec a',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call probeColumn',
    '  ret c',
    '  ld hl, (px)',
    '  dec hl',
    '  ld (px), hl',
    '  scf',
    '  ret',
    '',
    'tryRight:',
    '  ld hl, (px)',
    '  ld a, h',
    '  or a',
    '  jr nz, tr1',
    '  ld a, l',
    '  cp 249',
    '  jr nc, trEnd',
    'tr1:',
    '  ld a, (px)',
    '  add a, 7',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call probeColumn',
    '  ret c',
    '  ld hl, (px)',
    '  inc hl',
    '  ld (px), hl',
    '  scf',
    '  ret',
    'trEnd:',
    '  xor a',
    '  ret',
    '',
    'tryDown:',
    '  ld a, (py)',
    '  cp 184',
    '  jr c, td0',
    '  xor a',
    '  ret',
    'td0:',
    '  ld a, (py)',
    '  add a, 8',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  ld a, (px)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, tdEnd',
    '  ld a, (px)',
    '  add a, 5',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, tdEnd',
    '  ld hl, (py)',
    '  inc hl',
    '  ld (py), hl',
    '  scf',
    '  ret',
    'tdEnd:',
    '  xor a',
    '  ret',
    '',
    'tryUp:',
    '  ld a, (py)',
    '  or a',
    '  jr z, tuEnd',
    '  dec a',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  ld a, (px)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, tuEnd',
    '  ld a, (px)',
    '  add a, 5',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  call cellKind',
    '  cp 1',
    '  jr z, tuEnd',
    '  ld hl, (py)',
    '  dec hl',
    '  ld (py), hl',
    '  scf',
    '  ret',
    'tuEnd:',
    '  xor a',
    '  ret',
    '',
    'movePlayer:',
    '  call edgeTurn',
    '  ld a, (keys)',
    '  bit 0, a',
    '  jr z, mpR',
    '  call tryLeft',
    'mpR:',
    '  ld a, (keys)',
    '  bit 1, a',
    '  jr z, mpJ',
    '  call tryRight',
    'mpJ:',
    '  ld a, (keys)',
    '  bit 2, a',
    '  jr z, mpG',
    '  ld a, (onGround)',
    '  or a',
    '  jr z, mpG',
    '  ld a, 0xf9',
    '  ld (vy), a',
    '  xor a',
    '  ld (onGround), a',
    'mpG:',
    '  ld a, (vy)',
    '  add a, 1',
    '  ld (vy), a',
    '  cp 0x80',
    '  jr nc, mpY',
    '  cp 9',
    '  jr c, mpY',
    '  ld a, 8',
    '  ld (vy), a',
    'mpY:',
    '  call moveY',
    '  call checkCells',
    '  ret',
    '',
    'moveY:',
    '  ld a, (vy)',
    '  or a',
    '  ret z',
    '  bit 7, a',
    '  jr nz, myUp',
    '  ld b, a',
    '  ld a, 1',
    '  ld (falling), a',
    'myDown:',
    '  push bc',
    '  call tryDown',
    '  pop bc',
    '  jr nc, myLand',
    '  dec b',
    '  jr nz, myDown',
    '  ret',
    'myLand:',
    '  xor a',
    '  ld (vy), a',
    '  ld (onGround), a',
    '  ld a, 1',
    '  ld (onGround), a',
    '  ret',
    'myUp:',
    '  neg',
    '  ld b, a',
    'myUpLoop:',
    '  push bc',
    '  call tryUp',
    '  pop bc',
    '  jr nc, myCeil',
    '  dec b',
    '  jr nz, myUpLoop',
    '  ret',
    'myCeil:',
    '  xor a',
    '  ld (vy), a',
    '  ret',
    '',
    '; pickups and exits under the hero',
    'checkCells:',
    '  ld a, (px)',
    '  add a, 3',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  ld a, (py)',
    '  add a, 4',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  call cellKind',
    '  cp 3',
    '  jr z, ckPickup',
    '  cp 4',
    '  jr z, ckExit',
    '  ret',
    'ckPickup:',
    '  call cellPtr',
    '  ld (hl), 0',
    '  call drawCell',
    '  ret',
    'ckExit:',
    '  ld a, (proom)',
    '  inc a',
    '  ld (proom), a',
    '  call enterRoom',
    '  ret',
    '',
    'edgeTurn:',
    '  ld a, (keys)',
    '  bit 1, a',
    '  ret z',
    '  ld hl, (px)',
    '  ld a, h',
    '  or a',
    '  ret nz',
    '  ld a, l',
    '  cp 248',
    '  ret c',
    '  ld a, (roomScreens)',
    '  cp 2',
    '  ret c',
    '  ld a, (pscreen)',
    '  ld b, a',
    '  inc a',
    '  ld (pscreen), a',
    '  ld a, (roomScreens)',
    '  cp b',
    '  jr nz, et1',
    '  ; back to the first screen',
    '  xor a',
    '  ld (pscreen), a',
    'et1:',
    '  ld a, (pscreen)',
    '  ld hl, roomScreens',
    '  cp (hl)',
    '  jr c, et2',
    '  xor a',
    '  ld (pscreen), a',
    'et2:',
    '  xor a',
    '  ld (px), a',
    '  ld (px+1), a',
    '  call setCells',
    '  call drawScreen',
    '  ret',
    '',
    'moveEnemies:',
    '  ld a, (enemyN)',
    '  or a',
    '  ret z',
    '  ld hl, (enemyPtr)',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyN)',
    '  ld (enemyCount), a',
    'meLoop:',
    '  ld hl, (enemyCursor)',
    '  ld de, 4',
    '  add hl, de',
    '  ld a, (pscreen)',
    '  cp (hl)',
    '  jr nz, meNext',
    '  ld hl, (enemyCursor)',
    '  ld a, (hl)',
    '  cp 2',
    '  jr nc, meA',
    '  ld a, 1',
    '  ld (hl), a',
    'meA:',
    '  ld a, (hl)',
    '  cp 247',
    '  jr c, meC',
    '  ld a, 246',
    '  ld (hl), a',
    'meC:',
    '  ld hl, (enemyCursor)',
    '  ld de, 3',
    '  add hl, de',
    '  ld a, (hl)',
    '  or a',
    '  jr nz, meD',
    '  ld a, 1',
    '  ld (hl), a',
    'meD:',
    '  ld b, a',
    '  ld hl, (enemyCursor)',
    '  ld a, (hl)',
    '  add a, b',
    '  ld (hl), a',
    'meNext:',
    '  ld hl, (enemyCursor)',
    '  ld de, 5',
    '  add hl, de',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyCount)',
    '  dec a',
    '  ld (enemyCount), a',
    '  jr nz, meLoop',
    '  ret',
    '',
    'eraseAll:',
    '  ld a, (px)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  ld a, (py)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  call drawCell',
    '  ld a, (enemyN)',
    '  or a',
    '  ret z',
    '  ld hl, (enemyPtr)',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyN)',
    '  ld (enemyCount), a',
    'eaLoop:',
    '  ld hl, (enemyCursor)',
    '  ld de, 4',
    '  add hl, de',
    '  ld a, (pscreen)',
    '  cp (hl)',
    '  jr nz, eaNext',
    '  ld hl, (enemyCursor)',
    '  ld a, (hl)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  inc hl',
    '  ld a, (hl)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  call drawCell',
    'eaNext:',
    '  ld hl, (enemyCursor)',
    '  ld de, 5',
    '  add hl, de',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyCount)',
    '  dec a',
    '  ld (enemyCount), a',
    '  jr nz, eaLoop',
    '  ret',
    '',
    'drawAll:',
    '  call drawEnemies',
    '  call drawPlayer',
    '  ret',
    '',
    'drawPlayer:',
    '  ld a, (px)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  ld a, (py)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  ld hl, SPRITES',
    '  call drawSprite',
    '  ret',
    '',
    'drawEnemies:',
    '  ld a, (enemyN)',
    '  or a',
    '  ret z',
    '  ld hl, (enemyPtr)',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyN)',
    '  ld (enemyCount), a',
    'deLoop:',
    '  ld hl, (enemyCursor)',
    '  ld de, 4',
    '  add hl, de',
    '  ld a, (pscreen)',
    '  cp (hl)',
    '  jr nz, deNext',
    '  ld hl, (enemyCursor)',
    '  ld a, (hl)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpc), a',
    '  ld hl, (enemyCursor)',
    '  inc hl',
    '  ld a, (hl)',
    '  srl a',
    '  srl a',
    '  srl a',
    '  ld (tmpr), a',
    '  ld hl, (enemyCursor)',
    '  inc hl',
    '  inc hl',
    '  ld a, (hl)',
    '  ld l, a',
    '  ld h, 0',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  add hl, hl',
    '  ld de, SPRITES',
    '  add hl, de',
    '  call drawSprite',
    'deNext:',
    '  ld hl, (enemyCursor)',
    '  ld de, 5',
    '  add hl, de',
    '  ld (enemyCursor), hl',
    '  ld a, (enemyCount)',
    '  dec a',
    '  ld (enemyCount), a',
    '  jr nz, deLoop',
    '  ret',
    '',
    'px: defw 0',
    'py: defw 0',
    'vy: defb 0',
    'onGround: defb 0',
    'falling: defb 0',
    'pscreen: defb 0',
    'proom: defb 0',
    'keys: defb 0',
    'tmpc: defb 0',
    'tmpr: defb 0',
    'roomScreens: defb 1',
    'enemyN: defb 0',
    'enemyCount: defb 0',
    'enemyDir: defb 1',
    'startX: defb 0',
    'startY: defb 0',
    'curCells: defw 0',
    'roomPtr: defw 0',
    'blockPtr: defw 0',
    'sprPtr: defw 0',
    'enemyPtr: defw 0',
    'enemyCursor: defw 0'
  ].join('\n');

  var HEX = function (value) {
    return '0x' + (value & 0xffff).toString(16);
  };

  function assembleEngine(addresses, roomCount) {
    var source = ENGINE
      .replace(/ROOMPTRS/g, HEX(addresses.roomPtrs))
      .replace(/CELLADDR/g, HEX(addresses.cellAddr))
      .replace(/BLOCKS/g, HEX(addresses.blocks))
      .replace(/SPRITES/g, HEX(addresses.sprites))
      .replace(/ROOMCOUNT/g, String(roomCount & 0xff));
    return SGM.assemble(source, ORG);
  }

  function cellScreenAddress(index) {
    var row = Math.floor(index / 32);
    var col = index % 32;
    return 0x4000 + (row >> 3) * 2048 + (row & 7) * 32 + col;
  }

  function packGraphics(project) {
    var cellAddr = [];
    for (var i = 0; i < 768; i++) {
      var address = cellScreenAddress(i);
      cellAddr.push(address & 0xff, (address >> 8) & 0xff);
    }

    var kinds = { empty: 0, solid: 1, hazard: 2, pickup: 3, exit: 4 };
    var blocks = [];
    project.blocks.forEach(function (block) {
      var bits = SGM.rowsToBits(block.rows);
      for (var y = 0; y < 8; y++) {
        var value = 0;
        for (var x = 0; x < 8; x++) value = (value << 1) | bits[y][x];
        blocks.push(value & 0xff);
      }
      blocks.push(SGM.attributeByte(block));
      blocks.push(kinds[block.kind] || 0);
      while (blocks.length % 16) blocks.push(0);
    });

    var player = 0;
    project.sprites.forEach(function (sprite, index) {
      if (sprite.kind === 'player') player = index;
    });
    var order = [player];
    project.sprites.forEach(function (sprite, index) {
      if (index !== player) order.push(index);
    });

    var sprites = [];
    var indexOf = {};
    order.forEach(function (index) {
      indexOf[index] = sprites.length / 16;
      var sprite = project.sprites[index];
      var bits = SGM.rowsToBits(sprite.frames[0]);
      for (var y = 0; y < 8; y++) {
        var value = 0;
        for (var x = 0; x < 8; x++) value = (value << 1) | bits[y][x];
        sprites.push(value & 0xff);
      }
      sprites.push(SGM.attributeByte(sprite));
      while (sprites.length % 16) sprites.push(0);
    });

    return { cellAddr: cellAddr, blocks: blocks, sprites: sprites, indexOf: indexOf };
  }

  function packRooms(project, graphics, roomBase) {
    var rooms = [];
    var pointers = [];
    var offset = roomBase;

    project.levels.forEach(function (level) {
      var screens = level.width || 1;
      var cols = 32 * screens;
      var start = level.start || { x: 2, y: 20 };
      var enemies = [];

      level.enemies.forEach(function (enemy) {
        if (enemy.x >= cols || enemy.y >= 24) return;
        if (enemies.length >= 8) return;
        enemies.push([
          Math.floor(enemy.x % 32) * 8,
          Math.floor(enemy.y) * 8,
          graphics.indexOf[enemy.sprite] || 0,
          enemy.dir > 0 ? 1 : 0xff,
          Math.floor(enemy.x / 32)
        ]);
      });

      pointers.push(offset);
      var body = [
        screens,
        Math.floor(start.x % 32) * 8,
        Math.floor(start.y) * 8,
        Math.floor(start.x / 32),
        enemies.length
      ];

      var screensData = [];
      for (var s = 0; s < screens; s++) screensData.push(new Array(768));

      for (var row = 0; row < 24; row++) {
        for (var col = 0; col < cols; col++) {
          var block = level.cells[row * cols + col] | 0;
          screensData[Math.floor(col / 32)][row * 32 + (col % 32)] = block;
        }
      }

      screensData.forEach(function (screenCells) {
        for (var c = 0; c < 768; c++) body.push(screenCells[c] & 0xff);
      });

      enemies.forEach(function (enemy) {
        for (var e = 0; e < 5; e++) body.push(enemy[e] & 0xff);
      });

      rooms.push(body);
      offset += body.length;
    });

    return { rooms: rooms, pointers: pointers };
  }

  function build(project) {
    var rooms = project.levels.length || 1;
    var guess = { blocks: 0x9000, sprites: 0x9100, cellAddr: 0x9200, roomPtrs: 0x9800 };
    var first = assembleEngine(guess, rooms);

    var codeEnd = ORG + first.bytes.length;
    var cellAddr = codeEnd;
    var graphics = packGraphics(project);
    var blocks = cellAddr + 768 * 2;
    var sprites = blocks + graphics.blocks.length;
    var roomPtrs = sprites + graphics.sprites.length;
    var roomBase = roomPtrs + rooms * 2;

    var packed = packRooms(project, graphics, roomBase);
    var pointerBytes = [];
    packed.pointers.forEach(function (pointer) {
      pointerBytes.push(pointer & 0xff, (pointer >> 8) & 0xff);
    });

    var code = assembleEngine({
      cellAddr: cellAddr, blocks: blocks, sprites: sprites, roomPtrs: roomPtrs
    }, rooms);

    var binary = code.bytes.slice();
    Array.prototype.push.apply(binary, graphics.cellAddr);
    Array.prototype.push.apply(binary, graphics.blocks);
    Array.prototype.push.apply(binary, graphics.sprites);
    Array.prototype.push.apply(binary, pointerBytes);
    packed.rooms.forEach(function (room) {
      Array.prototype.push.apply(binary, room);
    });

    if (binary.length > 0x10000 - ORG) throw new Error('the game does not fit in 48K');

    return {
      binary: binary,
      start: ORG,
      labels: code.labels,
      layout: {
        code: ORG,
        codeBytes: first.bytes.length,
        cellTable: cellAddr,
        cellTableBytes: 768 * 2,
        blocks: blocks,
        blockBytes: graphics.blocks.length,
        sprites: sprites,
        spriteBytes: graphics.sprites.length,
        roomPointers: roomPtrs,
        roomPointerBytes: rooms * 2,
        rooms: roomBase,
        roomBytes: packed.rooms.reduce(function (total, room) { return total + room.length; }, 0),
        end: ORG + binary.length,
        screen: 0x4000,
        attributes: 0x5800
      }
    };
  }

  SGM.tapMemoryMap = function (project) {
    return build(project).layout;
  };

  SGM.tapBinary = function (project) {
    return build(project).binary;
  };

  /* The assembled program with its entry point and label addresses, for the
     tape test screen that runs it in the app's own emulator. */
  SGM.tapProgram = function (project) {
    var built = build(project);
    return { binary: built.binary, start: built.start, labels: built.labels };
  };

  function tapBlock(flag, payload) {
    var bytes = [flag].concat(payload);
    var checksum = 0;
    for (var i = 0; i < bytes.length; i++) checksum ^= bytes[i];
    bytes.push(checksum & 0xff);
    return [bytes.length & 0xff, (bytes.length >> 8) & 0xff].concat(bytes);
  }

  function tapHeader(type, name, length, param1, param2) {
    var body = [];
    var padded = (name || '').slice(0, 10);
    while (padded.length < 10) padded += ' ';
    for (var i = 0; i < 10; i++) body.push(padded.charCodeAt(i) & 0xff);
    body.push(length & 0xff, (length >> 8) & 0xff);
    body.push(param1 & 0xff, (param1 >> 8) & 0xff);
    body.push(param2 & 0xff, (param2 >> 8) & 0xff);
    return tapBlock(type, body);
  }

  function basicLoader(loadAddress) {
    var out = [];

    var line10 = [0xef, 0x20, 0x22, 0x22, 0x20, 0xaf];
    out.push(0x00, 0x0a, line10.length & 0xff, (line10.length >> 8) & 0xff);
    Array.prototype.push.apply(out, line10);
    out.push(0x0d);

    var digits = String(loadAddress);
    var line20 = [0xf9, 0x20, 0xc0, 0x20];
    for (var i = 0; i < digits.length; i++) line20.push(digits.charCodeAt(i));
    out.push(0x00, 0x14, line20.length & 0xff, (line20.length >> 8) & 0xff);
    Array.prototype.push.apply(out, line20);
    out.push(0x0d);

    return out;
  }

  SGM.buildTap = function (project) {
    var built = build(project);
    var loader = basicLoader(built.start);
    var name = (project.name || 'GAME').toUpperCase().slice(0, 10);

    var out = [];
    Array.prototype.push.apply(out, tapHeader(0x00, 'loader', loader.length, 10, loader.length));
    Array.prototype.push.apply(out, tapBlock(0xff, loader));
    Array.prototype.push.apply(out, tapHeader(0x03, name, built.binary.length, built.start, 0x8000));
    Array.prototype.push.apply(out, tapBlock(0xff, built.binary));
    return new Uint8Array(out);
  };

  SGM.buildSna = function (project) {
    var built = build(project);
    var memory = new Uint8Array(49152);

    for (var i = 0; i < built.binary.length; i++) {
      memory[built.start + i - 0x4000] = built.binary[i];
    }

    var sp = STACK_TOP;
    memory[sp - 0x4000] = built.start & 0xff;
    memory[sp - 0x4000 + 1] = (built.start >> 8) & 0xff;
    sp -= 2;

    /* 27-byte register file, then the 48K of RAM */
    var header = [
      0x3f,             /* I */
      0x00, 0x00,       /* HL' */
      0x00, 0x00,       /* DE' */
      0x00, 0x00,       /* BC' */
      0x00, 0x00,       /* AF' */
      0x00, 0x00,       /* HL */
      0x00, 0x00,       /* DE */
      0x00, 0x00,       /* BC */
      0x00, 0x00,       /* IY */
      0x00, 0x00,       /* IX */
      0x00,             /* IFF2 */
      0x00,             /* R */
      0x00, 0x00,       /* AF */
      sp & 0xff, (sp >> 8) & 0xff,
      0x01,             /* IM 1 */
      0x07              /* border white */
    ];

    var out = new Uint8Array(27 + 49152);
    out.set(header.slice(0, 27), 0);
    out.set(memory, 27);
    return out;
  };
})(window.SGM);
