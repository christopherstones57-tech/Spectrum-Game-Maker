/* A small Z80 assembler: enough of the instruction set to build the export
   engine. Two passes, fixed-size instructions, labels and simple expressions. */
(function (SGM) {
  'use strict';

  var REG8 = { b: 0, c: 1, d: 2, e: 3, h: 4, l: 5, '(hl)': 6, a: 7 };
  var REG16 = { bc: 0, de: 1, hl: 2, sp: 3 };
  var COND = { nz: 0, z: 1, nc: 2, c: 3, po: 4, pe: 5, p: 6, m: 7 };

  function strip(line) {
    var cut = line.indexOf(';');
    if (cut >= 0) line = line.slice(0, cut);
    return line.trim();
  }

  function parseOperand(text) {
    var t = text.trim();
    var lower = t.toLowerCase();

    if (lower === 'a' || lower === 'b' || lower === 'c' || lower === 'd' ||
        lower === 'e' || lower === 'h' || lower === 'l' || lower === '(hl)' ||
        lower === 'bc' || lower === 'de' || lower === 'hl' || lower === 'sp' ||
        lower === 'af' || lower === '(bc)' || lower === '(de)' || lower === '(sp)') {
      return { kind: 'reg', name: lower };
    }
    if (lower === '(c)') return { kind: 'reg', name: '(c)' };
    if (COND.hasOwnProperty(lower)) return { kind: 'cond', name: lower };

    var mem = t.match(/^\((.+)\)$/);
    if (mem) return { kind: 'mem', expr: mem[1] };

    return { kind: 'expr', expr: t };
  }

  function evalExpr(text, labels, sizing) {
    var t = String(text).trim();
    if (t.charAt(0) === "'" && t.length >= 3) return t.charCodeAt(1);

    var total = 0;
    var sign = 1;
    var rest = t.replace(/\s+/g, '');
    var guard = 0;
    while (rest.length && guard++ < 20) {
      var op = rest.charAt(0);
      if (op === '+') { sign = 1; rest = rest.slice(1); continue; }
      if (op === '-') { sign = -1; rest = rest.slice(1); continue; }
      if (op === '*') { sign = 2; rest = rest.slice(1); continue; }

      var match = rest.match(/^(0x[0-9a-fA-F]+|[0-9]+|[A-Za-z_.][A-Za-z0-9_.]*)/);
      if (!match) break;
      var token = match[0];
      rest = rest.slice(token.length);

      var value;
      if (/^0x/i.test(token)) value = parseInt(token.slice(2), 16);
      else if (/^[0-9]/.test(token)) value = parseInt(token, 10);
      else if (labels.hasOwnProperty(token)) value = labels[token];
      else if (labels.hasOwnProperty(token.toLowerCase())) value = labels[token.toLowerCase()];
      else if (sizing) value = 0;
      else throw new Error('Unknown label: ' + token);

      if (sign === -1) total -= value;
      else if (sign === 2) total *= value;
      else total += value;
      sign = 1;
    }
    return total;
  }

  function parseLine(raw) {
    var line = strip(raw);
    if (!line) return null;
    var label = null;
    var labelMatch = line.match(/^([A-Za-z_.][A-Za-z0-9_.]*):\s*(.*)$/);
    if (labelMatch) {
      label = labelMatch[1];
      line = labelMatch[2].trim();
    }
    if (!line) return { label: label, mnemonic: null, ops: [] };

    var space = line.search(/\s/);
    var mnemonic = (space < 0 ? line : line.slice(0, space)).toLowerCase();
    var rest = space < 0 ? '' : line.slice(space).trim();

    var ops = [];
    if (rest) {
      var depth = 0;
      var current = '';
      for (var i = 0; i < rest.length; i++) {
        var ch = rest.charAt(i);
        if (ch === '(') depth++;
        if (ch === ')') depth--;
        if (ch === ',' && depth === 0) {
          ops.push(parseOperand(current));
          current = '';
        } else {
          current += ch;
        }
      }
      if (current.trim()) ops.push(parseOperand(current));
    }
    return { label: label, mnemonic: mnemonic, ops: ops };
  }

  /* Encode one instruction. `pc` is its own address; labels are resolved. */
  function encode(item, pc, labels, sizing) {
    var m = item.mnemonic;
    var o = item.ops;
    var out = [];
    var v;

    function num(index) {
      var operand = o[index];
      if (!operand) throw new Error('Missing operand for ' + m);
      return evalExpr(operand.expr !== undefined ? operand.expr : operand.name, labels, sizing);
    }
    function reg(index) {
      var name = o[index] && o[index].name;
      if (!REG8.hasOwnProperty(name)) throw new Error('Bad register for ' + m);
      return REG8[name];
    }
    function rr(index) {
      var name = o[index] && o[index].name;
      if (!REG16.hasOwnProperty(name)) throw new Error('Bad register pair for ' + m);
      return REG16[name];
    }
    /* only push and pop take af; it uses the same code as sp */
    function pair(index) {
      var name = o[index] && o[index].name;
      if (name === 'af') return 3;
      if (!REG16.hasOwnProperty(name)) throw new Error('Bad register pair for ' + m);
      return REG16[name];
    }
    function cc(index) {
      var name = o[index] && o[index].name;
      if (!COND.hasOwnProperty(name)) throw new Error('Bad condition for ' + m);
      return COND[name];
    }

    switch (m) {
      case 'nop': return [0x00];
      case 'im': {
        var mode = num(0) & 3;
        return [0xed, mode === 0 ? 0x46 : mode === 1 ? 0x56 : 0x5e];
      }
      case 'halt': return [0x76];
      case 'di': return [0xf3];
      case 'ei': return [0xfb];
      case 'exx': return [0xd9];
      case 'ldir': return [0xed, 0xb0];
      case 'ldi': return [0xed, 0xa0];
      case 'rrca': return [0x0f];
      case 'rlca': return [0x07];
      case 'cpl': return [0x2f];
      case 'scf': return [0x37];
      case 'neg': return [0xed, 0x44];
      case 'ccf': return [0x3f];
      case 'or':
        if (o.length === 2) return [0xb0 | reg(1)];
        if (o[0] && o[0].kind === 'reg') return [0xb0 | reg(0)];
        return [0xf6, num(0) & 0xff];
      case 'and':
        if (o[0] && o[0].kind === 'reg') return [0xa0 | reg(0)];
        return [0xe6, num(0) & 0xff];
      case 'xor':
        if (o[0] && o[0].kind === 'reg') return [0xa8 | reg(0)];
        return [0xee, num(0) & 0xff];
      case 'srl': return [0xcb, 0x38 | reg(0)];
      case 'sla': return [0xcb, 0x20 | reg(0)];
      case 'bit': return [0xcb, 0x40 | ((num(0) & 7) << 3) | reg(1)];
      case 'ret': return o.length ? [0xc0 | (cc(0) << 3)] : [0xc9];
      case 'ex': return [0xeb];
      case 'in':
        if (o[1] && o[1].name === '(c)') return [0xed, 0x78];
        return [0xdb, num(1) & 0xff];
      case 'out':
        if (o[0] && o[0].name === '(c)') return [0xed, 0x41];
        return [0xd3, num(0) & 0xff];
      case 'push': return [0xc5 | (pair(0) << 4)];
      case 'pop': return [0xc1 | (pair(0) << 4)];
      case 'inc':
        if (o[0] && REG16.hasOwnProperty(o[0].name)) return [0x03 | (rr(0) << 4)];
        return [0x04 | (reg(0) << 3)];
      case 'dec':
        if (o[0] && REG16.hasOwnProperty(o[0].name)) return [0x0b | (rr(0) << 4)];
        return [0x05 | (reg(0) << 3)];
      case 'call':
        if (o.length === 2) return [0xc4 | (cc(0) << 3), num(1) & 0xff, (num(1) >> 8) & 0xff];
        v = num(0);
        return [0xcd, v & 0xff, (v >> 8) & 0xff];
      case 'jp':
        if (o.length === 1 && o[0].kind === 'mem') return [0xe9];
        if (o.length === 2) return [0xc2 | (cc(0) << 3), num(1) & 0xff, (num(1) >> 8) & 0xff];
        v = num(0);
        return [0xc3, v & 0xff, (v >> 8) & 0xff];
      case 'jr': {
        var target = o.length === 2 ? num(1) : num(0);
        var disp = target - (pc + 2);
        if (!sizing && (disp < -128 || disp > 127)) {
          throw new Error('JR out of range at ' + pc + ' to ' +
            (o.length === 2 ? (o[1].expr !== undefined ? o[1].expr : o[1].name)
                            : (o[0].expr !== undefined ? o[0].expr : o[0].name)) +
            ' (' + disp + ')');
        }
        var code = o.length === 2 ? 0x20 | (cc(0) << 3) : 0x18;
        return [code, disp & 0xff];
      }
      case 'djnz': {
        v = num(0);
        var d = v - (pc + 2);
        if (!sizing && (d < -128 || d > 127)) throw new Error('DJNZ out of range at ' + pc);
        return [0x10, d & 0xff];
      }
      case 'add':
        if (o[1] && REG16.hasOwnProperty(o[1].name)) return [0x09 | (rr(1) << 4)];
        if (o[1] && o[1].kind === 'expr') return [0xc6, num(1) & 0xff];
        if (o[0] && o[0].kind === 'expr') return [0xc6, num(0) & 0xff];
        return [0x80 | reg(1)];
      case 'adc':
        if (o[1] && REG8.hasOwnProperty(o[1].name)) return [0x88 | reg(1)];
        if (o[1] && o[1].kind === 'expr') return [0xce, num(1) & 0xff];
        if (o[0] && o[0].kind === 'expr') return [0xce, num(0) & 0xff];
        return [0x88 | reg(1)];
      case 'sub':
        if (o[0].kind === 'expr') return [0xd6, num(0) & 0xff];
        return [0x90 | reg(0)];
      case 'cp':
        if (o[0].kind === 'expr') return [0xfe, num(0) & 0xff];
        return [0xb8 | reg(0)];
      case 'ld': {
        var dst = o[0];
        var src = o[1];
        if (dst.name === 'sp' && src && src.name === 'hl') return [0xf9];
        if (REG16.hasOwnProperty(dst.name) && src && src.kind === 'expr') {
          v = num(1);
          return [0x01 | (REG16[dst.name] << 4), v & 0xff, (v >> 8) & 0xff];
        }
        if (dst.name === 'a' && src && src.kind === 'mem') {
          v = evalExpr(src.expr, labels, sizing);
          return [0x3a, v & 0xff, (v >> 8) & 0xff];
        }
        if (dst.kind === 'mem' && src && src.name === 'a') {
          v = evalExpr(dst.expr, labels, sizing);
          return [0x32, v & 0xff, (v >> 8) & 0xff];
        }
        if (dst.name === 'hl' && src && src.kind === 'mem') {
          v = evalExpr(src.expr, labels, sizing);
          return [0x2a, v & 0xff, (v >> 8) & 0xff];
        }
        if (dst.kind === 'mem' && src && src.name === 'hl') {
          v = evalExpr(dst.expr, labels, sizing);
          return [0x22, v & 0xff, (v >> 8) & 0xff];
        }
        if (dst.name === 'a' && src && src.name === '(bc)') return [0x0a];
        if (dst.name === 'a' && src && src.name === '(de)') return [0x1a];
        if (dst.name === '(bc)' && src && src.name === 'a') return [0x02];
        if (dst.name === '(de)' && src && src.name === 'a') return [0x12];
        if (REG8.hasOwnProperty(dst.name) && REG8.hasOwnProperty(src && src.name)) {
          return [0x40 | (REG8[dst.name] << 3) | REG8[src.name]];
        }
        if (REG8.hasOwnProperty(dst.name) && src && src.kind === 'expr') {
          return [0x06 | (REG8[dst.name] << 3), num(1) & 0xff];
        }
        throw new Error('Unsupported ld form: ' + JSON.stringify(o));
      }
      default:
        throw new Error('Unknown instruction: ' + m);
    }
  }

  SGM.assemble = function (source, origin) {
    var lines = source.split('\n').map(parseLine).filter(Boolean);
    var labels = {};
    var pc = origin || 0;
    var i;

    /* pass 1: addresses of labels, and the size of each instruction */
    for (i = 0; i < lines.length; i++) {
      var item = lines[i];
      if (item.label) labels[item.label] = pc;
      if (!item.mnemonic) continue;
      if (item.mnemonic === 'org') {
        pc = evalExpr(item.ops[0].expr, labels, true);
        continue;
      }
      if (item.mnemonic === 'defb') {
        pc += item.ops.length;
        continue;
      }
      if (item.mnemonic === 'defw') {
        pc += item.ops.length * 2;
        continue;
      }
      if (item.mnemonic === 'defs') {
        pc += evalExpr(item.ops[0].expr, labels, true);
        continue;
      }
      pc += encode(item, pc, labels, true).length;
    }

    var bytes = [];
    pc = origin || 0;
    for (i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line.mnemonic) continue;
      if (line.mnemonic === 'org') {
        pc = evalExpr(line.ops[0].expr, labels, false);
        continue;
      }
      if (line.mnemonic === 'defb') {
        line.ops.forEach(function (operand) {
          bytes.push(evalExpr(operand.expr !== undefined ? operand.expr : operand.name, labels, false) & 0xff);
          pc++;
        });
        continue;
      }
      if (line.mnemonic === 'defw') {
        line.ops.forEach(function (operand) {
          var value = evalExpr(operand.expr !== undefined ? operand.expr : operand.name, labels, false);
          bytes.push(value & 0xff, (value >> 8) & 0xff);
          pc += 2;
        });
        continue;
      }
      if (line.mnemonic === 'defs') {
        var count = evalExpr(line.ops[0].expr, labels, false);
        for (var s = 0; s < count; s++) bytes.push(0);
        pc += count;
        continue;
      }
      var encoded = encode(line, pc, labels, false);
      for (var k = 0; k < encoded.length; k++) bytes.push(encoded[k] & 0xff);
      pc += encoded.length;
    }

    return { bytes: bytes, labels: labels };
  };
})(window.SGM);
