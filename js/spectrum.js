/* ZX Spectrum screen model: 256x192 pixels, 32x24 cells of 8x8, one
   ink/paper/bright attribute per cell, exactly like the real machine. */
window.SGM = window.SGM || {};

(function (SGM) {
  'use strict';

  SGM.CELL = 8;
  SGM.COLS = 32;
  SGM.ROWS = 24;
  SGM.SCREEN_W = 256;
  SGM.SCREEN_H = 192;

  /* Normal 0-7 then bright 8-15, as the ULA draws them. */
  SGM.RGB = [
    [0, 0, 0], [0, 0, 205], [205, 0, 0], [205, 0, 205],
    [0, 205, 0], [0, 205, 205], [205, 205, 0], [205, 205, 205],
    [0, 0, 0], [0, 0, 255], [255, 0, 0], [255, 0, 255],
    [0, 255, 0], [0, 255, 255], [255, 255, 0], [255, 255, 255]
  ];

  SGM.COLOUR_NAMES = ['Black', 'Blue', 'Red', 'Magenta', 'Green', 'Cyan', 'Yellow', 'White'];

  SGM.cssColour = function (ink, bright) {
    var c = SGM.RGB[(bright ? 8 : 0) + (ink & 7)];
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  };

  SGM.inkIndex = function (attr) {
    return (attr.bright ? 8 : 0) + (attr.ink & 7);
  };

  SGM.paperIndex = function (attr) {
    return (attr.bright ? 8 : 0) + (attr.paper & 7);
  };

  /* Real attribute byte: FLASH BRIGHT PAPER(3) INK(3). */
  SGM.attributeByte = function (attr) {
    return ((attr.bright ? 0x40 : 0) | ((attr.paper & 7) << 3) | (attr.ink & 7)) & 0xff;
  };

  SGM.el = function (tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  };

  SGM.hex16 = function (value) {
    var text = (value & 0xffff).toString(16).toUpperCase();
    while (text.length < 4) text = '0' + text;
    return '#' + text;
  };

  SGM.blankRows = function () {
    var rows = [];
    for (var y = 0; y < 8; y++) rows.push('........');
    return rows;
  };

  SGM.rowsToBits = function (rows) {
    var bits = [];
    for (var y = 0; y < 8; y++) {
      var src = rows && rows[y] ? String(rows[y]) : '........';
      var row = new Uint8Array(8);
      for (var x = 0; x < 8; x++) row[x] = src.charAt(x) === '#' ? 1 : 0;
      bits.push(row);
    }
    return bits;
  };

  SGM.bitsToRows = function (bits) {
    var rows = [];
    for (var y = 0; y < 8; y++) {
      var line = '';
      for (var x = 0; x < 8; x++) line += bits[y][x] ? '#' : '.';
      rows.push(line);
    }
    return rows;
  };

  SGM.copyRows = function (rows) {
    var out = [];
    for (var y = 0; y < 8; y++) out.push(rows && rows[y] ? String(rows[y]) : '........');
    return out;
  };

  /* A pixel screen. Normally the 32-cell Spectrum display; the level editor
     asks for 64 or 96 cells so a wide room can be seen whole. */
  function Screen(widthCells) {
    var cols = widthCells || SGM.COLS;
    this.cols = cols;
    this.width = cols * 8;
    this.height = SGM.SCREEN_H;
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.className = 'spectrum-screen';
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(this.width, this.height);
    this.pixels = new Uint32Array(this.image.data.buffer);
    this.palette = [];
    for (var i = 0; i < SGM.RGB.length; i++) {
      var c = SGM.RGB[i];
      this.palette.push(((255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]) | 0);
    }
  }

  Screen.prototype.clear = function (colourIndex) {
    this.pixels.fill(this.palette[colourIndex || 0]);
  };

  Screen.prototype.plot = function (x, y, colourIndex) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.pixels[y * this.width + x] = this.palette[colourIndex];
  };

  Screen.prototype.drawBits = function (cellX, cellY, bits, inkIndex, paperIndex) {
    this.drawBitsAt(cellX * 8, cellY * 8, bits, inkIndex, paperIndex);
  };

  /* Draw one block with its top-left at a pixel position, clipping at the edges. */
  Screen.prototype.drawBitsAt = function (x0, y0, bits, inkIndex, paperIndex) {
    if (!bits) return;
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    var inkCol = this.palette[inkIndex];
    var paperCol = this.palette[paperIndex];
    for (var y = 0; y < 8; y++) {
      var sy = y0 + y;
      if (sy < 0 || sy >= this.height) continue;
      var row = bits[y];
      var base = sy * this.width;
      for (var x = 0; x < 8; x++) {
        var sx = x0 + x;
        if (sx < 0 || sx >= this.width) continue;
        this.pixels[base + sx] = row[x] ? inkCol : paperCol;
      }
    }
  };

  /* Sprites are transparent where the bit is 0. */
  Screen.prototype.drawSprite = function (px, py, bits, inkIndex) {
    if (!bits) return;
    px = Math.round(px);
    py = Math.round(py);
    var inkCol = this.palette[inkIndex];
    for (var y = 0; y < 8; y++) {
      var sy = py + y;
      if (sy < 0 || sy >= this.height) continue;
      var row = bits[y];
      var base = sy * this.width;
      for (var x = 0; x < 8; x++) {
        if (!row[x]) continue;
        var sx = px + x;
        if (sx < 0 || sx >= this.width) continue;
        this.pixels[base + sx] = inkCol;
      }
    }
  };

  Screen.prototype.present = function () {
    this.ctx.putImageData(this.image, 0, 0);
  };

  Screen.prototype.mount = function (parent) {
    if (this.canvas.parentNode !== parent) parent.appendChild(this.canvas);
    return this.canvas;
  };

  SGM.Screen = Screen;

  /* Draw an 8x8 pattern into any canvas, for thumbnails and the pixel editor. */
  SGM.drawRowsToCanvas = function (canvas, rows, inkCss, paperCss) {
    var ctx = canvas.getContext('2d');
    var bits = SGM.rowsToBits(rows);
    var w = canvas.width;
    var h = canvas.height;
    var sx = w / 8;
    var sy = h / 8;
    ctx.fillStyle = paperCss || '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = inkCss || '#fff';
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 8; x++) {
        if (!bits[y][x]) continue;
        ctx.fillRect(
          Math.floor(x * sx), Math.floor(y * sy),
          Math.ceil(sx), Math.ceil(sy)
        );
      }
    }
  };
})(window.SGM);
