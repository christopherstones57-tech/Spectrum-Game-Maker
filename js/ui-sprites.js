/* Bad guys panel: draw the hero and the enemies, give them behaviour. */
(function (SGM) {
  'use strict';

  SGM.createSpritesPanel = function (root, app) {
    var selected = 0;
    var frame = 0;
    var paintValue = null;

    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'BAD GUYS'));
    head.appendChild(SGM.el('p', null,
      'Sprites are 8x8 with a transparent background, one ink colour each. ' +
      'Give a bad guy more than one frame and it animates as it moves. ' +
      'The hero is whichever sprite is set to Hero.'));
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
    var addButton = SGM.el('button', 'btn cyan', '+ New bad guy');
    var delButton = SGM.el('button', 'btn danger', 'Delete sprite');
    listButtons.appendChild(addButton);
    listButtons.appendChild(delButton);
    listCol.appendChild(listButtons);

    listCol.appendChild(SGM.el('p', 'hint',
      'Place them in the Level tab. Every extra frame costs 9 bytes of Spectrum memory.'));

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
      var size = 168 * zoom;
      canvasFrame.style.width = size + 'px';
      canvasFrame.style.height = size + 'px';
      canvasFrame.style.maxWidth = 'none';

      var panelW = root.clientWidth || (window.innerWidth - 24);
      var maxW = Math.max(120, panelW - 34);
      var maxH = Math.min(480, Math.max(180, window.innerHeight - 240));
      var viewW = Math.min(size, maxW);
      var viewH = Math.min(size, maxH);

      pan.view.style.width = viewW + 'px';
      pan.view.style.height = viewH + 'px';
      pan.box.style.width = (viewW + 26) + 'px';
      pan.box.style.height = (viewH + 26) + 'px';
      pan.update();
    }

    window.addEventListener('resize', layoutPan);

    var frameRow = SGM.el('div', 'btn-row');
    var frameLabel = SGM.el('span', 'hint', 'Frame 1');
    var framePrev = SGM.el('button', 'btn', '<<');
    var frameNext = SGM.el('button', 'btn', '>>');
    var frameAdd = SGM.el('button', 'btn', '+ Frame');
    var frameDel = SGM.el('button', 'btn danger', '- Frame');
    frameRow.appendChild(framePrev);
    frameRow.appendChild(frameNext);
    frameRow.appendChild(frameAdd);
    frameRow.appendChild(frameDel);
    editCol.appendChild(frameRow);
    editCol.appendChild(frameLabel);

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
    addField('Ink', inkSelect);

    var brightInput = document.createElement('input');
    brightInput.type = 'checkbox';
    addField('Bright', brightInput);

    var kindSelect = document.createElement('select');
    [{ value: 'player', label: 'Hero (the player)' },
     { value: 'enemy', label: 'Bad guy' }].forEach(function (k) {
      var opt = document.createElement('option');
      opt.value = k.value;
      opt.textContent = k.label;
      kindSelect.appendChild(opt);
    });
    addField('Kind', kindSelect);

    var behaviourSelect = document.createElement('select');
    SGM.BEHAVIOURS.forEach(function (b) {
      var opt = document.createElement('option');
      opt.value = b.value;
      opt.textContent = b.label;
      behaviourSelect.appendChild(opt);
    });
    addField('Behaviour', behaviourSelect);

    var speedInput = document.createElement('input');
    speedInput.type = 'number';
    speedInput.min = '4';
    speedInput.max = '64';
    speedInput.step = '2';
    addField('Speed', speedInput);

    editCol.appendChild(fields);

    var tools = SGM.el('div', 'btn-row');
    var clearButton = SGM.el('button', 'btn', 'Clear frame');
    var copyButton = SGM.el('button', 'btn', 'Copy to next frame');
    var flipButton = SGM.el('button', 'btn', 'Flip \u2194');
    var mirrorButton = SGM.el('button', 'btn', 'Mirror \u2195');
    var zoomOutButton = SGM.el('button', 'btn', 'Zoom \u2212');
    var zoomInButton = SGM.el('button', 'btn', 'Zoom +');
    tools.appendChild(clearButton);
    tools.appendChild(copyButton);
    tools.appendChild(flipButton);
    tools.appendChild(mirrorButton);
    tools.appendChild(zoomOutButton);
    tools.appendChild(zoomInButton);
    editCol.appendChild(tools);

    editCol.appendChild(SGM.el('p', 'hint', 'Tap or drag on the grid to toggle pixels.'));

    function project() { return app.project; }
    function current() { return project().sprites[selected]; }

    function drawSwatches() {
      grid.innerHTML = '';
      project().sprites.forEach(function (s, i) {
        var button = SGM.el('button', 'swatch' + (i === selected ? ' selected' : ''));
        button.type = 'button';
        var thumb = document.createElement('canvas');
        thumb.width = 8;
        thumb.height = 8;
        SGM.drawRowsToCanvas(thumb, s.frames[0], SGM.cssColour(s.ink, s.bright), '#000');
        button.appendChild(thumb);
        button.appendChild(SGM.el('span', null, s.name || ('Sprite ' + i)));
        button.addEventListener('click', function () {
          selected = i;
          frame = 0;
          drawSwatches();
          syncForm();
        });
        grid.appendChild(button);
      });
    }

    function paintCanvas() {
      var s = current();
      if (!s) return;
      var rows = s.frames[frame] || s.frames[0];
      SGM.drawRowsToCanvas(canvas, rows, SGM.cssColour(s.ink, s.bright), '#000');
      frameLabel.textContent = 'Frame ' + (frame + 1) + ' of ' + s.frames.length;
    }

    function syncForm() {
      var s = current();
      if (!s) return;
      nameInput.value = s.name;
      inkSelect.value = String(s.ink);
      brightInput.checked = !!s.bright;
      kindSelect.value = s.kind;
      behaviourSelect.value = s.behaviour;
      speedInput.value = String(s.speed || 0);
      frameDel.disabled = s.frames.length <= 1;
      delButton.disabled = project().sprites.length <= 1;
      paintCanvas();
    }

    function commit() {
      drawSwatches();
      app.save();
      app.levelChanged();
    }

    nameInput.addEventListener('input', function () {
      var s = current();
      if (!s) return;
      s.name = nameInput.value;
      drawSwatches();
      app.save();
    });

    [inkSelect, kindSelect, behaviourSelect].forEach(function (select) {
      select.addEventListener('change', function () {
        var s = current();
        if (!s) return;
        s.ink = parseInt(inkSelect.value, 10);
        s.kind = kindSelect.value;
        s.behaviour = behaviourSelect.value;
        commit();
      });
    });

    brightInput.addEventListener('change', function () {
      var s = current();
      if (!s) return;
      s.bright = brightInput.checked;
      commit();
    });

    speedInput.addEventListener('change', function () {
      var s = current();
      if (!s) return;
      var v = parseInt(speedInput.value, 10);
      if (isNaN(v)) v = 16;
      s.speed = Math.max(4, Math.min(64, v));
      speedInput.value = String(s.speed);
      app.save();
    });

    framePrev.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      frame = (frame - 1 + s.frames.length) % s.frames.length;
      paintCanvas();
      syncForm();
    });

    frameNext.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      frame = (frame + 1) % s.frames.length;
      paintCanvas();
      syncForm();
    });

    frameAdd.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      if (s.frames.length >= 4) return;
      s.frames.push(SGM.copyRows(s.frames[frame] || s.frames[0]));
      frame = s.frames.length - 1;
      syncForm();
      app.save();
    });

    frameDel.addEventListener('click', function () {
      var s = current();
      if (!s || s.frames.length <= 1) return;
      s.frames.splice(frame, 1);
      if (frame >= s.frames.length) frame = s.frames.length - 1;
      syncForm();
      app.save();
    });

    clearButton.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      s.frames[frame] = SGM.blankRows();
      paintCanvas();
      drawSwatches();
      app.save();
    });

    copyButton.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      if (s.frames.length >= 4) return;
      s.frames.push(SGM.copyRows(s.frames[frame]));
      frame = s.frames.length - 1;
      syncForm();
      app.save();
    });

    /* turn the frame over left to right, and top to bottom */
    flipButton.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      var rows = s.frames[frame] || s.frames[0];
      s.frames[frame] = rows.map(function (row) {
        return String(row).split('').reverse().join('');
      });
      paintCanvas();
      drawSwatches();
      app.save();
    });

    mirrorButton.addEventListener('click', function () {
      var s = current();
      if (!s) return;
      var rows = s.frames[frame] || s.frames[0];
      s.frames[frame] = rows.slice().reverse();
      paintCanvas();
      drawSwatches();
      app.save();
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

    function cellFromEvent(event) {
      var rect = canvas.getBoundingClientRect();
      var x = Math.floor((event.clientX - rect.left) / rect.width * 8);
      var y = Math.floor((event.clientY - rect.top) / rect.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return null;
      return { x: x, y: y };
    }

    function applyPixel(cell) {
      var s = current();
      if (!s || !cell) return;
      var bits = SGM.rowsToBits(s.frames[frame] || s.frames[0]);
      if (paintValue === null) paintValue = bits[cell.y][cell.x] ? 0 : 1;
      if (bits[cell.y][cell.x] === paintValue) return;
      bits[cell.y][cell.x] = paintValue;
      s.frames[frame] = SGM.bitsToRows(bits);
      paintCanvas();
      drawSwatches();
      app.save();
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
    canvas.addEventListener('pointerleave', endPaint);

    addButton.addEventListener('click', function () {
      var sprites = project().sprites;
      var fresh = SGM.mkSprite('Bad guy ' + (sprites.length + 1), 'enemy', 2, false, 'patrol', 20,
        [SGM.blankRows()]);
      sprites.push(fresh);
      selected = sprites.length - 1;
      frame = 0;
      drawSwatches();
      syncForm();
      app.save();
    });

    delButton.addEventListener('click', function () {
      var sprites = project().sprites;
      if (sprites.length <= 1) return;
      var dead = selected;
      sprites.splice(dead, 1);
      project().levels.forEach(function (level) {
        level.enemies = level.enemies.filter(function (e) { return e.sprite !== dead; });
        level.enemies.forEach(function (e) {
          if (e.sprite > dead) e.sprite -= 1;
        });
      });
      selected = 0;
      frame = 0;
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
        if (selected >= project().sprites.length) {
          selected = 0;
          frame = 0;
        }
        var s = current();
        if (s && frame >= s.frames.length) frame = 0;
        drawSwatches();
        syncForm();
        layoutPan();
      }
    };
  };
})(window.SGM);
