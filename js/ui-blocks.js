/* Blocks panel: design the 8x8 tiles the levels are built from. */
(function (SGM) {
  'use strict';

  SGM.createBlocksPanel = function (root, app) {
    var selected = 0;
    var paintValue = null;

    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'BLOCKS'));
    head.appendChild(SGM.el('p', null,
      'Every block is an 8x8 cell with one ink and one paper colour, exactly one attribute per cell like the real ULA. ' +
      'Solid blocks stop the hero, spikes kill, coins are collected, the exit opens the next room.'));
    root.appendChild(head);

    var split = SGM.el('div', 'editor-split');
    var listCol = SGM.el('div', 'list-col');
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
    editCol.appendChild(canvas);

    var fields = SGM.el('div', 'field-grid');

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

    editCol.appendChild(fields);

    var tools = SGM.el('div', 'btn-row');
    var clearButton = SGM.el('button', 'btn', 'Clear pixels');
    var fillButton = SGM.el('button', 'btn', 'Fill pixels');
    tools.appendChild(clearButton);
    tools.appendChild(fillButton);
    editCol.appendChild(tools);

    editCol.appendChild(SGM.el('p', 'hint', 'Tap or drag on the grid to toggle pixels.'));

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

    return { render: function () { drawSwatches(); syncForm(); } };
  };
})(window.SGM);
