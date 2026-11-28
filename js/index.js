// Home page index: sections | items | preview, ranger-style.
// Mouse: hovering an item previews it, clicking opens it.
// Keys (while the index is on screen): j/k or ↓/↑ move, h/l or ←/→ switch
// section, 1-4 jump to a section, g/G first/last, Enter opens, t cycles the
// writing topic filter (Esc clears it). Topics dim the posts that don't
// match rather than hiding them, so the list keeps its shape.
(function () {
  var finder = document.querySelector('.finder');
  if (!finder) return;

  var tabs = Array.prototype.slice.call(finder.querySelectorAll('.dir[role=tab]'));
  var lists = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
  var preview = finder.querySelector('.preview');
  var stPath = finder.querySelector('.st-path');
  var fhDir = finder.querySelector('.fh-dir');
  var cur = 0;                                  // current section
  var sel = lists.map(function () { return 0; }); // selected item per section
  var visible = false;
  var topics = (finder.getAttribute('data-topics') || '').split(' ').filter(Boolean);
  var topic = null;                               // active writing topic
  var W = lists.findIndex(function (l) { return l.id === 'writing'; });

  function matches(s, it) {
    if (s !== W || !topic) return true;
    return (' ' + it.getAttribute('data-tags') + ' ').indexOf(' ' + topic + ' ') >= 0;
  }

  function items(s) { return lists[s].querySelectorAll('.item'); }

  function render(opts) {
    opts = opts || {};
    tabs.forEach(function (t, i) {
      var on = i === cur;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      lists[i].hidden = !on;
    });
    var its = items(cur);
    var n = its.length;
    sel[cur] = Math.max(0, Math.min(sel[cur], n - 1));
    Array.prototype.forEach.call(its, function (it, i) { it.classList.toggle('sel', i === sel[cur]); });
    Array.prototype.forEach.call(items(W), function (it) {
      it.classList.toggle('dim', !matches(W, it));
      Array.prototype.forEach.call(it.querySelectorAll('.t'), function (t) { t.classList.toggle('hit', !!topic && t.textContent === topic); });
    });
    var it = its[sel[cur]];
    preview.innerHTML = it.querySelector('.pv').innerHTML;
    var name = lists[cur].id;
    var dir = name + (cur === W && topic ? '/' + topic : '');
    finder.setAttribute('data-sec', name);
    fhDir.textContent = dir;
    stPath.textContent = '~/alxk/' + dir + '/' + it.getAttribute('data-slug');
    if (opts.scroll) it.scrollIntoView({ block: 'nearest' });
    if (opts.hash) history.replaceState(null, '', '#' + dir);
  }

  function section(i, opts) {
    cur = (i + tabs.length) % tabs.length;
    render(Object.assign({ hash: true }, opts));
  }

  // step through the rows that match the topic filter, if any
  function move(d) {
    var its = items(cur), n = its.length, step = d > 0 ? 1 : -1, left = Math.abs(d);
    var j = sel[cur];
    while (left > 0) {
      var k = j + step;
      while (k >= 0 && k < n && !matches(cur, its[k])) k += step;
      if (k < 0 || k >= n) break;
      j = k; left--;
    }
    sel[cur] = j;
    render({ scroll: true });
    // if a row has keyboard focus, keep focus on the selected row so Enter matches
    var a = document.activeElement;
    if (a && a.classList.contains('it') && finder.contains(a)) items(cur)[sel[cur]].querySelector('.it').focus();
  }

  function open() {
    var a = items(cur)[sel[cur]].querySelector('a.it');
    if (a) a.click();
  }

  function setTopic(t) {
    topic = t && t !== topic ? t : null;
    cur = W;
    var its = items(W);
    if (topic && !matches(W, its[sel[W]])) {
      for (var i = 0; i < its.length; i++) if (matches(W, its[i])) { sel[W] = i; break; }
    }
    render({ hash: true });
  }
  // clicking a topic name (in a post's date line, in the preview or inline on
  // phones) filters by it; clicking the active one again clears it
  finder.addEventListener('click', function (e) {
    var b = e.target.closest('[data-tag]');
    if (b && finder.contains(b)) { e.preventDefault(); setTopic(b.getAttribute('data-tag')); }
  });

  tabs.forEach(function (t, i) {
    // choosing writing/ itself means "all writing": it clears any topic
    t.addEventListener('click', function (e) { e.preventDefault(); if (i === W) topic = null; section(i); t.focus(); });
  });

  lists.forEach(function (l, s) {
    Array.prototype.forEach.call(items(s), function (it, i) {
      it.addEventListener('mouseenter', function () {
        if (sel[s] !== i) { sel[s] = i; render(); }
      });
      var a = it.querySelector('.it');
      a.addEventListener('focus', function () { sel[s] = i; render(); });
    });
  });

  // only steal keys while the index is actually on screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0.35 }).observe(finder);
  } else {
    visible = true;
  }

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    var inside = finder.contains(t);
    // arrows scroll the page unless focus is inside the index
    var arrows = { ArrowDown: 1, ArrowUp: 1, ArrowLeft: 1, ArrowRight: 1 };
    if (arrows[e.key] && !inside) return;
    if (!visible && !inside) return;

    var k = e.key, handled = true;
    if (k === 'j' || k === 'ArrowDown') move(1);
    else if (k === 'k' || k === 'ArrowUp') move(-1);
    else if (k === 'h' || k === 'ArrowLeft') section(cur - 1);
    else if (k === 'l' || k === 'ArrowRight') section(cur + 1);
    else if (k === 'g') move(-1e3);
    else if (k === 'G') move(1e3);
    else if (/^[1-9]$/.test(k) && +k <= tabs.length) { if (+k - 1 === W) topic = null; section(+k - 1); }
    else if (k === 'Enter' && (!inside || t.classList.contains('dir'))) open();
    else if (k === 't') setTopic(topics[(topics.indexOf(topic) + 1) % (topics.length + 1)] || null);
    else if (k === 'Escape' && topic && !document.body.classList.contains('egg-on')) setTopic(null);
    else handled = false;
    if (handled) { e.preventDefault(); finder.classList.add('kbd'); }
  });
  document.addEventListener('mousemove', function () { finder.classList.remove('kbd'); }, { passive: true });

  function fromHash(scroll) {
    var h = location.hash.slice(1).split('/');
    var i = lists.findIndex(function (l) { return l.id === h[0]; });
    if (i < 0) return false;
    cur = i;
    topic = i === W && topics.indexOf(h[1]) >= 0 ? h[1] : null;
    if (topic && !matches(W, items(W)[sel[W]])) {
      var its = items(W);
      for (var q = 0; q < its.length; q++) if (matches(W, its[q])) { sel[W] = q; break; }
    }
    render();
    if (scroll) finder.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }
  window.addEventListener('hashchange', function () { fromHash(true); });
  if (!fromHash(false)) render();
})();
