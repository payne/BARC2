// About page: "Show inactive goals and objectives" switch (off by default).
// Hides li.inactive in the strategy lists, and the "Struck-through…" note, while it's off;
// a list left empty shows its .status-empty note.
(function () {
  'use strict';
  var toggle = document.getElementById('show-inactive');
  var box = document.getElementById('strategy');
  var note = document.getElementById('inactive-note');
  if (!toggle || !box) return;

  function apply() {
    if (note) note.hidden = !toggle.checked;  // only explains struck-through items when they are shown
    box.querySelectorAll('.goal-list, .objectives').forEach(function (list) {
      var shown = 0;
      list.querySelectorAll('li').forEach(function (li) {
        var hide = !toggle.checked && li.classList.contains('inactive');
        li.hidden = hide;
        if (!hide) shown++;
      });
      var empty = list.parentNode.querySelector('.status-empty');
      if (empty) empty.hidden = shown > 0;
      list.hidden = shown === 0;
    });
  }
  toggle.checked = false;  // default off (inactive hidden), even if the browser restored an earlier state
  toggle.addEventListener('change', apply);
  apply();
})();
