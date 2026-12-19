// Announcement cards (news.json): show each only from its start-displaying date through its
// display-until date (YYYY-MM-DD, inclusive, visitor's local time). Checked here rather than at
// build time so a card expires on its date even if the site isn't rebuilt.
// A [data-announcements] container left with no cards is hidden, or shows its
// data-announcements-empty text instead.
(function () {
  'use strict';
  var d = new Date();
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var today = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  var iso = /^\d{4}-\d{2}-\d{2}$/;

  document.querySelectorAll('.announcement').forEach(function (card) {
    var start = card.getAttribute('data-start-displaying');
    var until = card.getAttribute('data-display-until');
    var hide = (start && iso.test(start) && today < start) || (until && iso.test(until) && today > until);
    card.hidden = !!hide;
  });

  document.querySelectorAll('[data-announcements]').forEach(function (box) {
    var cards = box.querySelectorAll('.announcement');
    var shown = Array.prototype.some.call(cards, function (c) { return !c.hidden; });
    if (shown) return;
    var msg = box.getAttribute('data-announcements-empty');
    if (msg) {
      var p = document.createElement('p');
      p.className = 'muted';
      p.textContent = msg;
      box.appendChild(p);
    } else {
      box.hidden = true;
    }
  });
})();
