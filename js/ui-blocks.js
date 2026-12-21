/* Blocks panel: design the 8x8 tiles the levels are built from. */
(function (SGM) {
  'use strict';

  SGM.createBlocksPanel = function (root, app) {
    var selected = 0;
    var paintValue = null;

    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head full-hide');
    head.appendChild(SGM.el('h2', null, 'BLOCKS'));
    head.appendChild(SGM.el('p', null,
      'Every block is an 8x8 cell with one ink and one paper colour, exactly one attribute per cell like the real ULA. ' +
      'Solid blocks stop the hero, spikes kill, coins are collected, conveyors carry him sideways and the exit opens the next room.'));
    root.appendChild(head);

    var split = SGM.el('div', 'editor-split');
    var listCol = SGM.el('div', 'list-col full-hide');
    var editCol = SGM.el('div', 'edit-col');
    split.appendChild(listCol);
    split.appendChild(editCol);
    root.appendChild(split);

    var grid = SGM.el('div', 'swatch-grid');
    listCol.appendChild(grid);

    var listButtons = SGM.el('div', 'btn-row');
    var addButton = SGM.el('button', 'btn cyan', '+ New block');
    var delButton = SGM.el('button', 'btn danger', 'Delete block');
    listButtons.appendChild(addButton);
    listButtons.appendChild(delButton);
    listCol.appendChild(listButtons);

    listCol.appendChild(SGM.el('p', 'hint',
      'Block 0 is the empty cell: everything you do not paint stays walkable.'));

    var canvas = document.createElement('canvas');
    canvas.width = 8;
    canvas.height = 8;
    canvas.className = 'pixel-canvas';
    var canvasFrame = SGM.el('div', 'pixel-frame');
    canvasFrame.appendChild(canvas);
    canvasFrame.appendChild(SGM.el('div', 'pixel-grid'));
    var pan = SGM.createPanBox();
    pan.view.appendChild(canvasFrame);
    editCol.appendChild(pan.box);

    /* Zoom and the viewing box: the grid grows in steps, and the scroll bars
       move a grid too big for its frame. */
    var zoom = 1;
    var MIN_ZOOM = 1;
    var MAX_ZOOM = 3;

    function layoutPan() {
      var full = root.classList.contains('full');
      var size = full
        ? Math.round(Math.min(window.innerWidth * 0.84, window.innerHeight * 0.76))
        : 168 * zoom;
      canvasFrame.style.width = size + 'px';
      canvasFrame.style.height = size + 'px';
      canvasFrame.style.maxWidth = 'none';

      var panelW = root.clientWidth || (window.innerWidth - 24);
      var maxW = full ? size : Math.max(120, panelW - 34);
      var maxH = full ? size : Math.min(480, Math.max(180, window.innerHeight - 240));
      var viewW = Math.min(size, maxW);
      var viewH = Math.min(size, maxH);

      pan.view.style.width = viewW + 'px';
      pan.view.style.height = viewH + 'px';
      pan.box.style.width = (viewW + 26) + 'px';
      pan.box.style.height = (viewH + 26) + 'px';
      pan.update();
    }

    window.addEventListener('resize', layoutPan);

    var fields = SGM.el('div', 'field-grid full-hide');

    function addField(labelText, control) {
      fields.appendChild(SGM.el('label', null, labelText));
      fields.appendChild(control);
    }

    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 16;
    addField('Name', nameInput);

    function colourSelect() {
      var select = document.createElement('select');
      for (var i = 0; i < 8; i++) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = SGM.COLOUR_NAMES[i];
        select.appendChild(opt);
      }
      return select;
    }

    var inkSelect = colourSelect();
    var paperSelect = colourSelect();
    addField('Ink', inkSelect);
    addField('Paper', paperSelect);

    var brightInput = document.createElement('input');
    brightInput.type = 'checkbox';
    addField('Bright', brightInput);

    var kindSelect = document.createElement('select');
    SGM.BLOCK_KINDS.forEach(function (k) {
      var opt = document.createElement('option');
      opt.value = k.value;
      opt.textContent = k.label;
      kindSelect.appendChild(opt);
    });
    addField('Type', kindSelect);

    var targetInput = document.createElement('input');
    targetInput.type = 'number';
    targetInput.min = '1';
    targetInput.max = '99';
    targetInput.step = '1';
    addField('Door to room', targetInput);

    var directionSelect = document.createElement('select');
    [['right', 'Right'], ['left', 'Left']].forEach(function (pair) {
      var opt = document.createElement('option');
      opt.value = pair[0];
      opt.textContent = pair[1];
      directionSelect.appendChild(opt);
    });
    addField('Conveyor direction', directionSelect);

    var travelSelect = document.createElement('select');
    for (var t = 1; t <= 8; t++) {
      var travelOpt = document.createElement('option');
      travelOpt.value = String(t);
      travelOpt.textContent = t + (t === 1 ? ' cell' : ' cells');
      travelSelect.appendChild(travelOpt);
    }
    addField('Travel', travelSelect);

    var periodSelect = document.createElement('select');
    for (var per = 1; per <= 8; per++) {
      var periodOpt = document.createElement('option');
      periodOpt.value = String(per);
      periodOpt.textContent = per + (per === 1 ? ' second' : ' seconds');
      periodSelect.appendChild(periodOpt);
    }
    addField('Period', periodSelect);

    editCol.appendChild(fields);

    var tools = SGM.el('div', 'btn-row full-hide');
    var clearButton = SGM.el('button', 'btn', 'Clear pixels');
    var fillButton = SGM.el('button', 'btn', 'Fill pixels');
    var flipButton = SGM.el('button', 'btn', 'Flip \u2194');
    var mirrorButton = SGM.el('button', 'btn', 'Mirror \u2195');
    var zoomOutButton = SGM.el('button', 'btn', 'Zoom \u2212');
    var zoomInButton = SGM.el('button', 'btn', 'Zoom +');
    var fullButton = SGM.el('button', 'btn cyan', 'Full screen');
    tools.appendChild(clearButton);
    tools.appendChild(fillButton);
    tools.appendChild(flipButton);
    tools.appendChild(mirrorButton);
    tools.appendChild(zoomOutButton);
    tools.appendChild(zoomInButton);
    tools.appendChild(fullButton);
    editCol.appendChild(tools);

    editCol.appendChild(SGM.el('p', 'hint full-hide', 'Tap or drag on the grid to toggle pixels.'));

    var exitFull = SGM.el('button', 'btn accent full-exit', 'Exit full screen');
    root.appendChild(exitFull);

    fullButton.addEventListener('click', function () {
      root.classList.add('full');
      layoutPan();
    });

    exitFull.addEventListener('click', function () {
      root.classList.remove('full');
      layoutPan();
    });

    function setZoom(next) {
      zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next));
      zoomOutButton.disabled = zoom <= MIN_ZOOM;
      zoomInButton.disabled = zoom >= MAX_ZOOM;
      layoutPan();
    }

    zoomOutButton.addEventListener('click', function () { setZoom(zoom - 1); });
    zoomInButton.addEventListener('click', function () { setZoom(zoom + 1); });
    zoomOutButton.disabled = true;

    function project() { return app.project; }
    function current() { return project().blocks[selected]; }

    function drawSwatches() {
      grid.innerHTML = '';
      project().blocks.forEach(function (b, i) {
        var button = SGM.el('button', 'swatch' + (i === selected ? ' selected' : ''));
        button.type = 'button';
        var thumb = document.createElement('canvas');
        thumb.width = 8;
        thumb.height = 8;
        SGM.drawRowsToCanvas(thumb, b.rows, SGM.cssColour(b.ink, b.bright), SGM.cssColour(b.paper, b.bright));
        button.appendChild(thumb);
        button.appendChild(SGM.el('span', null, b.name || ('Block ' + i)));
        button.addEventListener('click', function () {
          selected = i;
          drawSwatches();
          syncForm();
        });
        grid.appendChild(button);
      });
    }

    function paintCanvas() {
      var b = current();
      if (!b) return;
      SGM.drawRowsToCanvas(canvas, b.rows, SGM.cssColour(b.ink, b.bright), SGM.cssColour(b.paper, b.bright));
    }

    function syncForm() {
      var b = current();
      if (!b) return;
      nameInput.value = b.name;
      inkSelect.value = String(b.ink);
      paperSelect.value = String(b.paper);
      brightInput.checked = !!b.bright;
      kindSelect.value = b.kind;
      targetInput.value = String(b.target || 1);
      targetInput.disabled = b.kind !== 'door';
      directionSelect.value = b.direction === 'left' ? 'left' : 'right';
      directionSelect.disabled = b.kind !== 'conveyor';
      travelSelect.value = String(SGM.clampTravel(b.travel));
      travelSelect.disabled = b.kind !== 'moving';
      periodSelect.value = String(SGM.clampPeriod(b.period));
      periodSelect.disabled = b.kind !== 'appearing';
      delButton.disabled = selected === 0 || project().blocks.length <= 2;
      paintCanvas();
    }

    function commit() {
      drawSwatches();
      app.save();
      app.levelChanged();
    }

    nameInput.addEventListener('input', function () {
      var b = current();
      if (!b) return;
      b.name = nameInput.value;
      drawSwatches();
      app.save();
    });

    [inkSelect, paperSelect, kindSelect].forEach(function (select) {
      select.addEventListener('change', function () {
        var b = current();
        if (!b) return;
        b.ink = parseInt(inkSelect.value, 10);
        b.paper = parseInt(paperSelect.value, 10);
        b.kind = kindSelect.value;
        if (b.kind === 'door') b.target = SGM.clampRoomTarget(b.target);
        if (b.kind === 'conveyor' && b.direction !== 'left' && b.direction !== 'right') {
          b.direction = 'right';
        }
        if (b.kind === 'moving') b.travel = SGM.clampTravel(b.travel);
        if (b.kind === 'appearing') b.period = SGM.clampPeriod(b.period);
        commit();
        syncForm();
      });
    });

    targetInput.addEventListener('change', function () {
      var b = current();
      if (!b || b.kind !== 'door') return;
      b.target = SGM.clampRoomTarget(targetInput.value);
      targetInput.value = String(b.target);
      commit();
    });

    directionSelect.addEventListener('change', function () {
      var b = current();
      if (!b || b.kind !== 'conveyor') return;
      b.direction = directionSelect.value === 'left' ? 'left' : 'right';
      directionSelect.value = b.direction;
      commit();
    });

    travelSelect.addEventListener('change', function () {
      var b = current();
      if (!b || b.kind !== 'moving') return;
      b.travel = SGM.clampTravel(travelSelect.value);
      travelSelect.value = String(b.travel);
      commit();
    });

    periodSelect.addEventListener('change', function () {
      var b = current();
      if (!b || b.kind !== 'appearing') return;
      b.period = SGM.clampPeriod(periodSelect.value);
      periodSelect.value = String(b.period);
      commit();
    });

    brightInput.addEventListener('change', function () {
      var b = current();
      if (!b) return;
      b.bright = brightInput.checked;
      commit();
    });

    clearButton.addEventListener('click', function () {
      var b = current();
      if (!b) return;
      b.rows = SGM.blankRows();
      commit();
      paintCanvas();
    });

    fillButton.addEventListener('click', function () {
      var b = current();
      if (!b) return;
      b.rows = [];
      for (var y = 0; y < 8; y++) b.rows.push('########');
      commit();
      paintCanvas();
    });

    /* turn the tile over left to right, and top to bottom */
    flipButton.addEventListener('click', function () {
      var b = current();
      if (!b) return;
      b.rows = b.rows.map(function (row) {
        return String(row).split('').reverse().join('');
      });
      commit();
      paintCanvas();
    });

    mirrorButton.addEventListener('click', function () {
      var b = current();
      if (!b) return;
      b.rows = b.rows.slice().reverse();
      commit();
      paintCanvas();
    });

    function cellFromEvent(event) {
      var rect = canvas.getBoundingClientRect();
      var x = Math.floor((event.clientX - rect.left) / rect.width * 8);
      var y = Math.floor((event.clientY - rect.top) / rect.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return null;
      return { x: x, y: y };
    }

    function applyPixel(cell) {
      var b = current();
      if (!b || !cell) return;
      var bits = SGM.rowsToBits(b.rows);
      if (paintValue === null) {
        paintValue = bits[cell.y][cell.x] ? 0 : 1;
      }
      if (bits[cell.y][cell.x] === paintValue) return;
      bits[cell.y][cell.x] = paintValue;
      b.rows = SGM.bitsToRows(bits);
      paintCanvas();
      drawSwatches();
      app.save();
      app.levelChanged();
    }

    canvas.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      paintValue = null;
      canvas.setPointerCapture(event.pointerId);
      applyPixel(cellFromEvent(event));
    });

    canvas.addEventListener('pointermove', function (event) {
      if (paintValue === null) return;
      event.preventDefault();
      applyPixel(cellFromEvent(event));
    });

    function endPaint() { paintValue = null; }
    canvas.addEventListener('pointerup', endPaint);
    canvas.addEventListener('pointercancel', endPaint);
    canvas.addEventListener('pointerleave', function () { if (paintValue !== null) paintValue = null; });

    addButton.addEventListener('click', function () {
      var copy = project().blocks[selected];
      var fresh = SGM.mkBlock('Block ' + project().blocks.length, 'solid',
        copy ? copy.ink : 7, 0, false, copy ? copy.rows : SGM.blankRows());
      project().blocks.push(fresh);
      selected = project().blocks.length - 1;
      drawSwatches();
      syncForm();
      app.save();
    });

    delButton.addEventListener('click', function () {
      if (selected === 0) return;
      var blocks = project().blocks;
      var dead = selected;
      blocks.splice(dead, 1);
      project().levels.forEach(function (level) {
        for (var i = 0; i < level.cells.length; i++) {
          var v = level.cells[i];
          if (v === dead) level.cells[i] = 0;
          else if (v > dead) level.cells[i] = v - 1;
        }
      });
      selected = 0;
      drawSwatches();
      syncForm();
      app.save();
      app.levelChanged();
    });

    drawSwatches();
    syncForm();
    layoutPan();

    return {
      render: function () {
        if (selected >= project().blocks.length) selected = 0;
        drawSwatches();
        syncForm();
        layoutPan();
      }
    };
  };
})(window.SGM);
