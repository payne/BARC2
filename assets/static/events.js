// BARC2 client-side helpers:
//  1. [data-next-meeting]  -> next date for a meeting rule from meetings.json
//  2. [data-events]        -> upcoming events from the Groups.io iCal feed (snapshot at /feed.ics)
(function () {
  'use strict';

  var dateFmt = { weekday: 'long', month: 'long', day: 'numeric' };

  // ---- Next meeting -------------------------------------------------------
  function nthWeekday(year, month, nth, weekday) {
    var d = new Date(year, month, 1);
    var offset = (weekday - d.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + (nth - 1) * 7);
  }

  function nextMeeting(rule) {
    var now = new Date();
    for (var i = 0; i < 24; i++) {
      var y = now.getFullYear(), m = now.getMonth() + i;
      var d = nthWeekday(y, m, rule.nth, rule.weekday);
      var month = d.getMonth() + 1;
      if (rule.skip_months && rule.skip_months.indexOf(month) !== -1) continue;
      if (rule.months && rule.months.indexOf(month) === -1) continue;
      d.setHours(rule.hour || 0, rule.minute || 0);
      if (d > now) return d;
    }
    return null;
  }

  document.querySelectorAll('[data-next-meeting]').forEach(function (el) {
    try {
      var d = nextMeeting(JSON.parse(el.getAttribute('data-next-meeting')));
      if (d) el.textContent = d.toLocaleDateString(undefined, dateFmt);
    } catch (e) { /* keep the static schedule text */ }
  });

  // ---- Events from iCal ---------------------------------------------------
  var lists = document.querySelectorAll('[data-events]');
  if (!lists.length) return;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fail(msg) {
    lists.forEach(function (ul) { ul.innerHTML = '<li class="muted">' + esc(msg) + '</li>'; });
  }

  function parse(text) {
    // Work around malformed times in the Groups.io feed (same fix as the original site).
    var cleaned = text.replace(/T::/g, 'T000000');
    var comp = new ICAL.Component(ICAL.parse(cleaned));
    comp.getAllSubcomponents('vtimezone').forEach(function (tz) {
      try { ICAL.TimezoneService.register(new ICAL.Timezone(tz)); } catch (e) {}
    });
    var horizon = new Date(); horizon.setDate(horizon.getDate() + 120);
    var icalHorizon = ICAL.Time.fromJSDate(horizon);
    var out = [];
    comp.getAllSubcomponents('vevent').forEach(function (ve) {
      try {
        var ev = new ICAL.Event(ve);
        var base = {
          summary: (ev.summary || 'Untitled event').replace('[BellevueARC]', '').trim(),
          location: ev.location || '',
          url: ve.getFirstPropertyValue('url') || '',
          allDay: ev.startDate.isDate,
          recurring: ev.isRecurring()
        };
        if (ev.isRecurring()) {
          var it = ev.iterator(), t, n = 0;
          while ((t = it.next()) && t.compare(icalHorizon) <= 0 && n++ < 500) {
            out.push(Object.assign({ start: t.toJSDate() }, base));
          }
        } else {
          out.push(Object.assign({ start: ev.startDate.toJSDate() }, base));
        }
      } catch (e) { console.warn('Skipping unreadable event:', e.message); }
    });
    return out.sort(function (a, b) { return a.start - b.start; });
  }

  function render(ul, events) {
    var days = +ul.dataset.days || 30, limit = +ul.dataset.limit || 10;
    var withRecurring = ul.dataset.recurring === 'yes';
    var now = new Date(), start = new Date(now); start.setHours(0, 0, 0, 0);
    var end = new Date(start); end.setDate(end.getDate() + days);
    var shown = events.filter(function (e) {
      if (!withRecurring && e.recurring) return false;
      var cutoff = e.allDay ? start : now;
      return e.start >= cutoff && e.start < end;
    }).slice(0, limit);
    if (!shown.length) { ul.innerHTML = '<li class="muted">' + esc(ul.dataset.empty) + '</li>'; return; }
    ul.innerHTML = shown.map(function (e) {
      var mon = e.start.toLocaleDateString(undefined, { month: 'short' });
      var wd = e.start.toLocaleDateString(undefined, { weekday: 'short' });
      var time = e.allDay ? 'All day' : e.start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      var title = e.url ? '<a href="' + esc(e.url) + '">' + esc(e.summary) + '</a>' : esc(e.summary);
      return '<li class="event' + (e.recurring ? ' recurring' : '') + '">' +
        '<time class="date" datetime="' + e.start.toISOString() + '"><span>' + esc(mon) + '</span><strong>' +
        e.start.getDate() + '</strong><span>' + esc(wd) + '</span></time>' +
        '<div><h3>' + title + '</h3><p>' + esc(time) + (e.location ? ' · ' + esc(e.location) : '') + '</p></div></li>';
    }).join('');
  }

  function start() {
    if (typeof ICAL === 'undefined') return fail('Events unavailable. Please check back later.');
    fetch(window.BARC.ics)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var events = parse(text);
        lists.forEach(function (ul) { render(ul, events); });
      })
      .catch(function (err) {
        console.error('Calendar error:', err);
        fail('Events unavailable. Please check back later.');
      });
  }

  // ical.js is loaded with defer before this script, so it is ready here.
  start();
})();
