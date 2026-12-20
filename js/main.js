/* App shell: tabs, storage, and the memory meter along the bottom. */
(function (SGM) {
  'use strict';

  function boot() {
    var stored = SGM.store.load();
    var project = SGM.normalise(stored || SGM.defaultProject());

    var app = {
      project: project,
      panels: {},
      game: null,
      save: function () {
        SGM.store.save(app.project);
        refreshMemory();
      },
      levelChanged: function () {
        if (app.panels.level) app.panels.level.render();
        if (app.panels.play && app.panels.play.isPlaying && !app.panels.play.isPlaying()) {
          app.panels.play.render();
        }
        refreshMemory();
      },
      replaceProject: function (next) {
        app.project = next;
        nameInput.value = next.name;
        targetSelect.value = String(next.target);
        app.panels.blocks.render();
        app.panels.sprites.render();
        app.panels.sounds.render();
        app.panels.level.render();
        app.panels.map.render();
        app.panels.play.render();
        app.panels.tape.render();
        app.panels.save.render();
        app.panels.saves.render();
        SGM.store.save(next);
        refreshMemory();
      }
    };

    var nameInput = document.getElementById('gameName');
    var targetSelect = document.getElementById('targetSelect');
    var membar = document.getElementById('membar');

    nameInput.value = project.name;
    targetSelect.value = String(project.target);

    nameInput.addEventListener('input', function () {
      app.project.name = nameInput.value || 'Untitled Game';
      SGM.store.save(app.project);
    });

    targetSelect.addEventListener('change', function () {
      app.project.target = targetSelect.value === '128' ? 128 : 48;
      SGM.store.save(app.project);
      refreshMemory();
      app.panels.save.render();
    });

    function refreshMemory() {
      var report = SGM.memoryReport(app.project);
      var percent = Math.min(100, Math.round(report.used / report.total * 100));
      membar.innerHTML = '';

      var line = SGM.el('div', 'mem-line');
      var left = SGM.el('strong', null, (app.project.target === 128 ? '128K ' : '48K ') + 'SPECTRUM');
      var right = SGM.el('span', null,
        SGM.formatBytes(report.used) + ' / ' + SGM.formatBytes(report.total) +
        '  -  ' + (report.over ? 'OVER BUDGET' : SGM.formatBytes(report.free) + ' free'));
      line.appendChild(left);
      line.appendChild(right);
      membar.appendChild(line);

      var bar = SGM.el('div', 'mem-bar');
      var fill = SGM.el('div', 'mem-fill' + (report.over ? ' over' : percent > 80 ? ' warn' : ''));
      fill.style.width = percent + '%';
      bar.appendChild(fill);
      membar.appendChild(bar);
    }

    app.panels.blocks = SGM.createBlocksPanel(document.getElementById('panel-blocks'), app);
    app.panels.sprites = SGM.createSpritesPanel(document.getElementById('panel-sprites'), app);
    app.panels.sounds = SGM.createSoundsPanel(document.getElementById('panel-sounds'), app);
    app.panels.level = SGM.createLevelPanel(document.getElementById('panel-level'), app);
    app.panels.map = SGM.createMapPanel(document.getElementById('panel-map'), app);
    app.panels.play = SGM.createPlayPanel(document.getElementById('panel-play'), app);
    app.panels.tape = SGM.createTapePanel(document.getElementById('panel-tape'), app);
    app.panels.save = SGM.createSavePanel(document.getElementById('panel-save'), app);
    app.panels.saves = SGM.createSavesPanel(document.getElementById('panel-saves'), app);

    refreshMemory();

    var tabs = document.getElementById('tabs');
    var tabButtons = tabs.querySelectorAll('.tab');

    function showPanel(name) {
      var panels = document.querySelectorAll('.panel');
      for (var i = 0; i < panels.length; i++) {
        panels[i].classList.toggle('active', panels[i].id === 'panel-' + name);
      }
      for (var j = 0; j < tabButtons.length; j++) {
        tabButtons[j].classList.toggle('active', tabButtons[j].getAttribute('data-tab') === name);
      }
      if (name !== 'play') app.panels.play.stop();
      if (name !== 'tape') app.panels.tape.stop();
      if (name === 'blocks') app.panels.blocks.render();
      if (name === 'sprites') app.panels.sprites.render();
      if (name === 'sounds') app.panels.sounds.render();
      if (name === 'level') app.panels.level.render();
      if (name === 'map') app.panels.map.render();
      if (name === 'play') app.panels.play.render();
      if (name === 'tape') app.panels.tape.render();
      if (name === 'save') app.panels.save.render();
      if (name === 'saves') app.panels.saves.render();
    }

    for (var i = 0; i < tabButtons.length; i++) {
      (function (button) {
        button.addEventListener('click', function () {
          showPanel(button.getAttribute('data-tab'));
        });
      })(tabButtons[i]);
    }

    SGM.showPanel = showPanel;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.SGM);
