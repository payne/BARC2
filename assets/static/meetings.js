// Member meeting programs (databags/meetings.json):
//  [data-programs]       -> the next N member meetings, the next one always on top. Dates come from the
//                           member meeting rule; a member_programs entry in the same month supplies the topic
//                           (and its date, if the meeting was moved). Months without one show "To be determined".
//  [data-past-programs]  -> hides programs that haven't happened yet; shows the empty row if none are left.
(function () {
  'use strict';

  var dateFmt = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // "2027-03-18" -> local Date at midnight (new Date('YYYY-MM-DD') would be UTC and can land on the day before).
  function parseDate(s) {
    var p = String(s).split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }

  function isoDate(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function monthKey(d) { return d.getFullYear() * 12 + d.getMonth(); }

  function today() { var t = new Date(); t.setHours(0, 0, 0, 0); return t; }

  function nthWeekday(year, month, nth, weekday) {
    var d = new Date(year, month, 1);
    return new Date(year, month, 1 + (weekday - d.getDay() + 7) % 7 + (nth - 1) * 7);
  }

  function programCell(p, tbd) {
    if (!p) return tbd;
    var html = '<strong>' + esc(p.title || 'Program') + '</strong>';
    if (p.presenter) html += '<br><span class="muted">' + esc(p.presenter) + (p.presenter_title ? ', ' + esc(p.presenter_title) : '') + '</span>';
    if (p.description) html += '<details><summary class="small">Details</summary><p class="small">' + esc(p.description) + '</p></details>';
    return html;
  }

  // ---- Upcoming -----------------------------------------------------------
  var tbody = document.querySelector('[data-programs]');
  var dataEl = document.getElementById('program-data');
  if (tbody && dataEl) {
    try {
      var data = JSON.parse(dataEl.textContent);
      var rule = data.rule, count = +tbody.dataset.count || 12;
      var tplEl = document.getElementById('program-tbd');
      var tbd = tplEl ? tplEl.innerHTML : '<strong>To be determined</strong>';
      var byMonth = {};
      (data.programs || []).forEach(function (p) { byMonth[monthKey(parseDate(p.date))] = p; });

      var from = today(), rows = [], now = new Date();
      for (var i = 0; rows.length < count && i < 36; i++) {
        var d = nthWeekday(now.getFullYear(), now.getMonth() + i, rule.nth, rule.weekday);
        var month = d.getMonth() + 1;
        if (rule.skip_months && rule.skip_months.indexOf(month) !== -1) continue;
        if (rule.months && rule.months.indexOf(month) === -1) continue;
        var p = byMonth[monthKey(d)];
        if (p) d = parseDate(p.date);
        if (d < from) continue; // stays listed through the day of the meeting
        rows.push({ date: d, program: p });
      }

      tbody.innerHTML = rows.map(function (r, n) {
        return '<tr' + (n === 0 ? ' class="hl"' : '') + '><td class="num"><time datetime="' + isoDate(r.date) + '">' +
          esc(r.date.toLocaleDateString(undefined, dateFmt)) + '</time>' + (n === 0 ? '<br><span class="tag">Next</span>' : '') +
          '</td><td>' + programCell(r.program, tbd) + '</td></tr>';
      }).join('');
    } catch (e) { console.error('Programs error:', e); }
  }

  // ---- Wide view: click the table (or Enter/Space) to span the page; click again or Esc to go back ----
  var table = document.querySelector('[data-programs-table]');
  var cols = document.getElementById('calendar-cols');
  if (table && cols) {
    var setWide = function (on) {
      cols.classList.toggle('programs-wide', on);
      table.setAttribute('aria-expanded', on ? 'true' : 'false');
      table.querySelectorAll('details').forEach(function (d) { d.open = on; });
      if (on) table.scrollIntoView({ block: 'nearest' });
    };
    var isWide = function () { return cols.classList.contains('programs-wide'); };
    table.addEventListener('click', function (e) {
      if (e.target.closest('a, summary')) return; // links and Details keep working
      setWide(!isWide());
    });
    table.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === table) { e.preventDefault(); setWide(!isWide()); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isWide()) setWide(false);
    });
  }

  // ---- Past ---------------------------------------------------------------
  var past = document.querySelector('[data-past-programs]');
  if (past) {
    var any = false, t = today();
    past.querySelectorAll('tr[data-date]').forEach(function (tr) {
      var d = parseDate(tr.dataset.date);
      var isPast = d < t;
      tr.hidden = !isPast;
      if (isPast) {
        any = true;
        var cell = tr.querySelector('td');
        if (cell) cell.textContent = d.toLocaleDateString(undefined, dateFmt);
      }
    });
    var empty = past.querySelector('tr.empty');
    if (empty) empty.hidden = any;
  }
})();
