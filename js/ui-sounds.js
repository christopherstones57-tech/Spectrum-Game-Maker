/* Sounds panel: a beep pattern for every game event, drawn as a bar chart. */
(function (SGM) {
  'use strict';

  var CHART_W = 256;
  var CHART_H = 120;
  var MINI_W = 64;
  var MINI_H = 20;

  /* A pattern reads as a bar chart: pitch is the height of a bar and duration
     is its width, in the order the beeper would play them. */
  function drawChart(ctx, w, h, notes, chosen) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1c1c1c';
    ctx.fillRect(0, h - 1, w, 1);

    var total = 0;
    notes.forEach(function (n) { total += Math.max(1, n.duration); });
    if (!total) return;

    var span = SGM.SOUND_MAX_PITCH - SGM.SOUND_MIN_PITCH;
    var x = 0;
    notes.forEach(function (n, i) {
      var width = Math.max(1, n.duration) / total * w;
      var tall = (SGM.clampPitch(n.pitch) - SGM.SOUND_MIN_PITCH) / span;
      var height = Math.max(2, Math.round(tall * (h - 3)));
      ctx.fillStyle = i === chosen ? '#ffff00' : '#00d7d7';
      ctx.fillRect(Math.round(x), h - 1 - height, Math.max(1, Math.round(width) - 1), height);
      x += width;
    });
  }

  SGM.createSoundsPanel = function (root, app) {
    var selected = 0;
    var note = 0;

    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'SOUNDS'));
    head.appendChild(SGM.el('p', null,
      'Each sound is a short beep pattern for the Spectrum\'s single speaker: a list of note pitches ' +
      'and durations, drawn as a bar chart with pitch as height and duration as width. ' +
      'They play while you play the room.'));
    root.appendChild(head);

    var split = SGM.el('div', 'editor-split');
    var listCol = SGM.el('div', 'list-col');
    var editCol = SGM.el('div', 'edit-col');
    split.appendChild(listCol);
    split.appendChild(editCol);
    root.appendChild(split);

    var grid = SGM.el('div', 'swatch-grid');
    listCol.appendChild(grid);
    listCol.appendChild(SGM.el('p', 'hint',
      'Bad guy plays when one touches the hero, pickup when a coin is taken, jump when he jumps, ' +
      'death when a hazard kills him and exit when he leaves through the exit block.'));

    var canvas = document.createElement('canvas');
    canvas.width = CHART_W;
    canvas.height = CHART_H;
    canvas.className = 'beep-chart';
    editCol.appendChild(canvas);

    var noteRow = SGM.el('div', 'btn-row');
    var addNote = SGM.el('button', 'btn cyan', '+ Note');
    var delNote = SGM.el('button', 'btn danger', '- Note');
    noteRow.appendChild(addNote);
    noteRow.appendChild(delNote);
    editCol.appendChild(noteRow);

    var fields = SGM.el('div', 'field-grid');

    function addField(labelText, control) {
      fields.appendChild(SGM.el('label', null, labelText));
      fields.appendChild(control);
    }

    var pitchSelect = document.createElement('select');
    for (var p = SGM.SOUND_MIN_PITCH; p <= SGM.SOUND_MAX_PITCH; p++) {
      var opt = document.createElement('option');
      opt.value = String(p);
      opt.textContent = SGM.noteName(p);
      pitchSelect.appendChild(opt);
    }
    addField('Pitch', pitchSelect);

    var durationInput = document.createElement('input');
    durationInput.type = 'number';
    durationInput.min = '1';
    durationInput.max = String(SGM.MAX_FRAMES);
    durationInput.step = '1';
    addField('Duration', durationInput);

    editCol.appendChild(fields);

    var playRow = SGM.el('div', 'btn-row');
    var playButton = SGM.el('button', 'btn accent', 'Play pattern');
    playRow.appendChild(playButton);
    editCol.appendChild(playRow);

    var status = SGM.el('div', 'status');
    editCol.appendChild(status);

    editCol.appendChild(SGM.el('p', 'hint',
      'Tap a bar to pick its note. Durations are Spectrum frames, 50ths of a second, ' +
      'and each note costs 2 bytes of memory.'));

    function project() { return app.project; }
    function sounds() { return project().sounds || []; }
    function current() { return sounds()[selected]; }

    function drawSwatches() {
      grid.innerHTML = '';
      sounds().forEach(function (s, i) {
        var button = SGM.el('button', 'swatch' + (i === selected ? ' selected' : ''));
        button.type = 'button';
        var thumb = document.createElement('canvas');
        thumb.width = MINI_W;
        thumb.height = MINI_H;
        thumb.className = 'beep-mini';
        drawChart(thumb.getContext('2d'), MINI_W, MINI_H, s.notes, -1);
        button.appendChild(thumb);
        button.appendChild(SGM.el('span', null, s.name));
        button.addEventListener('click', function () {
          selected = i;
          note = 0;
          refresh();
        });
        grid.appendChild(button);
      });
    }

    function drawEditor() {
      var s = current();
      if (!s) return;
      if (note >= s.notes.length) note = s.notes.length - 1;
      if (note < 0) note = 0;

      drawChart(canvas.getContext('2d'), CHART_W, CHART_H, s.notes, note);

      var chosen = s.notes[note];
      delNote.disabled = !chosen;
      addNote.disabled = s.notes.length >= SGM.MAX_NOTES;
      pitchSelect.disabled = !chosen;
      durationInput.disabled = !chosen;
      playButton.disabled = !chosen;
      if (chosen) {
        pitchSelect.value = String(SGM.clampPitch(chosen.pitch));
        durationInput.value = String(chosen.duration);
      } else {
        durationInput.value = '';
      }
    }

    function refresh() {
      drawSwatches();
      drawEditor();
    }

    function commit() {
      refresh();
      app.save();
    }

    function noteFromEvent(event) {
      var s = current();
      if (!s || !s.notes.length) return -1;
      var rect = canvas.getBoundingClientRect();
      var ratio = (event.clientX - rect.left) / rect.width;
      if (ratio < 0 || ratio > 1) return -1;
      var total = 0;
      s.notes.forEach(function (n) { total += Math.max(1, n.duration); });
      var at = ratio * total;
      var running = 0;
      for (var i = 0; i < s.notes.length; i++) {
        running += Math.max(1, s.notes[i].duration);
        if (at < running) return i;
      }
      return s.notes.length - 1;
    }

    canvas.addEventListener('pointerdown', function (event) {
      event.preventDefault();
      var hit = noteFromEvent(event);
      if (hit < 0) return;
      note = hit;
      drawEditor();
    });

    pitchSelect.addEventListener('change', function () {
      var s = current();
      var n = s && s.notes[note];
      if (!n) return;
      n.pitch = SGM.clampPitch(parseInt(pitchSelect.value, 10));
      commit();
    });

    durationInput.addEventListener('change', function () {
      var s = current();
      var n = s && s.notes[note];
      if (!n) return;
      var v = parseInt(durationInput.value, 10);
      if (isNaN(v)) v = 4;
      n.duration = Math.max(1, Math.min(SGM.MAX_FRAMES, v));
      commit();
    });

    addNote.addEventListener('click', function () {
      var s = current();
      if (!s || s.notes.length >= SGM.MAX_NOTES) return;
      var last = s.notes[s.notes.length - 1];
      s.notes.push({
        pitch: last ? last.pitch : 72,
        duration: last ? last.duration : 4
      });
      note = s.notes.length - 1;
      commit();
    });

    delNote.addEventListener('click', function () {
      var s = current();
      if (!s || !s.notes.length) return;
      s.notes.splice(note, 1);
      if (note >= s.notes.length) note = s.notes.length - 1;
      if (note < 0) note = 0;
      commit();
    });

    playButton.addEventListener('click', function () {
      var s = current();
      if (!s || !s.notes.length) return;
      SGM.unlockSound();
      if (!SGM.playSound(s)) {
        status.classList.add('error');
        status.textContent = 'No sound: this browser will not play audio.';
        return;
      }
      status.classList.remove('error');
      status.textContent = 'Playing ' + s.name + ': ' + s.notes.length + ' notes.';
    });

    refresh();

    return { render: refresh };
  };
})(window.SGM);
