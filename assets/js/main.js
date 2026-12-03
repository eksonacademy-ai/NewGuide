(function () {
  'use strict';
  // Preloader: shown once per session, hidden when the page has loaded (never shorter than 700 ms,
  // never longer than 3 s). A CSS failsafe also hides it if scripts are blocked.
  var pl = document.getElementById('preloader');
  if (pl) {
    var plDone = false;
    var plStart = window.__plStart || Date.now();
    var plHide = function () {
      if (plDone) return;
      plDone = true;
      setTimeout(function () {
        pl.classList.add('pl-done');
        setTimeout(function () { if (pl.parentNode) pl.parentNode.removeChild(pl); }, 700);
      }, Math.max(0, 700 - (Date.now() - plStart)));
    };
    if (document.readyState === 'complete') plHide();
    else window.addEventListener('load', plHide);
    setTimeout(plHide, 3000);
  }

  // Days left until Dynamics 365 Guides end of support
  var el = document.getElementById('days-left');
  if (el) {
    var days = Math.ceil((new Date(2026, 11, 31, 23, 59, 59) - new Date()) / 86400000);
    el.textContent = days > 1 ? '(' + days + ' days left)' : days === 1 ? '(1 day left)' : '(support has ended)';
  }
  // Mobile menu and dropdowns
  var mb = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (mb && nav) mb.addEventListener('click', function () { var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
  Array.prototype.forEach.call(document.querySelectorAll('.dd > button'), function (b) {
    b.addEventListener('click', function () { b.parentNode.classList.toggle('open'); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') Array.prototype.forEach.call(document.querySelectorAll('.dd.open'), function (d) { d.classList.remove('open'); }); });
  // Pricing seat calculator
  var seats = document.getElementById('seats');
  if (seats) seats.addEventListener('input', function () {
    var n = Math.max(1, Math.min(999, parseInt(seats.value, 10) || 1));
    Array.prototype.forEach.call(document.querySelectorAll('.plan[data-price]'), function (p) {
      p.querySelector('.total').textContent = '$' + (n * Number(p.getAttribute('data-price'))).toLocaleString('en-US');
      p.querySelector('.n').textContent = n;
    });
  });
  // Header shadow and reading progress bar.
  var header = document.querySelector('.site-header');
  var bar = document.createElement('div');
  bar.className = 'progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
  function onScroll() {
    var y = window.pageYOffset || document.documentElement.scrollTop;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(y / max, 1) : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  // Reveal on scroll for key blocks only.
  var targets = document.querySelectorAll('.iblock, .dblock, .pbig');
  if ('IntersectionObserver' in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.1 });
    targets.forEach(function (t) { io.observe(t); });
  } else { Array.prototype.forEach.call(targets, function (t) { t.classList.add('in'); }); }

  // Contact form. If data-endpoint is set (Web3Forms) the inquiry is sent by email to every
  // recipient. Web3Forms binds one access key to one mailbox; the key in data-access-keys is bound to
  // Cs@guideshift.ltd. (More recipients: list one extra key per mailbox, comma separated.) Otherwise it opens an email draft.
  var RECIPIENTS = ['Cs@guideshift.ltd'];
  var KEY_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  var form = document.getElementById('demo-form');
  if (!form) return;
  var msg = document.getElementById('form-msg');
  var btn = form.querySelector('button[type="submit"]');
  function show(text, isError) {
    msg.hidden = false;
    msg.textContent = text;
    msg.className = 'form-msg' + (isError ? ' error' : '');
  }
  var LABELS = { name: 'Name', company: 'Company', email: 'Work email', role: 'Role', phone: 'Phone', d365: 'Uses Dynamics 365 Guides', guides: 'Number of guides', devices: 'Devices in use', country: 'Country or region', type: 'Business type', site: 'Website', message: 'Details' };
  var KEYS = Array.prototype.map.call(form.elements, function (el) { return el.name; }).filter(function (n, i, a) { return n && n !== 'website' && a.indexOf(n) === i; });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (form.elements['website'] && form.elements['website'].value) { form.reset(); return; }
    var data = {};
    KEYS.forEach(function (k) { data[k] = form.elements[k].value.trim(); });
    var subject = (form.getAttribute('data-subject') || 'GuideShift inquiry') + ' - ' + data.company;
    var endpoint = form.getAttribute('data-endpoint');
    if (endpoint) {
      var base = { subject: subject, from_name: data.name, replyto: data.email };
      KEYS.forEach(function (k) { base[k] = data[k]; });
      var keys = (form.getAttribute('data-access-keys') || form.getAttribute('data-access-key') || '')
        .split(',').map(function (k) { return k.trim(); }).filter(function (k) { return KEY_RE.test(k); });
      if (!keys.length) keys = [''];
      function send(key) {
        var payload = {};
        Object.keys(base).forEach(function (k) { payload[k] = base[k]; });
        if (key) payload.access_key = key;
        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(payload),
          credentials: 'omit',
          referrerPolicy: 'no-referrer'
        }).then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok || d.success === false) throw new Error(d.message || ('Server replied ' + r.status));
            return true;
          });
        });
      }
      btn.disabled = true;
      var failures = [];
      Promise.all(keys.map(function (k) {
        return send(k).then(function () { return true; }, function (err) { failures.push(err); return false; });
      })).then(function (results) {
        if (results.some(Boolean)) {
          form.reset();
          show('Thank you. Your inquiry has been sent and our team will contact you shortly.');
        } else {
          var err = failures[0];
          var why = (err && err.message === 'Failed to fetch') ? 'connection blocked by the browser or network' : (err && err.message) || 'unknown error';
          show('Sorry, we could not send your inquiry (' + why + '). Please email us at ' + RECIPIENTS.join(' or ') + '.', true);
        }
      }).then(function () { btn.disabled = false; });
      return;
    }
    var f = function (k) { return data[k] || '-'; };
    var lines = KEYS.map(function (k) { return (LABELS[k] || k) + ': ' + (data[k] || '-'); });
    window.location.href = 'mailto:' + RECIPIENTS.join(',') + '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\r\n'));
    show('Your email app should open with your details. If it does not, please write to ' + RECIPIENTS.join(' or ') + '.');
  });
})();
