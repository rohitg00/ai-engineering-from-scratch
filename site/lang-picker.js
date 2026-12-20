// Shared language picker in the reference-manual aesthetic: a mono blueprint
// button that opens a filterable panel of native language names. Reads the
// registry from window.AIFS_LANGS (site/langs.js). On a lesson page the host
// sets window.AIFS_onLangChange to re-render in the chosen language; on the
// home page selecting a language just stores the preference for later.
(function () {
  'use strict';
  var LANGS = Array.isArray(window.AIFS_LANGS) ? window.AIFS_LANGS : [{ code: 'en', native: 'English' }];
  var RTL = {};
  LANGS.forEach(function (l) { if (l.dir === 'rtl') RTL[l.code] = 1; });
  var pickerId = 0;
  var applied = '';

  function isCertificationLesson() {
    try {
      var path = new URLSearchParams(location.search).get('path') || (document.querySelector('meta[name="aifs-lesson-path"]') || {}).content || '';
      return /^certifications\/[a-z0-9][a-z0-9-]*\/lessons\//.test(path);
    } catch (_) {
      return false;
    }
  }

  function supported(code) {
    return !!code && code !== 'en' && LANGS.some(function (l) { return l.code === code; });
  }
  function current() {
    if (isCertificationLesson()) return 'en';
    var q = new URLSearchParams(location.search).get('lang');
    if (supported(q)) return q;
    if (applied) return applied;
    var saved = '';
    try { saved = localStorage.getItem('lang') || ''; } catch (_) {}
    return supported(saved) ? saved : 'en';
  }
  function nativeOf(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i].native;
    return 'English';
  }
  function applyDir(code) {
    applied = supported(code) ? code : 'en';
    document.documentElement.lang = code;
    document.documentElement.dir = RTL[code] ? 'rtl' : 'ltr';
  }
  window.AIFS_currentLang = current;
  window.AIFS_applyLangDir = applyDir;

  function alternateHrefs() {
    var hrefs = {};
    var links = document.querySelectorAll('link[rel="alternate"][hreflang]');
    for (var i = 0; i < links.length; i++) hrefs[links[i].hreflang] = location.pathname + new URL(links[i].href).search;
    return hrefs;
  }

  function mount(host) {
    pickerId += 1;
    var id = 'languagePicker' + pickerId;
    host.classList.add('lang-picker');
    host.innerHTML = '';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-picker-btn';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-controls', id + 'Panel');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="lang-glyph" aria-hidden="true">A文</span>'
      + '<span class="lang-current"></span><span class="lang-caret" aria-hidden="true">▾</span>';
    host.appendChild(btn);

    var panel = document.createElement('div');
    panel.id = id + 'Panel';
    panel.className = 'lang-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', id + 'Title');
    panel.hidden = true;
    panel.innerHTML = '<div class="lang-panel-head"><span id="' + id + 'Title">LANGUAGE</span>'
      + '<button class="lang-back" type="button"><span aria-hidden="true">←</span> Menu</button></div>'
      + '<label class="lang-search">'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>'
      + '<input class="lang-filter" type="search" placeholder="filter…" aria-label="Filter languages"'
      + ' role="combobox" aria-autocomplete="list" aria-expanded="false"'
      + ' aria-controls="' + id + 'List"></label>'
      + '<div class="lang-list" id="' + id + 'List" role="listbox" aria-label="Languages"></div>'
      + '<div class="lang-empty" role="status" hidden>No matching languages.</div>';
    host.appendChild(panel);

    var currentLabel = btn.querySelector('.lang-current');
    var back = panel.querySelector('.lang-back');
    var filter = panel.querySelector('.lang-filter');
    var list = panel.querySelector('.lang-list');
    var empty = panel.querySelector('.lang-empty');
    var hrefs = alternateHrefs();

    function updateButton() {
      var label = nativeOf(current());
      currentLabel.textContent = label;
      btn.setAttribute('aria-label', 'Choose language. Current language: ' + label);
    }

    function renderList(q) {
      q = q.trim().toLowerCase();
      var cur = current();
      list.innerHTML = '';
      LANGS.forEach(function (l) {
        if (q && l.native.toLowerCase().indexOf(q) < 0 && l.code.toLowerCase().indexOf(q) < 0) return;
        var href = hrefs[l.code];
        var item = document.createElement(href ? 'a' : 'button');
        if (href) {
          item.href = href;
          item.hreflang = l.code;
        } else {
          item.type = 'button';
        }
        item.className = 'lang-item' + (l.code === cur ? ' is-current' : '');
        item.id = id + 'Option-' + l.code;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', l.code === cur ? 'true' : 'false');
        item.tabIndex = -1;
        item.dataset.code = l.code;
        item.innerHTML = '<span class="lang-tick" aria-hidden="true">'
          + (l.code === cur ? '✓' : '') + '</span>'
          + '<span class="lang-native">' + l.native + '</span>'
          + '<span class="lang-code">' + l.code + '</span>';
        list.appendChild(item);
      });
      empty.hidden = list.childElementCount > 0;
    }

    function options() {
      return list.querySelectorAll('.lang-item');
    }

    function focusOption(index) {
      var items = options();
      if (!items.length) return;
      items[Math.max(0, Math.min(index, items.length - 1))].focus();
    }

    function open(optionIndex, touch) {
      renderList('');
      filter.value = '';
      panel.hidden = false;
      list.scrollTop = 0;
      btn.setAttribute('aria-expanded', 'true');
      try { document.dispatchEvent(new CustomEvent('aifs:overlayopen', { detail: { source: id } })); } catch (_) {}
      filter.setAttribute('aria-expanded', 'true');
      if (typeof optionIndex === 'number') focusOption(optionIndex < 0 ? options().length - 1 : optionIndex);
      else if (touch) back.focus();
      else filter.focus();
    }

    function close(returnFocus) {
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      filter.setAttribute('aria-expanded', 'false');
      if (returnFocus) btn.focus();
    }

    function choose(code) {
      var lang = supported(code) ? code : 'en';
      var url = new URL(location.href);
      if (lang === 'en') {
        try { localStorage.removeItem('lang'); } catch (_) {}
        url.searchParams.delete('lang');
      } else {
        try { localStorage.setItem('lang', lang); } catch (_) {}
        url.searchParams.set('lang', lang);
      }
      history.replaceState(null, '', url);
      applyDir(lang);
      updateButton();
      close(true);
      if (typeof window.AIFS_onLangChange === 'function') window.AIFS_onLangChange(lang);
      try { document.dispatchEvent(new CustomEvent('aifs:lang', { detail: { lang: lang } })); } catch (_) {}
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var touch = e.pointerType === 'touch' || (e.detail > 0 && window.matchMedia('(pointer: coarse)').matches);
      open(null, touch);
    });
    back.addEventListener('click', function () { close(true); });
    btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      e.stopPropagation();
      open(e.key === 'ArrowUp' ? -1 : 0);
    });
    filter.addEventListener('input', function () { renderList(filter.value); });
    filter.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        focusOption(e.key === 'ArrowUp' ? options().length - 1 : 0);
      }
    });
    list.addEventListener('keydown', function (e) {
      var item = e.target.closest('.lang-item');
      if (!item) return;
      var items = Array.prototype.slice.call(options());
      var index = items.indexOf(item);
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        var next = index;
        if (e.key === 'ArrowDown') next = (index + 1) % items.length;
        if (e.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
        if (e.key === 'Home') next = 0;
        if (e.key === 'End') next = items.length - 1;
        focusOption(next);
      } else if (e.key === ' ' && item.tagName === 'A') {
        e.preventDefault();
        choose(item.dataset.code);
      }
    });
    list.addEventListener('click', function (e) {
      var item = e.target.closest('.lang-item');
      if (!item) return;
      if (item.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) return;
      e.preventDefault();
      choose(item.dataset.code);
    });
    function dismissOutside(e) {
      if (!panel.hidden && !host.contains(e.target)) close(false);
    }
    document.addEventListener('click', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('aifs:overlayopen', function (e) {
      if (!panel.hidden && !(e.detail && e.detail.source === id)) close(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || panel.hidden || e.defaultPrevented) return;
      e.preventDefault();
      e.stopPropagation();
      close(true);
    });

    updateButton();
    renderList('');
    applyDir(current());
  }

  function init() {
    var host = document.getElementById('langPicker');
    if (isCertificationLesson()) {
      applyDir('en');
      if (host) host.hidden = true;
      return;
    }
    if (host) mount(host);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
