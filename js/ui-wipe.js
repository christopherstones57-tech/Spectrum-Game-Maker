/* Wipe panel: throws the game and all its blocks away, leaving an empty slate. */
(function (SGM) {
  'use strict';

  SGM.createWipePanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'WIPE GAME'));
    head.appendChild(SGM.el('p', null,
      'Wipes the game and all its blocks, leaving an empty game to build again: every block but ' +
      'the empty cell is deleted, the rooms are blanked of blocks and bad guys, and the bad guys, ' +
      'sounds, settings and game name go back to how the app starts.'));
    root.appendChild(head);

    var summary = SGM.el('p', 'hint');
    root.appendChild(summary);

    var buttons = SGM.el('div', 'btn-row');
    var wipeButton = SGM.el('button', 'btn danger', 'Wipe game and all its blocks');
    buttons.appendChild(wipeButton);
    root.appendChild(buttons);

    var status = SGM.el('div', 'status');
    root.appendChild(status);

    function describe() {
      var p = app.project;
      summary.textContent = 'Now: ' + p.name + ' - ' + p.blocks.length + ' block' +
        (p.blocks.length === 1 ? '' : 's') + ', ' + p.sprites.length + ' bad guy' +
        (p.sprites.length === 1 ? '' : 's') + ', ' + p.levels.length + ' room' +
        (p.levels.length === 1 ? '' : 's') + '.';
    }

    wipeButton.addEventListener('click', function () {
      if (!window.confirm('Wipe the game and all its blocks? This cannot be undone.')) return;
      SGM.store.clear();
      app.replaceProject(SGM.wipedProject());
      status.classList.remove('error');
      status.textContent = 'Wiped: the game and all its blocks are gone.';
      describe();
    });

    describe();

    return { render: describe };
  };
})(window.SGM);
