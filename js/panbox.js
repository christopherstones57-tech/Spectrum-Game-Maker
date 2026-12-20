/* A viewing box for a drawing larger than its frame: a horizontal and a
   vertical scroll bar, both drawn large enough to drag with a thumb, with
   the thumbs following the view as it scrolls. */
(function (SGM) {
  'use strict';

  SGM.createPanBox = function () {
    var box = SGM.el('div', 'pan');
    var view = SGM.el('div', 'pan-view');
    var barH = SGM.el('div', 'pan-bar pan-h');
    var thumbH = SGM.el('div', 'pan-thumb');
    var barV = SGM.el('div', 'pan-bar pan-v');
    var thumbV = SGM.el('div', 'pan-thumb');

    barH.appendChild(thumbH);
    barV.appendChild(thumbV);
    box.appendChild(view);
    box.appendChild(barH);
    box.appendChild(barV);

    function place(horizontal, bar, thumb) {
      var track = horizontal ? bar.clientWidth : bar.clientHeight;
      var shown = horizontal ? view.clientWidth : view.clientHeight;
      var total = horizontal ? view.scrollWidth : view.scrollHeight;
      var scroll = horizontal ? view.scrollLeft : view.scrollTop;
      var max = Math.max(0, total - shown);

      if (max <= 0 || track <= 0) {
        thumb.classList.add('full');
        if (horizontal) {
          thumb.style.width = track + 'px';
          thumb.style.left = '0px';
        } else {
          thumb.style.height = track + 'px';
          thumb.style.top = '0px';
        }
        return;
      }

      thumb.classList.remove('full');
      var len = Math.max(44, Math.round(track * shown / total));
      if (len > track) len = track;
      var pos = Math.round((track - len) * (scroll / max));
      if (horizontal) {
        thumb.style.width = len + 'px';
        thumb.style.left = pos + 'px';
      } else {
        thumb.style.height = len + 'px';
        thumb.style.top = pos + 'px';
      }
    }

    function update() {
      place(true, barH, thumbH);
      place(false, barV, thumbV);
    }

    /* Drag a thumb to scroll, or press the bare track to jump there. */
    function bindBar(bar, thumb, horizontal) {
      var drag = null;

      function jumpTo(event) {
        var rect = bar.getBoundingClientRect();
        var track = horizontal ? rect.width : rect.height;
        var len = horizontal ? thumb.offsetWidth : thumb.offsetHeight;
        var at = horizontal
          ? event.clientX - rect.left - len / 2
          : event.clientY - rect.top - len / 2;
        var span = Math.max(1, track - len);
        var ratio = Math.max(0, Math.min(1, at / span));
        if (horizontal) view.scrollLeft = ratio * (view.scrollWidth - view.clientWidth);
        else view.scrollTop = ratio * (view.scrollHeight - view.clientHeight);
      }

      bar.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        if (event.target === thumb) {
          drag = {
            start: horizontal ? event.clientX : event.clientY,
            scroll: horizontal ? view.scrollLeft : view.scrollTop,
            track: horizontal ? bar.clientWidth : bar.clientHeight,
            len: horizontal ? thumb.offsetWidth : thumb.offsetHeight
          };
        } else {
          jumpTo(event);
        }
        if (bar.setPointerCapture) bar.setPointerCapture(event.pointerId);
      });

      bar.addEventListener('pointermove', function (event) {
        if (!drag) return;
        event.preventDefault();
        var now = horizontal ? event.clientX : event.clientY;
        var span = Math.max(1, drag.track - drag.len);
        var max = horizontal
          ? view.scrollWidth - view.clientWidth
          : view.scrollHeight - view.clientHeight;
        var pos = drag.scroll + (now - drag.start) * max / span;
        if (horizontal) view.scrollLeft = pos;
        else view.scrollTop = pos;
      });

      function release() { drag = null; }
      bar.addEventListener('pointerup', release);
      bar.addEventListener('pointercancel', release);
    }

    bindBar(barH, thumbH, true);
    bindBar(barV, thumbV, false);

    view.addEventListener('scroll', update);

    return { box: box, view: view, update: update };
  };
})(window.SGM);
