// Activities page: "Show unplanned activities" toggle and click-to-open details dialog.
(function () {
  var toggle = document.getElementById('show-unplanned');
  var cards = document.querySelectorAll('.activity');
  var empty = document.querySelector('.activities-empty');
  var dialog = document.querySelector('.activity-dialog');
  if (!cards.length) return;

  function applyFilter() {
    var shown = 0;
    cards.forEach(function (card) {
      var hide = card.classList.contains('unplanned') && !(toggle && toggle.checked);
      card.hidden = hide;
      if (!hide) shown++;
    });
    if (empty) empty.hidden = shown > 0;
  }
  if (toggle) { toggle.checked = false; toggle.addEventListener('change', applyFilter); }
  applyFilter();

  function open(card) {
    if (!dialog || !dialog.showModal) return;
    var body = dialog.querySelector('.activity-dialog-body');
    body.innerHTML = '';
    var copy = card.cloneNode(true);
    copy.querySelectorAll('[hidden]').forEach(function (el) { el.hidden = false; });
    var h = copy.querySelector('h2');
    if (h) { h.id = 'activity-dialog-title'; h.className = ''; }
    while (copy.firstChild) body.appendChild(copy.firstChild);
    dialog.showModal();
  }
  cards.forEach(function (card) {
    card.addEventListener('click', function (e) { if (!e.target.closest('a')) open(card); });
    card.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); open(card); }
    });
  });
  if (dialog) dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
})();
