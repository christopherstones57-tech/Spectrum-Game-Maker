/* Save panel: memory map report, local storage, and standalone export. */
(function (SGM) {
  'use strict';

  SGM.createSavePanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'SAVE AND EXPORT'));
    head.appendChild(SGM.el('p', null,
      'Your work lives in this device\'s own storage, so it is still here when you close the app. ' +
      'The memory map below shows what the finished game would take on the real machine.'));
    root.appendChild(head);

    var reportHost = SGM.el('div');
    root.appendChild(reportHost);

    var buttons = SGM.el('div', 'btn-row');

    var saveButton = SGM.el('button', 'btn accent', 'Save now');
    var jsonButton = SGM.el('button', 'btn cyan', 'Download project (.json)');
    var htmlButton = SGM.el('button', 'btn cyan', 'Export playable HTML');
    var tapButton = SGM.el('button', 'btn accent', 'Export .tap tape');
    var snaButton = SGM.el('button', 'btn accent', 'Export .sna snapshot');
    var loadButton = SGM.el('button', 'btn', 'Load project');
    var resetButton = SGM.el('button', 'btn danger', 'Start over');

    buttons.appendChild(saveButton);
    buttons.appendChild(jsonButton);
    buttons.appendChild(htmlButton);
    buttons.appendChild(tapButton);
    buttons.appendChild(snaButton);
    buttons.appendChild(loadButton);
    buttons.appendChild(resetButton);
    root.appendChild(buttons);

    var fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.style.display = 'none';
    root.appendChild(fileInput);

    var status = SGM.el('div', 'status');
    root.appendChild(status);

    var notes = SGM.el('div', 'hint');
    notes.innerHTML =
      'Export playable HTML writes a single file: the game, its engine and every block and bad guy, ' +
      'ready to open in any browser. The 48K edition packs the same data as the 48K machine ' +
      '(screen 6912 bytes, engine and stack, then your blocks, sprites and rooms). ' +
      'Switch the target to 128K in the top bar for the bigger memory map.';
    root.appendChild(notes);

    function say(message, isError) {
      status.textContent = message;
      status.classList.toggle('error', !!isError);
    }

    function drawReport() {
      var report = SGM.memoryReport(app.project);
      reportHost.innerHTML = '';

      var table = SGM.el('div', 'report');
      report.parts.forEach(function (part) {
        var row = SGM.el('div', 'report-row');
        var label = SGM.el('span', 'label', part.label);
        var value = SGM.el('span', 'value', SGM.formatBytes(part.bytes) + (part.note ? '  (' + part.note + ')' : ''));
        row.appendChild(label);
        row.appendChild(value);
        table.appendChild(row);
      });

      var totalRow = SGM.el('div', 'report-row total');
      totalRow.appendChild(SGM.el('span', 'label', 'Used / total'));
      totalRow.appendChild(SGM.el('span', 'value',
        SGM.formatBytes(report.used) + ' of ' + SGM.formatBytes(report.total) +
        '  (' + Math.round(report.used / report.total * 100) + '%)'));
      table.appendChild(totalRow);

      var freeRow = SGM.el('div', 'report-row');
      freeRow.appendChild(SGM.el('span', 'label', report.over ? 'Over budget by' : 'Free'));
      freeRow.appendChild(SGM.el('span', 'value', SGM.formatBytes(Math.abs(report.free))));
      table.appendChild(freeRow);

      reportHost.appendChild(table);

      /* where the exported game sits in a real 48K machine */
      try {
        var layout = SGM.tapMemoryMap(app.project);
        var map = SGM.el('div', 'report');
        function addressRow(label, from, bytes) {
          var row = SGM.el('div', 'report-row');
          row.appendChild(SGM.el('span', 'label', label));
          row.appendChild(SGM.el('span', 'value',
            SGM.hex16(from) + ' - ' + SGM.hex16(from + Math.max(0, bytes - 1)) + '  ' + bytes + ' bytes'));
          map.appendChild(row);
        }
        var titleRow = SGM.el('div', 'report-row total');
        titleRow.appendChild(SGM.el('span', 'label', 'In memory when loaded'));
        titleRow.appendChild(SGM.el('span', 'value', '48K'));
        map.appendChild(titleRow);
        addressRow('Screen and attributes', layout.screen, 6912);
        addressRow('Engine', layout.code, layout.codeBytes);
        addressRow('Cell address table', layout.cellTable, layout.cellTableBytes);
        addressRow('Blocks', layout.blocks, layout.blockBytes);
        addressRow('Sprites', layout.sprites, layout.spriteBytes);
        addressRow('Room table', layout.roomPointers, layout.roomPointerBytes);
        addressRow('Rooms', layout.rooms, layout.roomBytes);
        if (layout.fontBytes) addressRow('Font', layout.font, layout.fontBytes);
        if (layout.soundBytes) addressRow('Sounds', layout.sounds, layout.soundBytes);
        var endRow = SGM.el('div', 'report-row');
        endRow.appendChild(SGM.el('span', 'label', 'End of the game'));
        endRow.appendChild(SGM.el('span', 'value', SGM.hex16(layout.end) + '  (' + (layout.end - 0x8000) + ' of 32768 bytes used)'));
        map.appendChild(endRow);
        reportHost.appendChild(map);
      } catch (err) {
        var warn = SGM.el('div', 'report-row');
        warn.appendChild(SGM.el('span', 'label', 'Memory map: ' + (err && err.message ? err.message : err)));
        reportHost.appendChild(warn);
      }
    }

    function download(filename, text, mime) {
      var blob = new Blob([text], { type: mime || 'text/plain' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }

    function downloadBinary(filename, bytes) {
      var blob = new Blob([bytes], { type: 'application/octet-stream' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }

    function safeName(name) {
      return (name || 'spectrum-game').replace(/[^a-z0-9\-_ ]/gi, '').trim().replace(/\s+/g, '-').toLowerCase() || 'spectrum-game';
    }

    saveButton.addEventListener('click', function () {
      if (SGM.store.save(app.project)) say('Saved to this device.');
      else say('Could not save: the browser refused storage.', true);
    });

    jsonButton.addEventListener('click', function () {
      download(safeName(app.project.name) + '.json', JSON.stringify(app.project, null, 1), 'application/json');
      say('Project downloaded.');
    });

    htmlButton.addEventListener('click', function () {
      say('Building the standalone game...');
      Promise.all([
        fetch('js/spectrum.js?v=1').then(function (r) { return r.text(); }),
        fetch('js/font.js?v=1').then(function (r) { return r.text(); }),
        fetch('js/sound.js?v=1').then(function (r) { return r.text(); }),
        fetch('js/engine.js?v=8').then(function (r) { return r.text(); })
      ]).then(function (sources) {
        var html = SGM.buildStandalone(app.project, sources[0], sources[1], sources[2], sources[3]);
        download(safeName(app.project.name) + '.html', html, 'text/html');
        say('Exported. Open the file in any browser to play.');
      }).catch(function () {
        say('Export needs the app served over http, so use Run in the app.', true);
      });
    });

    tapButton.addEventListener('click', function () {
      try {
        var test = SGM.tapSelfTest(app.project);
        if (!test.ok) {
          say('The tape was not written: the test run failed (' + test.error + '). Tell me and I will fix the engine.', true);
          return;
        }
        var data = SGM.buildTap(app.project);
        downloadBinary(safeName(app.project.name) + '.tap', data);
        say('Tape written, ' + data.length + ' bytes. Test run in the app: ' + test.frames +
            ' frames drawn, ' + test.pixels + ' screen bytes set. Load it and RUN.');
      } catch (err) {
        say('Could not build the tape: ' + (err && err.message ? err.message : err), true);
      }
    });

    snaButton.addEventListener('click', function () {
      try {
        var data = SGM.buildSna(app.project);
        downloadBinary(safeName(app.project.name) + '.sna', data);
        say('Snapshot written: load it in an emulator and it starts by itself.');
      } catch (err) {
        say('Could not build the snapshot: ' + (err && err.message ? err.message : err), true);
      }
    });

    loadButton.addEventListener('click', function () {
      fileInput.click();
    });

    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result));
          app.replaceProject(SGM.normalise(parsed));
          say('Project loaded.');
        } catch (err) {
          say('That file is not a project.', true);
        }
      };
      reader.readAsText(file);
      fileInput.value = '';
    });

    resetButton.addEventListener('click', function () {
      if (!window.confirm('Throw this game away and start a new one?')) return;
      SGM.store.clear();
      app.replaceProject(SGM.defaultProject());
      say('Started over.');
    });

    drawReport();

    return { render: drawReport };
  };

  SGM.buildStandalone = function (project, spectrumSource, fontSource, soundSource, engineSource) {
    var data = JSON.stringify(project).replace(/</g, '\\u003c');
    var title = (project.name || 'Spectrum Game').replace(/[<>&]/g, '');
    var boot = [
      'var screen = new SGM.Screen();',
      'document.getElementById("wrap").appendChild(screen.canvas);',
      'var hud = document.getElementById("hud");',
      'var lastScore = 0;',
      'var hudLives = SGM.gameLives(PROJECT);',
      'var hudKeys = 0;',
      'var hudScore = 0;',
      'function drawHud() {',
      '  hud.textContent = "LIVES " + hudLives + (hudKeys > 0 ? "  K " + hudKeys : "") + "  SCORE " + hudScore;',
      '}',
      'function sound(name) { SGM.playSoundKey(PROJECT, name); }',
      'var game = new SGM.Game(screen, PROJECT, 0, { onEvent: function (type, value) {',
      '  if (type === "score") {',
      '    if (value > lastScore) sound("pickup");',
      '    lastScore = value;',
      '    hudScore = value;',
      '    drawHud();',
      '  }',
      '  else if (type === "lives") { hudLives = value; drawHud(); }',
      '  else if (type === "keys") { hudKeys = value; drawHud(); }',
      '  else if (type === "jump") sound("jump");',
      '  else if (type === "death") sound(value === "enemy" ? "baddie" : "death");',
      '  else if (type === "exit") sound("exit");',
      '  else if (type === "title") hud.textContent = "PRESS JUMP TO START";',
      '  else if (type === "gameover") { hud.textContent = "GAME OVER  SCORE " + value; if (!PROJECT.titleOn) game.stop(); }',
      '  else if (type === "win") { hud.textContent = "YOU WIN  SCORE " + value; if (!PROJECT.titleOn) game.stop(); }',
      '} });',
      'if (PROJECT.titleOn) hud.textContent = "PRESS JUMP TO START"; else drawHud();',
      'game.start();',
      'window.addEventListener("pointerdown", function () { SGM.unlockSound(); });',
      'window.addEventListener("keydown", function () { SGM.unlockSound(); });',
      'var keys = { left: "left", right: "right", up: "up", down: "down", fire: "fire" };',
      'Array.prototype.forEach.call(document.querySelectorAll("[data-k]"), function (button) {',
      '  var key = keys[button.getAttribute("data-k")];',
      '  button.addEventListener("pointerdown", function (e) { e.preventDefault(); game.setKey(key, true); });',
      '  ["pointerup", "pointercancel", "pointerleave"].forEach(function (name) {',
      '    button.addEventListener(name, function () { game.setKey(key, false); });',
      '  });',
      '});'
    ].join('\n');

    return [
      '<!DOCTYPE html>',
      '<html lang="en"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>' + title + '</title>',
      '<style>',
      'html,body{margin:0;background:#000;color:#d7d7d7;font-family:Menlo,monospace;height:100%}',
      'body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}',
      'canvas{image-rendering:pixelated;width:min(96vw,640px);height:auto;border:2px solid #333}',
      '.hud{font-size:13px;color:#ffff00;letter-spacing:2px;min-height:18px}',
      '.pad{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}',
      '.pad button{width:62px;height:52px;background:#151515;color:#00d7d7;border:1px solid #333;',
      'border-bottom:4px solid #333;border-radius:4px;font-family:inherit;font-size:20px;touch-action:none}',
      '.pad button:active{border-bottom-width:1px;transform:translateY(2px)}',
      '.pad button.shoot{font-size:13px;letter-spacing:1px;color:#ffff00}',
      '.pad-hint{font-size:11px;color:#777;text-align:center;padding:0 12px}',
      '</style></head><body>',
      '<div class="hud" id="hud"></div>',
      '<div id="wrap"></div>',
      '<div class="pad">',
      '<button data-k="left">&#9664;</button>',
      '<button data-k="down">&#9660;</button>',
      '<button data-k="up">&#9650;</button>',
      '<button data-k="right">&#9654;</button>',
      '<button data-k="fire" class="shoot">SHOOT</button>',
      '</div>',
      '<div class="pad-hint">Wired or Bluetooth joypad: left stick or D-pad moves, A jumps, X, B, Y or a trigger fires.</div>',
      '<scr' + 'ipt>var PROJECT = ' + data + ';</scr' + 'ipt>',
      '<scr' + 'ipt>' + spectrumSource + '</scr' + 'ipt>',
      '<scr' + 'ipt>' + fontSource + '</scr' + 'ipt>',
      '<scr' + 'ipt>' + soundSource + '</scr' + 'ipt>',
      '<scr' + 'ipt>' + engineSource + '</scr' + 'ipt>',
      '<scr' + 'ipt>' + boot + '</scr' + 'ipt>',
      '</body></html>'
    ].join('\n');
  };
})(window.SGM);
