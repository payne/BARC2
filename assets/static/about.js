// About page: "Hide inactive goals and objectives" switch (on by default).
// Hides li.inactive in the strategy lists; a list left empty shows its .status-empty note.
(function () {
  'use strict';
  var toggle = document.getElementById('hide-inactive');
  var box = document.getElementById('strategy');
  if (!toggle || !box) return;

  function apply() {
    box.querySelectorAll('.goal-list, .objectives').forEach(function (list) {
      var shown = 0;
      list.querySelectorAll('li').forEach(function (li) {
        var hide = toggle.checked && li.classList.contains('inactive');
        li.hidden = hide;
        if (!hide) shown++;
      });
      var empty = list.parentNode.querySelector('.status-empty');
      if (empty) empty.hidden = shown > 0;
      list.hidden = shown === 0;
    });
  }
  toggle.checked = true;  // default on, even if the browser restored an earlier state
  toggle.addEventListener('change', apply);
  apply();
})();
