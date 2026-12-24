/* Tape test panel: runs the assembled Z80 program in the app's own emulator. */
(function (SGM) {
  'use strict';

  SGM.createTapePanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'TAPE TEST'));
    head.appendChild(SGM.el('p', null,
      'Runs the assembled Z80 program in the app\'s own emulator, so the tape can be checked ' +
      'without leaving the editor. O and P walk, Q and A climb, SPACE jumps and X fires, ' +
      'and a wired or Bluetooth joypad does the same.'));
    root.appendChild(head);

    var tv = SGM.el('div', 'tv');
    root.appendChild(tv);

    var screen = new SGM.Screen();
    screen.mount(tv);

    var controls = SGM.el('div', 'btn-row tape-buttons');
    var runButton = SGM.el('button', 'btn accent', 'Run');
    var stopButton = SGM.el('button', 'btn', 'Stop');
    var restartButton = SGM.el('button', 'btn cyan', 'Restart');
    controls.appendChild(runButton);
    controls.appendChild(stopButton);
    controls.appendChild(restartButton);
    root.appendChild(controls);

    var status = SGM.el('div', 'status tape-status');
    root.appendChild(status);

    var padHint = SGM.el('div', 'hint gamepad-hint');
    root.appendChild(padHint);
    SGM.gamepadHint(padHint,
      'Wired or Bluetooth joypad: left stick or D-pad walks and climbs, A jumps, X fires.',
      function (name) {
        return name + ' connected — left stick or D-pad walks and climbs, A jumps, X fires.';
      });

    var cpu = null;
    var roomAddr = -1;
    var fault = null;
    var running = false;
    var raf = null;
    var lastTs = 0;
    var frameDebt = 0;
    var active = false;
    var keys = { left: false, right: false, jump: false, up: false, down: false, fire: false };
    var padKeys = { left: false, right: false, jump: false, up: false, down: false, fire: false };

    /* The Spectrum reads its keys as bits of the 0xFE port, one half-row at a
       time: O is bit 1 of 0xDF, P is bit 0 of 0xDF, SPACE is bit 0 of 0x7F,
       Q is bit 0 of 0xFB, A is bit 0 of 0xFD and X is bit 2 of 0xFE. */
    function readPort(port) {
      var high = (port >> 8) & 0xff;
      var bits = 0x1f;
      if ((high & 0x20) === 0) {
        if (keys.left || padKeys.left) bits &= ~0x02;
        if (keys.right || padKeys.right) bits &= ~0x01;
      }
      if ((high & 0x80) === 0) {
        if (keys.jump || padKeys.jump) bits &= ~0x01;
      }
      if ((high & 0x04) === 0) {
        if (keys.up || padKeys.up) bits &= ~0x01;
      }
      if ((high & 0x02) === 0) {
        if (keys.down || padKeys.down) bits &= ~0x01;
      }
      if ((high & 0x01) === 0) {
        if (keys.fire || padKeys.fire) bits &= ~0x04;
      }
      return bits | 0xe0;
    }

    /* The emulated Spectrum screen: 6144 bytes of bitmap in the machine's
       interleaved order and 768 attributes, drawn into the 256x192 frame. */
    function drawScreen() {
      if (!cpu) {
        screen.clear(0);
        screen.present();
        return;
      }
      var mem = cpu.mem;
      var pixels = screen.pixels;
      var palette = screen.palette;
      for (var row = 0; row < 24; row++) {
        for (var col = 0; col < 32; col++) {
          var attr = mem[0x5800 + row * 32 + col];
          var bright = (attr & 0x40) ? 8 : 0;
          var ink = palette[bright + (attr & 7)];
          var paper = palette[bright + ((attr >> 3) & 7)];
          var base = 0x4000 + (row >> 3) * 2048 + (row & 7) * 32 + col;
          for (var r = 0; r < 8; r++) {
            var byte = mem[base + r * 256];
            var y = (row * 8 + r) * 256 + col * 8;
            for (var x = 0; x < 8; x++) {
              pixels[y + x] = (byte & (0x80 >> x)) ? ink : paper;
            }
          }
        }
      }
      screen.present();
    }

    function updateStatus() {
      if (fault) {
        status.classList.add('error');
        status.textContent = fault;
        return;
      }
      status.classList.remove('error');
      if (!cpu) {
        status.textContent = 'No program.';
        return;
      }
      var room = roomAddr >= 0 ? cpu.mem[roomAddr] + 1 : 1;
      var line = 'FRAMES ' + cpu.halts + '   ROOM ' + room + '   PC ' + SGM.hex16(cpu.pc);
      if (!running) line += '   STOPPED';
      status.textContent = line;
    }

    /* Run the CPU up to its next frame: the engine halts once per frame. */
    function runToHalt() {
      if (!cpu) return false;
      var target = cpu.halts + 1;
      var guard = 0;
      while (cpu.halts < target) {
        if (guard++ > 600000) {
          fault = 'the program did not reach its frame loop';
          return false;
        }
        if (cpu.pc < 0x4000) {
          fault = 'the program jumped to ' + SGM.hex16(cpu.pc);
          return false;
        }
        cpu.step();
      }
      return true;
    }

    function stopLoop() {
      running = false;
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    }

    function clearKeys() {
      keys.left = false;
      keys.right = false;
      keys.jump = false;
      keys.up = false;
      keys.down = false;
      keys.fire = false;
      padKeys.left = false;
      padKeys.right = false;
      padKeys.jump = false;
      padKeys.up = false;
      padKeys.down = false;
      padKeys.fire = false;
    }

    function pollPad() {
      var pad = SGM.gamepadInput();
      padKeys.left = pad.left;
      padKeys.right = pad.right;
      padKeys.jump = pad.jump;
      padKeys.up = pad.up;
      padKeys.down = pad.down;
      padKeys.fire = pad.fire;
    }

    /* Build the program from the project as it is now, put it in a fresh CPU
       and run its start-up so the first room is on the screen. */
    function reset() {
      stopLoop();
      fault = null;
      clearKeys();
      cpu = null;
      roomAddr = -1;
      try {
        var program = SGM.tapProgram(app.project);
        cpu = new SGM.Z80Cpu();
        for (var i = 0; i < program.binary.length; i++) {
          cpu.mem[program.start + i] = program.binary[i];
        }
        cpu.pc = program.start;
        cpu.sp = 0xff00;
        cpu.input = readPort;
        if (program.labels && program.labels.proom !== undefined) roomAddr = program.labels.proom;
        runToHalt();
      } catch (err) {
        cpu = null;
        fault = 'Could not build the tape: ' + (err && err.message ? err.message : err);
      }
      drawScreen();
      updateStatus();
    }

    function startLoop() {
      if (!cpu || fault) return;
      running = true;
      lastTs = 0;
      frameDebt = 0;
      if (!raf) raf = requestAnimationFrame(tick);
      updateStatus();
    }

    /* Fifty Spectrum frames a second, however fast the screen refreshes. */
    function tick(ts) {
      raf = null;
      if (!running) return;
      pollPad();
      if (!lastTs) lastTs = ts;
      var elapsed = (ts - lastTs) / 1000;
      lastTs = ts;
      if (elapsed < 0) elapsed = 0;
      if (elapsed > 0.25) elapsed = 0.25;
      frameDebt += elapsed * 50;

      var count = 0;
      while (frameDebt >= 1 && count < 4) {
        if (!runToHalt()) {
          running = false;
          break;
        }
        frameDebt -= 1;
        count++;
      }
      if (frameDebt > 4) frameDebt = 0;

      drawScreen();
      updateStatus();
      if (running) raf = requestAnimationFrame(tick);
    }

    runButton.addEventListener('click', function () {
      if (!cpu || fault) reset();
      startLoop();
    });

    stopButton.addEventListener('click', function () {
      stopLoop();
      updateStatus();
    });

    restartButton.addEventListener('click', function () {
      reset();
      startLoop();
    });

    window.addEventListener('keydown', function (event) {
      if (!active) return;
      var k = event.key;
      if (k === 'o' || k === 'O') {
        keys.left = true;
        event.preventDefault();
      } else if (k === 'p' || k === 'P') {
        keys.right = true;
        event.preventDefault();
      } else if (k === ' ' || k === 'Spacebar') {
        keys.jump = true;
        event.preventDefault();
      } else if (k === 'q' || k === 'Q') {
        keys.up = true;
        event.preventDefault();
      } else if (k === 'a' || k === 'A') {
        keys.down = true;
        event.preventDefault();
      } else if (k === 'x' || k === 'X') {
        keys.fire = true;
        event.preventDefault();
      }
    });

    window.addEventListener('keyup', function (event) {
      if (!active) return;
      var k = event.key;
      if (k === 'o' || k === 'O') keys.left = false;
      else if (k === 'p' || k === 'P') keys.right = false;
      else if (k === ' ' || k === 'Spacebar') keys.jump = false;
      else if (k === 'q' || k === 'Q') keys.up = false;
      else if (k === 'a' || k === 'A') keys.down = false;
      else if (k === 'x' || k === 'X') keys.fire = false;
    });

    return {
      render: function () {
        active = root.classList.contains('active');
        if (!active) return;
        reset();
      },
      stop: function () {
        active = false;
        stopLoop();
        clearKeys();
      }
    };
  };
})(window.SGM);
