// BARC2: mobile menu, offline support (service worker), "site updated" popup and full reload.
(function () {
  'use strict';
  var cfg = window.BARC || {};

  // ---- Mobile menu (hamburger) ------------------------------------------
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.documentElement.classList.toggle('nav-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setOpen(false); toggle.focus(); }
    });
    window.matchMedia('(min-width: 1024px)').addEventListener('change', function () { setOpen(false); });
  }

  // ---- Tables: label each cell with its column heading so phones can show rows as cards
  document.querySelectorAll('.table-wrap').forEach(function (wrap) {
    var heads = Array.prototype.map.call(wrap.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    if (!heads.length) return;
    wrap.querySelectorAll('tbody tr').forEach(function (tr) {
      Array.prototype.forEach.call(tr.children, function (td, i) {
        td.setAttribute('data-label', heads[i] || '');
        if (!td.textContent.trim() && !td.querySelector('img')) td.classList.add('is-empty');
      });
    });
    wrap.classList.add('stacked');
  });

  // ---- Full reload (About page button) ------------------------------------
  // Removes the offline copy (service worker + caches + local storage) and loads everything fresh.
  function fullReload(status) {
    if (status) status.textContent = 'Clearing the saved copy…';
    var jobs = [];
    if ('serviceWorker' in navigator) {
      jobs.push(navigator.serviceWorker.getRegistrations().then(function (regs) {
        return Promise.all(regs.map(function (r) { return r.unregister(); }));
      }));
    }
    if (window.caches) {
      jobs.push(caches.keys().then(function (keys) {
        return Promise.all(keys.map(function (k) { return caches.delete(k); }));
      }));
    }
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* ignore */ }
    Promise.all(jobs).catch(function () {}).then(function () { location.reload(); });
  }
  document.querySelectorAll('[data-full-reload]').forEach(function (btn) {
    btn.addEventListener('click', function () { fullReload(document.getElementById('reload-status')); });
  });

  // ---- Service worker + update popup -------------------------------------
  if (!('serviceWorker' in navigator) || !cfg.sw || location.protocol === 'file:') return;

  var reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloading) location.reload();
  });

  function showUpdate(worker) {
    if (document.querySelector('.update-toast')) return;
    var box = document.createElement('div');
    box.className = 'update-toast';
    box.setAttribute('role', 'status');
    box.innerHTML = '<span>The BARC website has been updated.</span>' +
      '<button type="button" class="btn btn-accent btn-small" data-act="reload">Reload</button>' +
      '<button type="button" class="update-close" data-act="close" aria-label="Dismiss">×</button>';
    box.addEventListener('click', function (e) {
      var act = e.target.getAttribute('data-act');
      if (act === 'reload') { reloading = true; worker.postMessage('skipWaiting'); }
      if (act === 'close') box.remove();
    });
    document.body.appendChild(box);
  }

  function watch(worker) {
    worker.addEventListener('statechange', function () {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) showUpdate(worker);
    });
  }

  navigator.serviceWorker.register(cfg.sw).then(function (reg) {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdate(reg.waiting);
    if (reg.installing) watch(reg.installing);
    reg.addEventListener('updatefound', function () { watch(reg.installing); });
    // Look for a new version when the page comes back into view, and hourly.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') reg.update().catch(function () {});
    });
    setInterval(function () { reg.update().catch(function () {}); }, 60 * 60 * 1000);
  }).catch(function (err) { console.warn('BARC: service worker not registered', err); });
})();
