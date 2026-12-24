/* Play panel: run the game in a Spectrum-shaped window with touch controls. */
(function (SGM) {
  'use strict';

  SGM.createPlayPanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'PLAY'));
    head.appendChild(SGM.el('p', null,
      'Runs the room you are editing, then on through the rest. ' +
      'Arrow keys or A/D to walk, up or space to jump, up and down on a ladder to climb, ' +
      'and X or SHOOT to fire. The sounds from the Sounds tab play as they happen. ' +
      'A wired or Bluetooth joypad works too.'));
    root.appendChild(head);

    var stage = SGM.el('div', 'play-stage');
    root.appendChild(stage);

    var screen = new SGM.Screen();
    screen.mount(stage);

    var hud = SGM.el('div', 'hud');
    var livesLabel = SGM.el('span', null, 'LIVES 3');
    var keyLabel = SGM.el('span', 'hud-keys hidden', 'K 0');
    var scoreLabel = SGM.el('span', null, '0');
    hud.appendChild(livesLabel);
    hud.appendChild(keyLabel);
    hud.appendChild(scoreLabel);
    stage.appendChild(hud);

    var overlay = SGM.el('div', 'overlay hidden');
    var overlayText = SGM.el('div', null, '');
    var overlayButton = SGM.el('button', 'btn accent', 'PLAY AGAIN');
    overlay.appendChild(overlayText);
    overlay.appendChild(overlayButton);
    stage.appendChild(overlay);

    var padRow = SGM.el('div', 'pad-row');
    var pad = SGM.el('div', 'dpad');
    var leftButton = SGM.el('button', null, '\u25C0');
    var downButton = SGM.el('button', null, '\u25BC');
    var upButton = SGM.el('button', null, '\u25B2');
    var rightButton = SGM.el('button', null, '\u25B6');
    pad.appendChild(leftButton);
    pad.appendChild(downButton);
    pad.appendChild(upButton);
    pad.appendChild(rightButton);
    padRow.appendChild(pad);
    var shootButton = SGM.el('button', 'shoot', 'SHOOT');
    padRow.appendChild(shootButton);
    root.appendChild(padRow);

    var padHint = SGM.el('div', 'hint gamepad-hint');
    root.appendChild(padHint);
    SGM.gamepadHint(padHint,
      'Wired or Bluetooth joypad: left stick or D-pad moves and climbs, A jumps, ' +
      'X (or B, Y, a shoulder or trigger) fires.',
      function (name) {
        return name + ' connected — left stick or D-pad moves and climbs, A jumps, ' +
          'X (or B, Y, a shoulder or trigger) fires.';
      });

    var controls = SGM.el('div', 'btn-row');
    var playButton = SGM.el('button', 'btn accent', 'RUN');
    var stopButton = SGM.el('button', 'btn', 'STOP');
    controls.appendChild(playButton);
    controls.appendChild(stopButton);
    root.appendChild(controls);

    var status = SGM.el('div', 'status');
    root.appendChild(status);

    var settings = SGM.el('div', 'panel-head');
    settings.appendChild(SGM.el('h2', null, 'GAME SETTINGS'));
    settings.appendChild(SGM.el('p', null,
      'How the game plays: the lives a game starts with, what a pickup is worth, how fast the ' +
      'hero jumps and walks, whether he can stomp bad guys, and an optional title screen made ' +
      'from one of your rooms with the game name drawn in block letters.'));
    root.appendChild(settings);

    var fields = SGM.el('div', 'field-grid');

    function addField(labelText, control) {
      fields.appendChild(SGM.el('label', null, labelText));
      fields.appendChild(control);
    }

    var livesInput = document.createElement('input');
    livesInput.type = 'number';
    livesInput.min = '1';
    livesInput.max = '9';
    livesInput.step = '1';
    addField('Starting lives', livesInput);

    var scoreInput = document.createElement('input');
    scoreInput.type = 'number';
    scoreInput.min = '0';
    scoreInput.max = '100';
    scoreInput.step = '1';
    addField('Pickup score', scoreInput);

    var jumpInput = document.createElement('input');
    jumpInput.type = 'number';
    jumpInput.min = '60';
    jumpInput.max = '320';
    jumpInput.step = '10';
    addField('Jump', jumpInput);

    var walkInput = document.createElement('input');
    walkInput.type = 'number';
    walkInput.min = '20';
    walkInput.max = '200';
    walkInput.step = '5';
    addField('Walk', walkInput);

    var stompInput = document.createElement('input');
    stompInput.type = 'checkbox';
    addField('Stomp bad guys', stompInput);

    var titleInput = document.createElement('input');
    titleInput.type = 'checkbox';
    addField('Title screen', titleInput);

    var titleRoomSelect = document.createElement('select');
    addField('Title room', titleRoomSelect);

    root.appendChild(fields);

    root.appendChild(SGM.el('p', 'hint',
      'A game with a title screen opens on it: jump starts the game, and it comes back when the ' +
      'game is won or lost. Lives and score are shown over the game as you play. With Stomp bad ' +
      'guys on, landing on one from above knocks him out and bounces the hero instead of costing ' +
      'a life.'));

    var game = null;
    var lastScore = 0;

    function titleOn() { return !!app.project.titleOn; }

    function setLives(n) { livesLabel.textContent = 'LIVES ' + n; }
    function setKeys(n) {
      keyLabel.textContent = 'K ' + n;
      keyLabel.classList.toggle('hidden', n <= 0);
    }
    function setScore(n) { scoreLabel.textContent = 'SCORE ' + n; }

    function syncSettings() {
      var p = app.project;
      livesInput.value = String(SGM.gameLives(p));
      scoreInput.value = String(SGM.gamePickupScore(p));
      jumpInput.value = String(SGM.gameJump(p));
      walkInput.value = String(SGM.gameWalk(p));
      stompInput.checked = SGM.gameStomp(p);
      titleInput.checked = !!p.titleOn;
      titleRoomSelect.disabled = !p.titleOn;
      titleRoomSelect.innerHTML = '';
      p.levels.forEach(function (level, i) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = String(i + 1) + '. ' + (level.name || 'Room');
        titleRoomSelect.appendChild(opt);
      });
      var room = Math.round(Number(p.titleRoom));
      if (isNaN(room) || room < 0 || room >= p.levels.length) room = 0;
      titleRoomSelect.value = String(room);
      if (!game) setLives(SGM.gameLives(p));
    }

    livesInput.addEventListener('change', function () {
      app.project.lives = SGM.gameLives({ lives: livesInput.value });
      livesInput.value = String(app.project.lives);
      if (!game) setLives(app.project.lives);
      app.save();
    });

    scoreInput.addEventListener('change', function () {
      app.project.pickupScore = SGM.gamePickupScore({ pickupScore: scoreInput.value });
      scoreInput.value = String(app.project.pickupScore);
      app.save();
    });

    jumpInput.addEventListener('change', function () {
      app.project.jump = SGM.gameJump({ jump: jumpInput.value });
      jumpInput.value = String(app.project.jump);
      app.save();
    });

    walkInput.addEventListener('change', function () {
      app.project.walk = SGM.gameWalk({ walk: walkInput.value });
      walkInput.value = String(app.project.walk);
      app.save();
    });

    stompInput.addEventListener('change', function () {
      app.project.stompOn = stompInput.checked;
      app.save();
    });

    titleInput.addEventListener('change', function () {
      app.project.titleOn = titleInput.checked;
      titleRoomSelect.disabled = !app.project.titleOn;
      app.save();
    });

    titleRoomSelect.addEventListener('change', function () {
      app.project.titleRoom = parseInt(titleRoomSelect.value, 10) || 0;
      app.save();
    });

    function showOverlay(text) {
      overlayText.textContent = text;
      overlay.classList.remove('hidden');
    }

    function hideOverlay() {
      overlay.classList.add('hidden');
    }

    function play(key) {
      if (app.project.sounds) SGM.playSoundKey(app.project, key);
    }

    function handleEvent(type, value) {
      if (type === 'lives') setLives(Math.max(0, value));
      else if (type === 'score') {
        if (value > lastScore) play('pickup');
        lastScore = value;
        setScore(value);
      } else if (type === 'keys') setKeys(Math.max(0, value));
      else if (type === 'jump') play('jump');
      else if (type === 'death') play(value === 'enemy' ? 'baddie' : 'death');
      else if (type === 'exit') play('exit');
      else if (type === 'title') {
        hideOverlay();
        hud.classList.add('hidden');
        setLives(SGM.gameLives(app.project));
        setKeys(0);
        setScore(0);
        status.textContent = 'Title screen: press jump (space or the up button) to start.';
      } else if (type === 'level') {
        hud.classList.remove('hidden');
        var level = app.project.levels[value];
        status.textContent = level ? 'Room ' + (value + 1) + ': ' + level.name : '';
      } else if (type === 'win') {
        if (titleOn()) showOverlay('YOU WIN');
        else {
          stop();
          showOverlay('YOU WIN');
        }
      } else if (type === 'gameover') {
        if (titleOn()) showOverlay('GAME OVER');
        else {
          stop();
          showOverlay('GAME OVER');
        }
      }
    }

    function start() {
      stop();
      var project = app.project;
      if (!project.levels.length) return;
      hideOverlay();
      lastScore = 0;
      setLives(SGM.gameLives(project));
      setKeys(0);
      setScore(0);
      SGM.unlockSound();
      game = new SGM.Game(screen, project, project.activeLevel, { onEvent: handleEvent });
      game.start();
      app.game = game;
      app.save();
    }

    function stop() {
      if (game) {
        game.stop();
        game = null;
      }
      app.game = null;
    }

    function bindPad(button, key) {
      button.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        if (game) game.setKey(key, true);
      });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (name) {
        button.addEventListener(name, function () {
          if (game) game.setKey(key, false);
        });
      });
    }

    bindPad(leftButton, 'left');
    bindPad(rightButton, 'right');
    bindPad(upButton, 'up');
    bindPad(downButton, 'down');
    bindPad(shootButton, 'fire');

    playButton.addEventListener('click', start);
    stopButton.addEventListener('click', function () {
      stop();
      hud.classList.remove('hidden');
      status.textContent = 'Stopped.';
    });

    overlayButton.addEventListener('click', start);

    return {
      start: start,
      stop: stop,
      isPlaying: function () { return !!game; },
      render: function () {
        syncSettings();
        /* show the current room as a still when the panel opens */
        if (game) return;
        hud.classList.remove('hidden');
        screen.clear(0);
        var project = app.project;
        var lv = project.levels[project.activeLevel] || project.levels[0];
        if (!lv) return;
        var bits = [];
        var cols = SGM.levelColumns(lv);
        for (var b = 0; b < project.blocks.length; b++) bits.push(SGM.rowsToBits(project.blocks[b].rows));
        for (var cy = 0; cy < SGM.LEVEL_ROWS; cy++) {
          for (var cx = 0; cx < SGM.LEVEL_COLS; cx++) {
            var idx = lv.cells[cy * cols + cx];
            if (!idx) continue;
            var block = project.blocks[idx];
            if (!block) continue;
            screen.drawBits(cx, cy, bits[idx], SGM.inkIndex(block), SGM.paperIndex(block));
          }
        }
        lv.enemies.forEach(function (e) {
          var sprite = project.sprites[e.sprite];
          if (!sprite) return;
          if (e.x >= SGM.LEVEL_COLS) return;
          screen.drawSprite(e.x * 8, e.y * 8, SGM.rowsToBits(sprite.frames[0]), SGM.inkIndex(sprite));
        });
        screen.present();
      }
    };
  };
})(window.SGM);
