/* Saves panel: work in progress kept on this device, named and loaded back. */
(function (SGM) {
  'use strict';

  var KEY = 'spectrum-game-maker.saves.v1';

  function readSaves() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      return Object.prototype.toString.call(list) === '[object Array]' ? list : [];
    } catch (err) {
      return [];
    }
  }

  function writeSaves(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return true;
    } catch (err) {
      return false;
    }
  }

  SGM.createSavesPanel = function (root, app) {
    root.innerHTML = '';

    var head = SGM.el('div', 'panel-head');
    head.appendChild(SGM.el('h2', null, 'SAVED WORK'));
    head.appendChild(SGM.el('p', null,
      'Keep work in progress on this device: name the game as it stands and save the whole of it, ' +
      'then load it back later. Changes are still kept on every edit, so loading a save never ' +
      'loses what you are doing unless you save over it.'));
    root.appendChild(head);

    var row = SGM.el('div', 'sub-row');
    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 28;
    nameInput.placeholder = 'Work in progress name';
    row.appendChild(nameInput);
    var saveButton = SGM.el('button', 'btn accent', 'Save work in progress');
    row.appendChild(saveButton);
    root.appendChild(row);

    var listHost = SGM.el('div', 'report');
    root.appendChild(listHost);

    var status = SGM.el('div', 'status');
    root.appendChild(status);

    function say(text, isError) {
      status.textContent = text;
      status.classList.toggle('error', !!isError);
    }

    function when(at) {
      var d = new Date(at);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString() + ' ' + d.toLocaleTimeString();
    }

    function drawList() {
      var saves = readSaves();
      listHost.innerHTML = '';

      var top = SGM.el('div', 'report-row total');
      top.appendChild(SGM.el('span', 'label', 'Saved work'));
      top.appendChild(SGM.el('span', 'value', saves.length
        ? saves.length + (saves.length === 1 ? ' save' : ' saves')
        : 'none yet'));
      listHost.appendChild(top);

      if (!saves.length) {
        var none = SGM.el('div', 'report-row');
        none.appendChild(SGM.el('span', 'label', 'Nothing saved yet'));
        none.appendChild(SGM.el('span', 'value', 'Name it and tap Save'));
        listHost.appendChild(none);
        return;
      }

      saves.forEach(function (save, i) {
        var line = SGM.el('div', 'report-row save-row');
        var label = SGM.el('span', 'label', (save.name || 'Untitled') +
          (save.at ? ' - ' + when(save.at) : ''));
        line.appendChild(label);

        var buttons = SGM.el('span', 'save-buttons');
        var loadButton = SGM.el('button', 'btn cyan', 'Load');
        var delButton = SGM.el('button', 'btn danger', 'Delete');
        buttons.appendChild(loadButton);
        buttons.appendChild(delButton);
        line.appendChild(buttons);
        listHost.appendChild(line);

        loadButton.addEventListener('click', function () {
          var list = readSaves();
          var found = list[i];
          if (!found || !found.project) return;
          app.replaceProject(SGM.normalise(found.project));
          say('Loaded ' + (found.name || 'the save') + '.');
        });

        delButton.addEventListener('click', function () {
          var list = readSaves();
          list.splice(i, 1);
          if (writeSaves(list)) {
            drawList();
            say('Deleted.');
          } else {
            say('Could not delete: the browser refused storage.', true);
          }
        });
      });
    }

    saveButton.addEventListener('click', function () {
      var name = nameInput.value.trim() || app.project.name || 'Work in progress';
      var list = readSaves();
      list.push({ name: name, at: Date.now(), project: app.project });
      if (!writeSaves(list)) {
        say('Could not save: the browser storage is full.', true);
        return;
      }
      nameInput.value = '';
      drawList();
      say('Saved ' + name + '.');
    });

    drawList();

    return { render: drawList };
  };
})(window.SGM);
