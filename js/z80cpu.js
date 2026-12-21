/* A small Z80 emulator, used only to check that an exported .tap engine really
   runs: it executes the assembled binary in 48K of RAM and reports where it
   stopped. It covers the instructions the export engine uses, with the full
   flag rules for the arithmetic the engine relies on. */
(function (SGM) {
  'use strict';

  var C = 0x01, N = 0x02, PV = 0x04, H = 0x10, Z = 0x40, S = 0x80;

  function Cpu() {
    this.mem = new Uint8Array(65536);
    this.a = 0; this.f = 0;
    this.b = 0; this.c = 0; this.d = 0; this.e = 0;
    this.h = 0; this.l = 0;
    this.ix = 0; this.iy = 0; this.sp = 0xffff; this.pc = 0;
    this.im = 0;
    this.halts = 0;
    this.steps = 0;
    /* A function (port) giving the byte an IN reads, or null for 0xff. */
    this.input = null;
  }

  Cpu.prototype.rb = function (a) { return this.mem[a & 0xffff]; };
  Cpu.prototype.wb = function (a, v) { this.mem[a & 0xffff] = v & 0xff; };

  Cpu.prototype.getHL = function () { return (this.h << 8) | this.l; };
  Cpu.prototype.setHL = function (v) { this.h = (v >> 8) & 0xff; this.l = v & 0xff; };
  Cpu.prototype.setBC = function (v) { this.b = (v >> 8) & 0xff; this.c = v & 0xff; };
  Cpu.prototype.setDE = function (v) { this.d = (v >> 8) & 0xff; this.e = v & 0xff; };
  Cpu.prototype.getBC = function () { return (this.b << 8) | this.c; };
  Cpu.prototype.getDE = function () { return (this.d << 8) | this.e; };

  Cpu.prototype.readReg = function (index) {
    switch (index) {
      case 0: return this.b;
      case 1: return this.c;
      case 2: return this.d;
      case 3: return this.e;
      case 4: return this.h;
      case 5: return this.l;
      case 6: return this.rb(this.getHL());
      default: return this.a;
    }
  };

  Cpu.prototype.writeReg = function (index, value) {
    value &= 0xff;
    switch (index) {
      case 0: this.b = value; break;
      case 1: this.c = value; break;
      case 2: this.d = value; break;
      case 3: this.e = value; break;
      case 4: this.h = value; break;
      case 5: this.l = value; break;
      case 6: this.wb(this.getHL(), value); break;
      default: this.a = value; break;
    }
  };

  Cpu.prototype.flag = function (mask, on) {
    if (on) this.f |= mask; else this.f &= ~mask;
  };

  Cpu.prototype.sz = function (value) {
    this.flag(S, (value & 0x80) !== 0);
    this.flag(Z, (value & 0xff) === 0);
    this.flag(0x28, (value & 0x28) !== 0);
  };

  Cpu.prototype.add8 = function (value, carryIn) {
    var a = this.a;
    var carry = carryIn ? (this.f & C) : 0;
    var result = a + value + carry;
    var half = (a & 0x0f) + (value & 0x0f) + carry;
    this.flag(H, half > 0x0f);
    this.flag(PV, ((a ^ value ^ 0xff) & (a ^ result) & 0x80) !== 0);
    this.flag(N, false);
    this.flag(C, result > 0xff);
    this.a = result & 0xff;
    this.sz(this.a);
  };

  Cpu.prototype.sub8 = function (value, carryIn) {
    var a = this.a;
    var carry = carryIn ? (this.f & C) : 0;
    var result = a - value - carry;
    this.flag(H, ((a & 0x0f) - (value & 0x0f) - carry) < 0);
    this.flag(PV, ((a ^ value) & (a ^ result) & 0x80) !== 0);
    this.flag(N, true);
    this.flag(C, result < 0);
    this.a = result & 0xff;
    this.sz(this.a);
  };

  Cpu.prototype.logic = function (value, kind) {
    var result;
    if (kind === 0) result = this.a & value;
    else if (kind === 1) result = this.a ^ value;
    else result = this.a | value;
    this.a = result & 0xff;
    this.flag(H, kind === 0);
    this.flag(C, false);
    this.flag(N, false);
    this.flag(PV, this.parity(this.a));
    this.sz(this.a);
  };

  Cpu.prototype.parity = function (value) {
    var bits = 0;
    for (var i = 0; i < 8; i++) if (value & (1 << i)) bits++;
    return (bits % 2) === 0;
  };

  Cpu.prototype.cond = function (code) {
    switch (code) {
      case 0: return (this.f & Z) === 0;
      case 1: return (this.f & Z) !== 0;
      case 2: return (this.f & C) === 0;
      case 3: return (this.f & C) !== 0;
      case 4: return (this.f & PV) === 0;
      case 5: return (this.f & PV) !== 0;
      case 6: return (this.f & S) === 0;
      default: return (this.f & S) !== 0;
    }
  };

  Cpu.prototype.push16 = function (value) {
    this.sp = (this.sp - 1) & 0xffff;
    this.wb(this.sp, (value >> 8) & 0xff);
    this.sp = (this.sp - 1) & 0xffff;
    this.wb(this.sp, value & 0xff);
  };

  Cpu.prototype.pop16 = function () {
    var low = this.rb(this.sp);
    this.sp = (this.sp + 1) & 0xffff;
    var high = this.rb(this.sp);
    this.sp = (this.sp + 1) & 0xffff;
    return (high << 8) | low;
  };

  Cpu.prototype.step = function () {
    var opcode = this.rb(this.pc);
    this.pc = (this.pc + 1) & 0xffff;
    this.steps++;

    if (opcode >= 0x40 && opcode <= 0x7f) {
      if (opcode === 0x76) {
        this.halts++;
        return;
      }
      this.writeReg((opcode >> 3) & 7, this.readReg(opcode & 7));
      return;
    }

    if (opcode >= 0x80 && opcode <= 0xbf) {
      var group = (opcode >> 3) & 7;
      var operand = this.readReg(opcode & 7);
      if (group === 0) this.add8(operand, false);
      else if (group === 1) this.add8(operand, true);
      else if (group === 2) this.sub8(operand, false);
      else if (group === 3) this.sub8(operand, true);
      else if (group === 4) this.logic(operand, 0);
      else if (group === 5) this.logic(operand, 1);
      else if (group === 6) this.logic(operand, 2);
      else this.compare(operand);
      return;
    }

    if ((opcode & 0xc7) === 0x04) {
      var target = (opcode >> 3) & 7;
      var value = this.readReg(target);
      var result = (value + 1) & 0xff;
      this.writeReg(target, result);
      this.flag(H, (value & 0x0f) === 0x0f);
      this.flag(PV, value === 0x7f);
      this.flag(N, false);
      this.sz(result);
      return;
    }
    if ((opcode & 0xc7) === 0x05) {
      var target2 = (opcode >> 3) & 7;
      var before = this.readReg(target2);
      var after = (before - 1) & 0xff;
      this.writeReg(target2, after);
      this.flag(H, (before & 0x0f) === 0);
      this.flag(PV, before === 0x80);
      this.flag(N, true);
      this.sz(after);
      return;
    }
    if ((opcode & 0xc7) === 0x06) {
      var reg = (opcode >> 3) & 7;
      var immediate = this.rb(this.pc);
      this.pc = (this.pc + 1) & 0xffff;
      this.writeReg(reg, immediate);
      return;
    }

    switch (opcode) {
      case 0x00: return;
      case 0x02: this.wb(this.getBC(), this.a); return;
      case 0x0a: this.a = this.rb(this.getBC()); return;
      case 0x12: this.wb(this.getDE(), this.a); return;
      case 0x1a: this.a = this.rb(this.getDE()); return;

      case 0x01: this.setBC(this.imm16()); return;
      case 0x11: this.setDE(this.imm16()); return;
      case 0x21: this.setHL(this.imm16()); return;
      case 0x31: this.sp = this.imm16(); return;

      case 0x03: this.setBC((this.getBC() + 1) & 0xffff); return;
      case 0x13: this.setDE((this.getDE() + 1) & 0xffff); return;
      case 0x23: this.setHL((this.getHL() + 1) & 0xffff); return;
      case 0x33: this.sp = (this.sp + 1) & 0xffff; return;
      case 0x0b: this.setBC((this.getBC() - 1) & 0xffff); return;
      case 0x1b: this.setDE((this.getDE() - 1) & 0xffff); return;
      case 0x2b: this.setHL((this.getHL() - 1) & 0xffff); return;
      case 0x3b: this.sp = (this.sp - 1) & 0xffff; return;

      case 0x09: this.addHL(this.getBC()); return;
      case 0x19: this.addHL(this.getDE()); return;
      case 0x29: this.addHL(this.getHL()); return;
      case 0x39: this.addHL(this.sp); return;

      case 0x22: {
        var address22 = this.imm16();
        this.wb(address22, this.l);
        this.wb(address22 + 1, this.h);
        return;
      }
      case 0x2a: {
        var address2a = this.imm16();
        this.l = this.rb(address2a);
        this.h = this.rb(address2a + 1);
        return;
      }
      case 0x32: this.wb(this.imm16(), this.a); return;
      case 0x3a: this.a = this.rb(this.imm16()); return;

      case 0x07: {
        var carry7 = (this.a & 0x80) !== 0;
        this.a = ((this.a << 1) | (carry7 ? 1 : 0)) & 0xff;
        this.flag(C, carry7);
        this.flag(N, false);
        this.flag(H, false);
        return;
      }
      case 0x0f: {
        var carry0f = (this.a & 1) !== 0;
        this.a = ((this.a >> 1) | (carry0f ? 0x80 : 0)) & 0xff;
        this.flag(C, carry0f);
        this.flag(N, false);
        this.flag(H, false);
        return;
      }
      case 0x17: {
        var carry17 = (this.f & C) ? 1 : 0;
        var out17 = (this.a & 0x80) !== 0;
        this.a = ((this.a << 1) | carry17) & 0xff;
        this.flag(C, out17);
        this.flag(N, false);
        this.flag(H, false);
        return;
      }
      case 0x1f: {
        var carry1f = (this.f & C) ? 0x80 : 0;
        var out1f = (this.a & 1) !== 0;
        this.a = ((this.a >> 1) | carry1f) & 0xff;
        this.flag(C, out1f);
        this.flag(N, false);
        this.flag(H, false);
        return;
      }
      case 0x27: return;
      case 0x2f: this.a = (~this.a) & 0xff; this.flag(N, true); this.flag(H, true); return;
      case 0x37: this.flag(C, true); this.flag(N, false); this.flag(H, false); return;
      case 0x3f: this.flag(C, (this.f & C) === 0); this.flag(N, false); this.flag(H, false); return;

      case 0x76: this.halts++; return;
      case 0xf3: return;
      case 0xfb: return;

      case 0x10: {
        var offset = this.signed(this.rb(this.pc));
        this.pc = (this.pc + 1) & 0xffff;
        this.b = (this.b - 1) & 0xff;
        if (this.b !== 0) this.pc = (this.pc + offset) & 0xffff;
        return;
      }
      case 0x18: {
        var jump = this.signed(this.rb(this.pc));
        this.pc = (this.pc + 1) & 0xffff;
        this.pc = (this.pc + jump) & 0xffff;
        return;
      }

      case 0xc3: this.pc = this.imm16(); return;
      case 0xe9: this.pc = this.getHL(); return;
      case 0xeb: {
        var swap = this.d;
        this.d = this.h;
        this.h = swap;
        var swapLow = this.e;
        this.e = this.l;
        this.l = swapLow;
        return;
      }

      case 0xcd: {
        var callTarget = this.imm16();
        this.push16(this.pc);
        this.pc = callTarget;
        return;
      }
      case 0xc9: this.pc = this.pop16(); return;

      case 0xc5: this.push16(this.getBC()); return;
      case 0xd5: this.push16(this.getDE()); return;
      case 0xe5: this.push16(this.getHL()); return;
      case 0xf5: this.push16((this.a << 8) | this.f); return;
      case 0xc1: { var bc = this.pop16(); this.setBC(bc); return; }
      case 0xd1: { var de = this.pop16(); this.setDE(de); return; }
      case 0xe1: { var hl = this.pop16(); this.setHL(hl); return; }
      case 0xf1: {
        var af = this.pop16();
        this.a = (af >> 8) & 0xff;
        this.f = af & 0xff;
        return;
      }

      case 0xc6: this.add8(this.rb(this.pc), false); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xce: this.add8(this.rb(this.pc), true); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xd6: this.sub8(this.rb(this.pc), false); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xde: this.sub8(this.rb(this.pc), true); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xe6: this.logic(this.rb(this.pc), 0); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xee: this.logic(this.rb(this.pc), 1); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xf6: this.logic(this.rb(this.pc), 2); this.pc = (this.pc + 1) & 0xffff; return;
      case 0xfe: this.compare(this.rb(this.pc)); this.pc = (this.pc + 1) & 0xffff; return;

      case 0xdb: {
        var lowPort = this.rb(this.pc);
        this.pc = (this.pc + 1) & 0xffff;
        var port = ((this.a << 8) | lowPort) & 0xffff;
        this.a = this.input ? (this.input(port) & 0xff) : 0xff;
        return;
      }
      case 0xd3: this.pc = (this.pc + 1) & 0xffff; return;

      case 0xcb: {
        var cb = this.rb(this.pc);
        this.pc = (this.pc + 1) & 0xffff;
        this.doCB(cb);
        return;
      }
      case 0xed: {
        var ed = this.rb(this.pc);
        this.pc = (this.pc + 1) & 0xffff;
        this.doED(ed);
        return;
      }
      default:
        break;
    }

    if (opcode >= 0xc0 && opcode <= 0xff && (opcode & 7) === 0) {
      var code = (opcode >> 3) & 7;
      if (code <= 3) {
        if (this.cond(code)) this.pc = this.pop16();
        return;
      }
      if (opcode === 0xc0 || opcode === 0xc8 || opcode === 0xd0 || opcode === 0xd8) return;
    }

    if ((opcode & 0xc7) === 0xc2) {
      var cc = (opcode >> 3) & 7;
      var target3 = this.imm16();
      if (this.cond(cc)) this.pc = target3;
      return;
    }
    if ((opcode & 0xc7) === 0xc4) {
      var cc2 = (opcode >> 3) & 7;
      var target4 = this.imm16();
      if (this.cond(cc2)) {
        this.push16(this.pc);
        this.pc = target4;
      }
      return;
    }
    if ((opcode & 0xe7) === 0x20) {
      var offset2 = this.signed(this.rb(this.pc));
      this.pc = (this.pc + 1) & 0xffff;
      if (this.cond((opcode >> 3) & 3)) this.pc = (this.pc + offset2) & 0xffff;
      return;
    }
  };

  Cpu.prototype.compare = function (value) {
    var saved = this.a;
    this.sub8(value, false);
    this.a = saved;
    this.flag(0x28, (value & 0x28) !== 0);
  };

  Cpu.prototype.addHL = function (value) {
    var hl = this.getHL();
    var result = hl + value;
    this.flag(H, ((hl & 0x0fff) + (value & 0x0fff)) > 0x0fff);
    this.flag(C, result > 0xffff);
    this.flag(N, false);
    this.setHL(result & 0xffff);
  };

  Cpu.prototype.imm16 = function () {
    var low = this.rb(this.pc);
    var high = this.rb(this.pc + 1);
    this.pc = (this.pc + 2) & 0xffff;
    return (high << 8) | low;
  };

  Cpu.prototype.signed = function (value) {
    return value > 127 ? value - 256 : value;
  };

  Cpu.prototype.doCB = function (cb) {
    var reg = cb & 7;
    var value = this.readReg(reg);
    var bit = (cb >> 3) & 7;

    if (cb < 0x40) {
      var kind = (cb >> 3) & 7;
      var result = value;
      var carryOut = false;
      if (kind === 0) { carryOut = (value & 0x80) !== 0; result = ((value << 1) | (carryOut ? 1 : 0)) & 0xff; }
      else if (kind === 1) { carryOut = (value & 1) !== 0; result = (value >> 1) | (carryOut ? 0x80 : 0); }
      else if (kind === 2) { carryOut = (value & 0x80) !== 0; result = ((value << 1) | ((this.f & C) ? 1 : 0)) & 0xff; }
      else if (kind === 3) { carryOut = (value & 1) !== 0; result = (value >> 1) | ((this.f & C) ? 0x80 : 0); }
      else if (kind === 4) { carryOut = (value & 0x80) !== 0; result = (value << 1) & 0xff; }
      else if (kind === 5) { carryOut = (value & 1) !== 0; result = (value >> 1) | (value & 0x80); }
      else if (kind === 6) { result = ((value << 1) | 1) & 0xff; carryOut = (value & 0x80) !== 0; }
      else { result = value >> 1; carryOut = (value & 1) !== 0; }
      this.writeReg(reg, result);
      this.flag(C, carryOut);
      this.flag(N, false);
      this.flag(H, false);
      this.sz(result);
      return;
    }

    if (cb < 0x80) {
      this.flag(Z, (value & (1 << bit)) === 0);
      this.flag(H, true);
      this.flag(N, false);
      return;
    }
    if (cb < 0xc0) {
      this.writeReg(reg, value & ~(1 << bit));
      return;
    }
    this.writeReg(reg, value | (1 << bit));
  };

  Cpu.prototype.doED = function (ed) {
    switch (ed) {
      case 0xb0: {
        var value = this.rb(this.getHL());
        this.wb(this.getDE(), value);
        this.setHL((this.getHL() + 1) & 0xffff);
        this.setDE((this.getDE() + 1) & 0xffff);
        this.setBC((this.getBC() - 1) & 0xffff);
        if (this.getBC() !== 0) this.pc = (this.pc - 2) & 0xffff;
        return;
      }
      case 0xa0: {
        var single = this.rb(this.getHL());
        this.wb(this.getDE(), single);
        this.setHL((this.getHL() + 1) & 0xffff);
        this.setDE((this.getDE() + 1) & 0xffff);
        this.setBC((this.getBC() - 1) & 0xffff);
        return;
      }
      case 0x44: {
        var a = this.a;
        this.a = 0;
        this.sub8(a, false);
        return;
      }
      case 0x45: this.pc = this.pop16(); return;
      default: return;
    }
  };

  Cpu.prototype.run = function (budget, options) {
    var frames = 0;
    var limit = budget || 400000;
    var maxFrames = (options && options.frames) || 3;

    for (var i = 0; i < limit; i++) {
      if (this.pc < 0x4000) {
        return { ok: false, error: 'the engine jumped to ' + hex(this.pc), steps: this.steps, frames: frames };
      }
      this.step();
      if (this.halts > frames && frames < maxFrames) {
        frames = this.halts;
        if (frames >= maxFrames) {
          return { ok: true, steps: this.steps, frames: frames };
        }
      }
    }
    return {
      ok: false,
      error: 'the engine did not settle into its frame loop',
      steps: this.steps,
      frames: frames
    };
  };

  function hex(value) {
    var text = (value & 0xffff).toString(16).toUpperCase();
    while (text.length < 4) text = '0' + text;
    return '#' + text;
  }

  SGM.Z80Cpu = Cpu;

  /* The tape's BASIC loader has to read the way the ROM reads it: two lines, each
     whose length counts the carriage return that ends it, then the 0x80 0x00 that
     closes the program area. Returns what is wrong, or null when it is all right. */
  function loaderFault(project) {
    var tape = SGM.buildTap(project);
    var headerBlock = tape[0] | (tape[1] << 8);
    var at = 2 + headerBlock;
    var blockLength = tape[at] | (tape[at + 1] << 8);
    var start = at + 2 + 1;                       /* past the block's flag byte */
    var end = start + blockLength - 2;            /* and its checksum */
    if (end > tape.length) return 'the tape is cut short';

    var line = 0;
    var p = start;
    while (p < end && (tape[p] & 0x80) === 0) {
      line++;
      var length = tape[p + 2] | (tape[p + 3] << 8);
      if (length < 1) return 'loader line ' + line + ' has no length';
      var stop = p + 4 + length - 1;
      if (stop >= end || tape[stop] !== 0x0d) {
        return 'loader line ' + line + ' does not end where its length says';
      }
      p += 4 + length;
    }
    if (p !== end - 2 || tape[p] !== 0x80 || tape[p + 1] !== 0x00) {
      return 'the loader has no end of program marker';
    }
    return null;
  }

  /* Assemble the project's engine, run it, and report what happened. */
  SGM.tapSelfTest = function (project) {
    try {
      var fault = loaderFault(project);
      if (fault) {
        return { ok: false, error: fault, steps: 0, frames: 0, pixels: 0, size: 0 };
      }

      var binary = SGM.tapBinary(project);
      var cpu = new Cpu();
      for (var i = 0; i < binary.length; i++) cpu.mem[0x8000 + i] = binary[i];
      cpu.pc = 0x8000;
      cpu.sp = 0xff00;
      var result = cpu.run(600000, { frames: 3 });

      var drawn = 0;
      for (var p = 0x4000; p < 0x5800; p++) if (cpu.mem[p]) drawn++;

      return {
        ok: result.ok,
        error: result.error || null,
        steps: result.steps,
        frames: result.frames,
        pixels: drawn,
        size: binary.length
      };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err), steps: 0, frames: 0, pixels: 0, size: 0 };
    }
  };
})(window.SGM);
