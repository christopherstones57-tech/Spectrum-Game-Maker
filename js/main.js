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
        app.panels.wipe.render();
        app.panels.help.render();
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
    app.panels.wipe = SGM.createWipePanel(document.getElementById('panel-wipe'), app);
    app.panels.help = SGM.createHelpPanel(document.getElementById('panel-help'));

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
      if (name === 'wipe') app.panels.wipe.render();
      if (name === 'help') app.panels.help.render();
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

  /* The opening splash: the credit sits in gold letters over a golden starburst
     for seven seconds, then fades away and leaves the editor. */
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function starburst() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '-200 -200 400 400');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'splash-svg');

    var defs = document.createElementNS(SVG_NS, 'defs');
    var grad = document.createElementNS(SVG_NS, 'radialGradient');
    grad.setAttribute('id', 'splashGold');
    grad.setAttribute('cx', '50%');
    grad.setAttribute('cy', '50%');
    grad.setAttribute('r', '50%');
    [['0%', '#3a2400', '1'], ['28%', '#7a4c00', '1'], ['58%', '#f0b429', '1'], ['85%', '#ffe27a', '1'], ['100%', '#fff3b0', '1']]
      .forEach(function (stop) {
        var node = document.createElementNS(SVG_NS, 'stop');
        node.setAttribute('offset', stop[0]);
        node.setAttribute('stop-color', stop[1]);
        node.setAttribute('stop-opacity', stop[2]);
        grad.appendChild(node);
      });
    defs.appendChild(grad);
    svg.appendChild(defs);

    /* 28 sharp rays round the middle, long and short in turn. */
    var spikes = 28;
    var points = [];
    for (var i = 0; i < spikes * 2; i++) {
      var angle = (Math.PI * i) / spikes - Math.PI / 2;
      var radius = (i % 2 === 0) ? 196 : 62;
      points.push((Math.cos(angle) * radius).toFixed(1) + ',' + (Math.sin(angle) * radius).toFixed(1));
    }
    var star = document.createElementNS(SVG_NS, 'polygon');
    star.setAttribute('points', points.join(' '));
    star.setAttribute('fill', 'url(#splashGold)');
    svg.appendChild(star);
    return svg;
  }

  function startSplash() {
    var splash = document.getElementById('splash');
    if (!splash) return;
    var burst = document.getElementById('splashBurst');
    if (burst) burst.appendChild(starburst());
    setTimeout(function () {
      splash.classList.add('gone');
      setTimeout(function () {
        if (splash.parentNode) splash.parentNode.removeChild(splash);
      }, 900);
    }, 7000);
  }

  startSplash();

  /* The published page is served with FreeMilk's badge on it; the app is its
     own, so the badge is taken off whenever it turns up. */
  function hideBadge() {
    var badges = document.querySelectorAll('freemilk-badge');
    for (var i = 0; i < badges.length; i++) {
      if (badges[i].parentNode) badges[i].parentNode.removeChild(badges[i]);
    }
  }

  function watchBadge() {
    hideBadge();
    if (!window.MutationObserver) return;
    new MutationObserver(hideBadge).observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  /* Touch protection: a pinch or a stray second finger never slides the page
     about, and a long press on the interface never opens the copy and paste
     menu. The text fields keep selecting and pasting as usual. */
  function editable(target) {
    var el = target;
    while (el && el !== document) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
      el = el.parentNode;
    }
    return false;
  }

  function guardTouch() {
    document.addEventListener('touchmove', function (event) {
      if (event.touches && event.touches.length > 1 && event.cancelable) event.preventDefault();
    }, { passive: false });

    document.addEventListener('gesturestart', function (event) {
      event.preventDefault();
    });

    document.addEventListener('contextmenu', function (event) {
      if (!editable(event.target)) event.preventDefault();
    });

    document.addEventListener('dragstart', function (event) {
      if (!editable(event.target)) event.preventDefault();
    });
  }

  guardTouch();

  watchBadge();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.SGM);
