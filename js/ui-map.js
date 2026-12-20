/* Map panel: every room as a card, with where its exits and doors lead. */
(function (SGM) {
  'use strict';

  SGM.createMapPanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'MAP'));
    head.appendChild(SGM.el('p', null,
      'How the rooms fit together: one card per room with a thumbnail, and a line for every exit ' +
      'and door naming the room it reaches. A door that leads nowhere is marked in red. ' +
      'Tap a room to open it in the Level tab.'));
    root.appendChild(head);

    var grid = SGM.el('div', 'map-grid');
    root.appendChild(grid);

    function project() { return app.project; }

    function makeThumb(roomIndex) {
      var p = project();
      var lv = p.levels[roomIndex];
      var cols = SGM.levelColumns(lv);
      var screen = new SGM.Screen(SGM.LEVEL_COLS);
      var bits = p.blocks.map(function (b) { return SGM.rowsToBits(b.rows); });

      screen.clear(0);
      for (var cy = 0; cy < SGM.LEVEL_ROWS; cy++) {
        for (var cx = 0; cx < SGM.LEVEL_COLS; cx++) {
          var idx = lv.cells[cy * cols + cx];
          if (!idx) continue;
          var block = p.blocks[idx];
          if (!block) continue;
          screen.drawBits(cx, cy, bits[idx], SGM.inkIndex(block), SGM.paperIndex(block));
        }
      }
      lv.enemies.forEach(function (e) {
        if (e.x >= SGM.LEVEL_COLS) return;
        var sprite = p.sprites[e.sprite];
        if (!sprite) return;
        screen.drawSprite(e.x * 8, e.y * 8, SGM.rowsToBits(sprite.frames[0]), SGM.inkIndex(sprite));
      });
      screen.present();
      screen.canvas.className = 'map-thumb';
      return screen.canvas;
    }

    /* Every way out of a room: the exit leads to the next room or the end of
       the game, and each door leads to the room it names. */
    function roomLinks(roomIndex) {
      var p = project();
      var lv = p.levels[roomIndex];
      var hasExit = false;
      var seen = {};
      var doors = [];

      for (var i = 0; i < lv.cells.length; i++) {
        var blockIndex = lv.cells[i];
        if (!blockIndex) continue;
        var block = p.blocks[blockIndex];
        if (!block) continue;
        if (block.kind === 'exit') hasExit = true;
        else if (block.kind === 'door' && !seen[blockIndex]) {
          seen[blockIndex] = true;
          doors.push(block);
        }
      }

      var links = [];
      if (hasExit) {
        links.push({
          text: roomIndex + 1 < p.levels.length
            ? 'Exit \u2192 Room ' + (roomIndex + 2)
            : 'Exit \u2192 the end',
          bad: false
        });
      }
      doors.forEach(function (door) {
        var target = SGM.clampRoomTarget(door.target);
        if (target > p.levels.length) {
          links.push({ text: 'Door \u2192 nowhere (no room ' + target + ')', bad: true });
        } else {
          links.push({ text: 'Door \u2192 Room ' + target, bad: false });
        }
      });
      return links;
    }

    function drawMap() {
      var p = project();
      grid.innerHTML = '';

      p.levels.forEach(function (lv, i) {
        var card = SGM.el('button', 'map-card' + (i === p.activeLevel ? ' current' : ''));
        card.type = 'button';
        card.appendChild(makeThumb(i));

        var info = SGM.el('span', 'map-info');
        info.appendChild(SGM.el('span', 'map-name', (i + 1) + '. ' + (lv.name || 'Room')));

        var links = roomLinks(i);
        if (!links.length) {
          info.appendChild(SGM.el('span', 'map-none', 'no exits or doors'));
        }
        links.forEach(function (link) {
          info.appendChild(SGM.el('span', 'map-link' + (link.bad ? ' bad' : ''), link.text));
        });

        card.appendChild(info);
        card.addEventListener('click', function () {
          app.project.activeLevel = i;
          app.save();
          if (SGM.showPanel) SGM.showPanel('level');
        });

        grid.appendChild(card);
      });
    }

    drawMap();

    return { render: drawMap };
  };
})(window.SGM);
