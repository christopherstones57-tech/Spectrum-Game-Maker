/* Level panel: paint rooms out of blocks and drop bad guys in. */
(function (SGM) {
  'use strict';

  SGM.createLevelPanel = function (root, app) {
    var tool = 'paint';
    var selectedBlock = 1;
    var selectedSprite = 1;
    var painting = false;
    var full = false;

    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head full-hide');
    head.appendChild(SGM.el('h2', null, 'LEVEL'));
    head.appendChild(SGM.el('p', null,
      'A room is 32 x 24 cells, one Spectrum screen. Paint blocks, place the bad guys, ' +
      'drop the start marker somewhere the hero can stand. The exit block ends the room, ' +
      'a door leads to the room it names.'));
    root.appendChild(head);

    var subRow = SGM.el('div', 'sub-row full-hide');

    var levelSelect = document.createElement('select');
    subRow.appendChild(levelSelect);

    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 18;
    subRow.appendChild(nameInput);

    var addRoom = SGM.el('button', 'btn cyan', '+ Room');
    var delRoom = SGM.el('button', 'btn danger', '- Room');
    subRow.appendChild(addRoom);
    subRow.appendChild(delRoom);

    var widthSelect = document.createElement('select');
    widthSelect.title = 'Room width in screens';
    for (var w = 1; w <= SGM.MAX_SCREENS; w++) {
      var opt = document.createElement('option');
      opt.value = String(w);
      opt.textContent = w + ' screen' + (w > 1 ? 's' : '');
      widthSelect.appendChild(opt);
    }
    subRow.appendChild(widthSelect);

    root.appendChild(subRow);

    var toolRow = SGM.el('div', 'tool-row');
    var tools = {};

    [['paint', 'Paint blocks'], ['erase', 'Erase'], ['enemy', 'Bad guys'], ['start', 'Start point']].forEach(function (pair) {
      var button = SGM.el('button', 'tool' + (pair[0] === tool ? ' active' : ''), pair[1]);
      button.type = 'button';
      button.addEventListener('click', function () {
        tool = pair[0];
        Object.keys(tools).forEach(function (key) {
          tools[key].classList.toggle('active', key === tool);
        });
        drawPalette();
      });
      tools[pair[0]] = button;
      toolRow.appendChild(button);
    });

    var zoomOutButton = SGM.el('button', 'tool', 'Zoom \u2212');
    var zoomInButton = SGM.el('button', 'tool', 'Zoom +');
    zoomOutButton.type = 'button';
    zoomInButton.type = 'button';
    toolRow.appendChild(zoomOutButton);
    toolRow.appendChild(zoomInButton);

    var fullButton = SGM.el('button', 'tool', 'Full screen');
    fullButton.type = 'button';
    fullButton.addEventListener('click', function () { setFull(true); });
    toolRow.appendChild(fullButton);
    root.appendChild(toolRow);

    var palette = SGM.el('div', 'swatch-grid');
    root.appendChild(palette);

    var pan = SGM.createPanBox();
    pan.box.classList.add('level-pan');
    root.appendChild(pan.box);

    /* Zoom steps for the room: one screen drawn at this percentage of the
       viewing box, so a wide room can be shrunk to see it whole or grown to
       paint single cells. The red bars move a room bigger than its box. */
    var ZOOM_STEPS = [50, 75, 100, 150, 200, 300];
    var zoom = 2;
    var screen = null;

    function makeScreen(screens) {
      var next = new SGM.Screen(SGM.LEVEL_COLS * screens);
      next.canvas.classList.add('level-canvas');
      next.mount(pan.view);
      return next;
    }

    screen = makeScreen(1);

    /* Fit the viewing box to the panel, or to the whole display when full
       screen is on, and size the room from the zoom step: at 100% one screen
       is as wide as the box, and any part out of sight is moved with the
       red bars. */
    function layoutPan() {
      var lv = level();
      var screens = lv.width || 1;
      var zoomScale = ZOOM_STEPS[zoom] / 100;
      var panelW = root.clientWidth || (window.innerWidth - 24);
      var areaW;
      var areaH;
      var scale;

      if (full) {
        areaW = Math.max(120, window.innerWidth - 16 - 30);
        areaH = Math.max(120, window.innerHeight - 16 - 30 - 14 -
          toolRow.offsetHeight - palette.offsetHeight);
        scale = Math.min(areaW / (screens * SGM.SCREEN_W), areaH / SGM.SCREEN_H);
      } else {
        areaW = Math.max(140, Math.min(560, panelW - 26));
        areaH = Math.round(areaW * SGM.SCREEN_H / SGM.SCREEN_W);
        scale = areaW / SGM.SCREEN_W;
      }

      scale *= zoomScale;
      var canvasW = Math.round(screens * SGM.SCREEN_W * scale);
      var canvasH = Math.round(SGM.SCREEN_H * scale);
      var viewW = Math.min(canvasW, areaW);
      var viewH = Math.min(canvasH, areaH);

      screen.canvas.style.width = canvasW + 'px';
      screen.canvas.style.height = canvasH + 'px';
      pan.view.style.width = viewW + 'px';
      pan.view.style.height = viewH + 'px';
      pan.box.style.width = (viewW + 26) + 'px';
      pan.box.style.height = (viewH + 26) + 'px';
      zoomOutButton.disabled = zoom <= 0;
      zoomInButton.disabled = zoom >= ZOOM_STEPS.length - 1;
      pan.update();
    }

    /* Full screen: the panel covers the app and the room fills the display. */
    function setFull(on) {
      full = !!on;
      root.classList.toggle('full', full);
      layoutPan();
    }

    function setZoom(next) {
      zoom = Math.max(0, Math.min(ZOOM_STEPS.length - 1, next));
      layoutPan();
    }

    zoomOutButton.addEventListener('click', function () { setZoom(zoom - 1); });
    zoomInButton.addEventListener('click', function () { setZoom(zoom + 1); });

    window.addEventListener('resize', layoutPan);

    var footer = SGM.el('p', 'hint full-hide',
      'Drag to paint or erase. With the bad guy tool, tap a cell to add or remove one.');
    root.appendChild(footer);

    var doorsBox = SGM.el('div', 'report full-hide');
    root.appendChild(doorsBox);
    root.appendChild(SGM.el('p', 'hint full-hide',
      'Every door painted in a room, and the room it leads to. Set the target room on the Door ' +
      'block in the Blocks tab; the hero arrives at the door in that room, or at its start point ' +
      'when that room has no door.'));

    var exitFull = SGM.el('button', 'btn accent full-exit', 'Exit full screen');
    root.appendChild(exitFull);
    exitFull.addEventListener('click', function () { setFull(false); });

    function project() { return app.project; }

    function level() {
      var p = project();
      if (p.activeLevel >= p.levels.length) p.activeLevel = 0;
      return p.levels[p.activeLevel];
    }

    function drawLevelSelect() {
      levelSelect.innerHTML = '';
      project().levels.forEach(function (level, i) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = String(i + 1) + '. ' + (level.name || 'Room');
        levelSelect.appendChild(opt);
      });
      levelSelect.value = String(project().activeLevel);
      nameInput.value = level().name || '';
      widthSelect.value = String(level().width || 1);
      delRoom.disabled = project().levels.length <= 1;
    }

    function drawPalette() {
      palette.innerHTML = '';
      if (tool === 'erase') {
        palette.appendChild(SGM.el('span', 'hint', 'Drag over cells to clear blocks and bad guys.'));
        return;
      }
      if (tool === 'start') {
        palette.appendChild(SGM.el('span', 'hint', 'Tap where the hero starts.'));
        return;
      }
      if (tool === 'enemy') {
        project().sprites.forEach(function (sprite, i) {
          if (sprite.kind === 'player') return;
          var button = SGM.el('button', 'swatch' + (i === selectedSprite ? ' selected' : ''));
          button.type = 'button';
          var thumb = document.createElement('canvas');
          thumb.width = 8;
          thumb.height = 8;
          SGM.drawRowsToCanvas(thumb, sprite.frames[0], SGM.cssColour(sprite.ink, sprite.bright), '#000');
          button.appendChild(thumb);
          button.appendChild(SGM.el('span', null, sprite.name));
          button.addEventListener('click', function () {
            selectedSprite = i;
            drawPalette();
          });
          palette.appendChild(button);
        });
        return;
      }
      project().blocks.forEach(function (block, i) {
        var button = SGM.el('button', 'swatch' + (i === selectedBlock ? ' selected' : ''));
        button.type = 'button';
        var thumb = document.createElement('canvas');
        thumb.width = 8;
        thumb.height = 8;
        SGM.drawRowsToCanvas(thumb, block.rows, SGM.cssColour(block.ink, block.bright), SGM.cssColour(block.paper, block.bright));
        button.appendChild(thumb);
        button.appendChild(SGM.el('span', null, block.name));
        button.addEventListener('click', function () {
          selectedBlock = i;
          drawPalette();
        });
        palette.appendChild(button);
      });
    }

    function render() {
      var p = project();
      var lv = level();
      var blocks = p.blocks;
      var cols = SGM.levelColumns(lv);
      var screens = lv.width || 1;
      var bits = [];

      if (screen.cols !== cols) {
        if (screen.canvas.parentNode) screen.canvas.parentNode.removeChild(screen.canvas);
        screen = makeScreen(screens);
        layoutPan();
      }

      screen.clear(0);
      for (var b = 0; b < blocks.length; b++) bits.push(SGM.rowsToBits(blocks[b].rows));

      for (var cy = 0; cy < SGM.LEVEL_ROWS; cy++) {
        for (var cx = 0; cx < cols; cx++) {
          var idx = lv.cells[cy * cols + cx];
          if (!idx) continue;
          var block = blocks[idx];
          if (!block) continue;
          screen.drawBits(cx, cy, bits[idx], SGM.inkIndex(block), SGM.paperIndex(block));
        }
      }

      lv.enemies.forEach(function (e) {
        var sprite = p.sprites[e.sprite];
        if (!sprite) return;
        screen.drawSprite(e.x * 8, e.y * 8, SGM.rowsToBits(sprite.frames[0]), SGM.inkIndex(sprite));
      });

      screen.present();

      /* the cell grid, the screen edges and the start marker, drawn over the pixels */
      var ctx = screen.ctx;
      var start = lv.start || { x: 2, y: 20 };
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var gx = 1; gx < cols; gx++) {
        ctx.moveTo(gx * 8 + 0.5, 0);
        ctx.lineTo(gx * 8 + 0.5, SGM.SCREEN_H);
      }
      for (var gy = 1; gy < SGM.LEVEL_ROWS; gy++) {
        ctx.moveTo(0, gy * 8 + 0.5);
        ctx.lineTo(cols * 8, gy * 8 + 0.5);
      }
      ctx.stroke();
      if (screens > 1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1;
        for (var edge = 1; edge < screens; edge++) {
          ctx.beginPath();
          ctx.moveTo(edge * SGM.SCREEN_W + 0.5, 0);
          ctx.lineTo(edge * SGM.SCREEN_W + 0.5, SGM.SCREEN_H);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = '#ffff00';
      ctx.lineWidth = 1;
      ctx.strokeRect(start.x * 8 + 0.5, start.y * 8 + 0.5, 7, 7);
      ctx.fillStyle = 'rgba(0, 255, 255, 0.55)';
      lv.enemies.forEach(function (e) {
        ctx.fillRect(e.x * 8 + 3, e.y * 8 + 3, 2, 2);
      });

      drawDoors();
    }

    /* The door a hero arriving from another room lands on: 'back' for one that
       leads back, 'door' for the room's first door, null when the room has none. */
    function arrivalDoor(roomIndex, fromRoom) {
      var p = project();
      var level = p.levels[roomIndex];
      if (!level) return null;
      var first = null;
      for (var i = 0; i < level.cells.length; i++) {
        var block = p.blocks[level.cells[i]];
        if (!block || block.kind !== 'door') continue;
        if (SGM.clampRoomTarget(block.target) === fromRoom) return 'back';
        if (!first) first = 'door';
      }
      return first;
    }

    /* Every door painted in a room, the room it leads to, and a warning when
       it leads nowhere or there is no door to arrive at. */
    function drawDoors() {
      var p = project();
      var rows = [];

      p.levels.forEach(function (level, roomIndex) {
        var seen = {};
        var order = [];
        for (var i = 0; i < level.cells.length; i++) {
          var blockIndex = level.cells[i];
          if (!blockIndex) continue;
          var block = p.blocks[blockIndex];
          if (!block || block.kind !== 'door') continue;
          if (seen[blockIndex] === undefined) {
            seen[blockIndex] = 0;
            order.push(blockIndex);
          }
          seen[blockIndex] += 1;
        }
        order.forEach(function (blockIndex) {
          rows.push({ room: roomIndex, block: p.blocks[blockIndex], cells: seen[blockIndex] });
        });
      });

      doorsBox.innerHTML = '';

      var top = SGM.el('div', 'report-row total');
      top.appendChild(SGM.el('span', 'label', 'Doors'));
      top.appendChild(SGM.el('span', 'value', rows.length
        ? rows.length + (rows.length === 1 ? ' door' : ' doors')
        : 'none yet'));
      doorsBox.appendChild(top);

      if (!rows.length) {
        var none = SGM.el('div', 'report-row');
        none.appendChild(SGM.el('span', 'label', 'No doors painted in any room'));
        doorsBox.appendChild(none);
        return;
      }

      rows.forEach(function (door) {
        var target = SGM.clampRoomTarget(door.block.target);
        var cells = door.cells + (door.cells === 1 ? ' cell' : ' cells');
        var label;
        var value;
        var warn = false;

        if (target > p.levels.length) {
          warn = true;
          label = 'Room ' + (door.room + 1) + ' \u2192 nowhere';
          value = cells + ', there is no room ' + target;
        } else {
          label = 'Room ' + (door.room + 1) + ' \u2192 Room ' + target;
          if (arrivalDoor(target - 1, door.room + 1)) {
            value = cells + ', arrives at its door';
          } else {
            warn = true;
            value = cells + ', no door there';
          }
        }

        var row = SGM.el('div', 'report-row' + (warn ? ' warn' : ''));
        row.appendChild(SGM.el('span', 'label', label));
        row.appendChild(SGM.el('span', 'value', value));
        doorsBox.appendChild(row);
      });
    }

    function cellFromEvent(event) {
      var rect = screen.canvas.getBoundingClientRect();
      var cols = SGM.levelColumns(level());
      var x = Math.floor((event.clientX - rect.left) / rect.width * cols);
      var y = Math.floor((event.clientY - rect.top) / rect.height * SGM.LEVEL_ROWS);
      if (x < 0 || x >= cols || y < 0 || y >= SGM.LEVEL_ROWS) return null;
      return { x: x, y: y };
    }

    function actAt(cell) {
      if (!cell) return;
      var lv = level();
      var cols = SGM.levelColumns(lv);
      if (tool === 'paint') {
        lv.cells[cell.y * cols + cell.x] = selectedBlock;
      } else if (tool === 'erase') {
        lv.cells[cell.y * cols + cell.x] = 0;
        lv.enemies = lv.enemies.filter(function (e) {
          return !(e.x === cell.x && e.y === cell.y);
        });
      } else if (tool === 'enemy') {
        var found = -1;
        lv.enemies.forEach(function (e, i) {
          if (e.x === cell.x && e.y === cell.y) found = i;
        });
        if (found >= 0) lv.enemies.splice(found, 1);
        else lv.enemies.push({ x: cell.x, y: cell.y, sprite: selectedSprite, dir: 1 });
      } else if (tool === 'start') {
        lv.start = { x: cell.x, y: cell.y };
      }
      render();
      app.save();
    }

    pan.view.addEventListener('pointerdown', function (event) {
      if (!event.target || event.target.tagName !== 'CANVAS') return;
      event.preventDefault();
      painting = true;
      pan.view.setPointerCapture(event.pointerId);
      actAt(cellFromEvent(event));
    });

    pan.view.addEventListener('pointermove', function (event) {
      if (!painting || (tool !== 'paint' && tool !== 'erase')) return;
      event.preventDefault();
      actAt(cellFromEvent(event));
    });

    function stopPainting() { painting = false; }
    pan.view.addEventListener('pointerup', stopPainting);
    pan.view.addEventListener('pointercancel', stopPainting);

    levelSelect.addEventListener('change', function () {
      project().activeLevel = parseInt(levelSelect.value, 10) || 0;
      drawLevelSelect();
      render();
      app.save();
    });

    nameInput.addEventListener('input', function () {
      level().name = nameInput.value;
      drawLevelSelect();
      app.save();
    });

    widthSelect.addEventListener('change', function () {
      SGM.resizeLevel(level(), parseInt(widthSelect.value, 10) || 1);
      drawLevelSelect();
      render();
      app.save();
      app.levelChanged();
    });

    addRoom.addEventListener('click', function () {
      var p = project();
      var source = level();
      var fresh = SGM.blankLevel('Room ' + (p.levels.length + 1), source.width || 1);
      fresh.cells = source.cells.slice();
      fresh.start = { x: source.start.x, y: source.start.y };
      fresh.enemies = source.enemies.map(function (e) {
        return { x: e.x, y: e.y, sprite: e.sprite, dir: e.dir || 1 };
      });
      p.levels.push(fresh);
      p.activeLevel = p.levels.length - 1;
      drawLevelSelect();
      render();
      app.save();
    });

    delRoom.addEventListener('click', function () {
      var p = project();
      if (p.levels.length <= 1) return;
      p.levels.splice(p.activeLevel, 1);
      if (p.activeLevel >= p.levels.length) p.activeLevel = p.levels.length - 1;
      drawLevelSelect();
      render();
      app.save();
    });

    drawLevelSelect();
    drawPalette();
    render();
    layoutPan();

    return {
      render: function () {
        if (selectedBlock >= project().blocks.length) selectedBlock = 0;
        if (selectedSprite >= project().sprites.length) selectedSprite = 0;
        drawLevelSelect();
        drawPalette();
        render();
        layoutPan();
      }
    };
  };
})(window.SGM);
