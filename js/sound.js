/* The beeper: a square-wave oscillator that plays a sound's pattern of note
   pitches and durations, as the Spectrum's single speaker would. */
(function (SGM) {
  'use strict';

  var NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FRAME = 1 / 50;          /* the Spectrum runs at 50 frames a second */
  var VOLUME = 0.16;

  var audioCtx = null;
  var voice = null;

  SGM.noteName = function (pitch) {
    var p = Math.max(0, Math.round(pitch));
    return NOTE_NAMES[p % 12] + (Math.floor(p / 12) - 1);
  };

  SGM.noteFrequency = function (pitch) {
    return 440 * Math.pow(2, (pitch - 69) / 12);
  };

  function audio() {
    if (audioCtx) return audioCtx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (err) { audioCtx = null; }
    return audioCtx;
  }

  /* Call from a tap or key press so iOS lets the sound out. */
  SGM.unlockSound = function () {
    var ac = audio();
    if (ac && ac.state === 'suspended' && ac.resume) {
      try { ac.resume(); } catch (err) { /* ignore */ }
    }
  };

  SGM.stopSound = function () {
    if (!voice) return;
    try { voice.stop(); } catch (err) { /* ignore */ }
    voice = null;
  };

  /* One square wave, each note its own pitch for its own duration. A short
     fade at both ends of every note keeps the speaker from clicking. */
  SGM.playSound = function (sound) {
    if (!sound || !sound.notes || !sound.notes.length) return false;
    var ac = audio();
    if (!ac) return false;
    SGM.unlockSound();
    SGM.stopSound();

    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'square';
    osc.connect(gain);
    gain.connect(ac.destination);

    var start = ac.currentTime + 0.02;
    var t = start;
    gain.gain.setValueAtTime(0, start);
    sound.notes.forEach(function (note) {
      var length = Math.max(1, note.duration) * FRAME;
      var end = t + length;
      osc.frequency.setValueAtTime(SGM.noteFrequency(note.pitch), t);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(VOLUME, t + 0.004);
      gain.gain.setValueAtTime(VOLUME, Math.max(t + 0.004, end - 0.006));
      gain.gain.linearRampToValueAtTime(0, end);
      t = end;
    });

    osc.start(start);
    osc.stop(t + 0.03);
    voice = osc;
    osc.onended = function () { if (voice === osc) voice = null; };
    return true;
  };

  /* A short, quiet blip under every button press, so a tap always answers. */
  var BEEP_PITCH = 1046.5;
  var BEEP_VOLUME = 0.05;
  var BEEP_LENGTH = 0.03;
  var lastPointerBeep = 0;

  SGM.playBeep = function () {
    var ac = audio();
    if (!ac) return false;
    SGM.unlockSound();
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = 'square';
    osc.frequency.value = BEEP_PITCH;
    osc.connect(gain);
    gain.connect(ac.destination);
    var t = ac.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(BEEP_VOLUME, t + 0.002);
    gain.gain.setValueAtTime(BEEP_VOLUME, t + BEEP_LENGTH - 0.004);
    gain.gain.linearRampToValueAtTime(0, t + BEEP_LENGTH);
    osc.start(t);
    osc.stop(t + BEEP_LENGTH + 0.01);
    osc.onended = function () {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch (err) { /* ignore */ }
    };
    return true;
  };

  function buttonFrom(target) {
    var el = target;
    while (el && el !== document) {
      if (el.tagName === 'BUTTON') return el;
      el = el.parentNode;
    }
    return null;
  }

  /* A press beeps on pointerdown; a click that follows right after it is the
     same press, so it keeps quiet, while a keyboard-activated button beeps. */
  document.addEventListener('pointerdown', function (event) {
    var button = buttonFrom(event.target);
    if (!button || button.disabled) return;
    lastPointerBeep = Date.now();
    SGM.playBeep();
  }, true);

  document.addEventListener('click', function (event) {
    var button = buttonFrom(event.target);
    if (!button || button.disabled) return;
    if (Date.now() - lastPointerBeep < 600) return;
    SGM.playBeep();
  }, true);

  SGM.soundByKey = function (project, key) {
    var sounds = (project && project.sounds) || [];
    for (var i = 0; i < sounds.length; i++) {
      if (sounds[i].key === key) return sounds[i];
    }
    return null;
  };

  SGM.playSoundKey = function (project, key) {
    var sound = SGM.soundByKey(project, key);
    return sound ? SGM.playSound(sound) : false;
  };
})(window.SGM);
