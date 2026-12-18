// Search and expand/collapse for the build log on the About page.
(function () {
  var input = document.getElementById('log-search');
  if (!input) return;
  var entries = Array.prototype.slice.call(document.querySelectorAll('.log-entry'));
  var count = document.getElementById('log-count');
  var none = document.getElementById('log-none');

  function filter() {
    var terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    entries.forEach(function (el) {
      var text = el.getAttribute('data-search');
      var hit = terms.every(function (t) { return text.indexOf(t) !== -1; });
      el.hidden = !hit;
      if (hit) shown++;
      if (terms.length) el.open = hit;
    });
    count.textContent = terms.length ? shown + ' of ' + entries.length + ' entries' : '';
    none.hidden = shown !== 0;
  }

  input.addEventListener('input', filter);
  document.querySelectorAll('[data-log-toggle]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('data-log-toggle') === 'open';
      entries.forEach(function (el) { if (!el.hidden) el.open = open; });
    });
  });
  if (location.hash === '#site-log' && entries[0]) entries[0].open = true;
})();
