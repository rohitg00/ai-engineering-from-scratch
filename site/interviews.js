(function () {
  'use strict';

  function hasWord(list, word) {
    return (' ' + list + ' ').indexOf(' ' + word + ' ') >= 0;
  }

  function cardVisible(card, filters, visibleRows, totalRows) {
    var text = !filters.q || card.search.indexOf(filters.q) >= 0;
    var open = totalRows === 0 || !filters.q;
    if (filters.level) return visibleRows > 0;
    if (filters.role) return visibleRows > 0 || (hasWord(card.roles, filters.role) && text && open);
    return visibleRows > 0 || (text && open);
  }

  if (typeof module === 'object' && module.exports) module.exports = { cardVisible: cardVisible };
  if (typeof document === 'undefined') return;

  function store(key, value) {
    try {
      if (value === undefined) return sessionStorage.getItem(key) || '';
      sessionStorage.setItem(key, value);
    } catch (_) {
      return '';
    }
    return value;
  }

  function setupFilters(page) {
    var form = page.querySelector('[data-filters]');
    if (!form) return;
    var rows = Array.prototype.slice.call(page.querySelectorAll('[data-item]'));
    var cards = Array.prototype.slice.call(page.querySelectorAll('[data-card]'));
    var groups = Array.prototype.slice.call(page.querySelectorAll('[data-group-section]'));
    var rowsByCard = Object.create(null);
    rows.forEach(function (row) {
      var id = row.getAttribute('data-card-id');
      if (!rowsByCard[id]) rowsByCard[id] = [];
      rowsByCard[id].push(row);
    });
    var count = page.querySelector('[data-count]');
    var empty = page.querySelector('[data-empty]');
    var roleLabel = form.querySelector('.iv-roles summary');
    var list = page.querySelector('.iv-all');
    var directory = page.querySelector('[data-groups]');
    var params = new URLSearchParams(location.search);

    ['q', 'level', 'role'].forEach(function (name) {
      var value = params.get(name);
      if (value === null) return;
      var fields = form.querySelectorAll('[name="' + name + '"]');
      for (var i = 0; i < fields.length; i++) {
        if (fields[i].type === 'radio') fields[i].checked = fields[i].value === value;
        else fields[i].value = value;
      }
    });

    function value(name) {
      var field = form.querySelector('[name="' + name + '"]:checked') || form.querySelector('input[type="search"][name="' + name + '"]');
      return field ? field.value.trim().toLowerCase() : '';
    }

    function apply() {
      var q = value('q');
      var level = value('level');
      var role = value('role');
      if (roleLabel) {
        var selected = form.querySelector('[name="role"]:checked');
        roleLabel.textContent = role && selected ? selected.parentElement.textContent.trim() : 'Choose a role';
      }
      var shown = 0;
      rows.forEach(function (row) {
        var ok = (!q || row.getAttribute('data-search').indexOf(q) >= 0)
          && (!level || row.getAttribute('data-level') === level)
          && (!role || hasWord(row.getAttribute('data-roles'), role));
        row.hidden = !ok;
        if (ok) shown += 1;
      });
      cards.forEach(function (card) {
        var id = card.getAttribute('data-card');
        var own = rowsByCard[id] || [];
        var shownRows = own.filter(function (row) { return !row.hidden; }).length;
        card.hidden = !cardVisible({ search: card.getAttribute('data-search'), roles: card.getAttribute('data-roles') }, { q: q, level: level, role: role }, shownRows, own.length);
      });
      groups.forEach(function (group) {
        group.hidden = !group.querySelector('[data-card]:not([hidden])');
      });
      if (count) {
        var cardsShown = cards.filter(function (card) { return !card.hidden; }).length;
        count.textContent = shown + (shown === 1 ? ' item' : ' items') + (cards.length ? ' in ' + cardsShown + (cardsShown === 1 ? ' card' : ' cards') : '');
      }
      if (empty) empty.hidden = shown > 0;
      if (list && directory) {
        var filtered = Boolean(q || level || role);
        if (filtered && directory.nextElementSibling === list) directory.before(list);
        if (!filtered && list.nextElementSibling === directory) directory.after(list);
        list.querySelector('h2').textContent = filtered ? 'Matching items' : 'All items';
      }
      var next = new URLSearchParams();
      if (q) next.set('q', q);
      if (level) next.set('level', level);
      if (role) next.set('role', role);
      var query = next.toString();
      history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
    }

    form.addEventListener('input', apply);
    form.addEventListener('change', apply);
    form.addEventListener('reset', function () { setTimeout(apply, 0); });
    apply();
  }

  function setupEvidence(page) {
    var box = page.querySelector('[data-evidence]');
    if (!box) return;
    var steps = Array.prototype.slice.call(box.querySelectorAll('[data-step]'));
    var controls = box.querySelector('[data-ev-controls]');
    if (!controls || steps.length < 2) return;
    var next = controls.querySelector('[data-ev-next]');
    var all = controls.querySelector('[data-ev-all]');
    var key = 'interviews:evidence:' + location.pathname;
    var open = Math.max(1, Math.min(steps.length, parseInt(store(key), 10) || 1));

    function render(focus) {
      steps.forEach(function (step, index) {
        step.hidden = index >= open;
      });
      controls.hidden = open >= steps.length;
      next.textContent = 'Show evidence ' + (open + 1) + ' of ' + steps.length;
      store(key, String(open));
      if (focus) {
        var heading = steps[open - 1].querySelector('h3');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
      }
    }

    next.addEventListener('click', function () {
      open = Math.min(steps.length, open + 1);
      render(true);
    });
    all.addEventListener('click', function () {
      open = steps.length;
      render(false);
    });
    render(false);
  }

  var SECTION_NAMES = {
    'Short answer': 1, 'Full answer': 1, 'Follow-ups': 1, 'Wrong answers': 1, 'Taught in': 1,
    'Situation': 1, 'Evidence': 1, 'Questions': 1, 'Walkthrough': 1, 'Resolution': 1,
    'Wrong turns': 1, 'Generalize': 1
  };
  var LEVEL_NAMES = { 1: 'Screen', 2: 'Working', 3: 'Senior', 4: 'Staff' };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function contentLang() {
    try {
      if (typeof window.AIFS_currentLang === 'function') return window.AIFS_currentLang() || 'en';
    } catch (_) {}
    try {
      var fromQuery = new URLSearchParams(location.search).get('lang');
      if (fromQuery) return fromQuery;
    } catch (_) {}
    try { return localStorage.getItem('lang') || 'en'; } catch (_) { return 'en'; }
  }

  function translationFile(relative) {
    var lang = contentLang();
    var source = window.AIFSContentSource;
    if (!lang || lang === 'en' || !source || typeof source.translationFileUrl !== 'function') return '';
    return source.translationFileUrl(lang, relative);
  }

  function fetchText(url) {
    if (!url) return Promise.resolve(null);
    return fetch(url).then(function (response) {
      return response.ok ? response.text() : null;
    }).catch(function () { return null; });
  }

  function markdownHtml(md) {
    var api = window.AIFSLessonMarkdown;
    return api && typeof api.parseMd === 'function' ? api.parseMd(md) : '';
  }

  function inlineHtml(md) {
    var api = window.AIFSLessonMarkdown;
    return api && typeof api.inlineFormat === 'function' ? api.inlineFormat(md) : escapeHtml(md);
  }

  function levelChip(level) {
    return '<span class="iv-level" data-level="' + level + '" data-markdown-ignore><span class="iv-level-n">L' + level + '</span>' + escapeHtml(LEVEL_NAMES[level] || '') + '</span>';
  }

  function splitSections(md) {
    var text = String(md || '').replace(/\r\n/g, '\n');
    if (text.indexOf('---\n') === 0) {
      var end = text.indexOf('\n---\n', 4);
      if (end >= 0) text = text.slice(end + 5);
    }
    var preamble = [];
    var map = {};
    var current = null;
    text.split('\n').forEach(function (line) {
      var match = /^##\s+(.+?)\s*$/.exec(line);
      if (match && SECTION_NAMES[match[1]]) {
        current = match[1];
        map[current] = [];
        return;
      }
      if (current) map[current].push(line);
      else preamble.push(line);
    });
    var sections = {};
    Object.keys(map).forEach(function (name) { sections[name] = map[name].join('\n').trim(); });
    return { preamble: preamble.join('\n').trim(), sections: sections };
  }

  function applyHtml(el, html, translatedClass) {
    if (!el) return;
    el.innerHTML = html;
    if (translatedClass !== false) el.classList.add('iv-translated');
  }

  function followItems(md) {
    var items = [];
    String(md || '').split('\n').forEach(function (line) {
      var match = /^- \*\*Level ([1-4]):\*\* (.+?) Expected: (.+)$/.exec(line.trim());
      if (!match) return;
      items.push('<li data-level="' + match[1] + '"><p class="iv-follow-q">' + levelChip(match[1]) + '<span>' + inlineHtml(match[2]) + '</span></p><details class="iv-answer iv-answer-small"><summary data-markdown-ignore>Show expected answer</summary><div class="iv-answer-body"><p>' + inlineHtml(match[3]) + '</p></div></details></li>');
    });
    return items.join('');
  }

  function wrongItems(md) {
    var items = [];
    String(md || '').split('\n').forEach(function (line) {
      var match = /^- "([^"]+)" (.+)$/.exec(line.trim());
      if (!match) return;
      items.push('<li><p class="iv-wrong-a">“' + inlineHtml(match[1]) + '”</p><p class="iv-wrong-r">' + inlineHtml(match[2]) + '</p></li>');
    });
    return items.join('');
  }

  function questionItems(md) {
    var items = [];
    String(md || '').split('\n').forEach(function (line) {
      var match = /^\d+\.\s+(.+)$/.exec(line.trim());
      if (match) items.push('<li>' + inlineHtml(match[1]) + '</li>');
    });
    return items.join('');
  }

  function applyMeta(page, meta) {
    if (!meta) return;
    if (meta.system) {
      var values = page.querySelectorAll('.iv-spec dd');
      if (values.length >= 3) {
        if (meta.system.model) values[1].textContent = meta.system.model;
        if (meta.system.hardware) values[2].textContent = meta.system.hardware;
      }
    }
    if (meta.evidence) {
      Array.prototype.slice.call(page.querySelectorAll('.iv-ev[data-evidence]')).forEach(function (section) {
        var name = section.getAttribute('data-evidence');
        var entry = meta.evidence[name];
        if (!entry) return;
        var label = section.querySelector('.iv-ev-head h3');
        if (label && entry.label) label.textContent = entry.label;
        var note = section.querySelector('.iv-ev-note');
        if (note && entry.note) {
          note.textContent = entry.note;
          note.classList.add('iv-translated');
        }
      });
    }
  }

  function localizeItem(page) {
    var key = page.getAttribute('data-interviews-item');
    if (!key) return;
    var parts = key.split('/');
    if (parts.length !== 2) return;
    var scenario = parts[0] === 'scenarios';
    var mdPath = scenario ? 'interviews/scenarios/' + parts[1] + '/README.md' : 'interviews/questions/' + parts[0] + '/' + parts[1] + '.md';
    var mdUrl = translationFile(mdPath);
    if (!mdUrl) return;
    var metaUrl = scenario ? translationFile('interviews/scenarios/' + parts[1] + '/meta.json') : '';
    Promise.all([fetchText(mdUrl), metaUrl ? fetchText(metaUrl) : Promise.resolve(null)]).then(function (result) {
      var md = result[0];
      var meta = null;
      if (result[1]) {
        try { meta = JSON.parse(result[1]); } catch (_) {}
      }
      applyMeta(page, meta);
      if (!md) return;
      var parsed = splitSections(md);
      var sections = parsed.sections;
      if (scenario) {
        applyHtml(page.querySelector('.iv-prompt-body'), markdownHtml(sections.Situation || ''));
        var questions = page.querySelector('.iv-questions');
        if (questions && sections.Questions) {
          questions.innerHTML = questionItems(sections.Questions);
          questions.classList.add('iv-translated');
        }
        applyHtml(page.querySelector('[data-answer="walkthrough"] .iv-answer-body'), markdownHtml(sections.Walkthrough || ''));
        applyHtml(page.querySelector('[data-answer="resolution"] .iv-answer-body'), markdownHtml(sections.Resolution || ''));
        applyHtml(page.querySelector('[data-answer="generalize"] .iv-answer-body'), markdownHtml(sections.Generalize || ''));
        var scenarioWrong = page.querySelector('[data-answer="wrong"] .iv-wrong');
        if (scenarioWrong && sections['Wrong turns']) {
          scenarioWrong.innerHTML = wrongItems(sections['Wrong turns']);
          scenarioWrong.classList.add('iv-translated');
        }
      } else {
        applyHtml(page.querySelector('.iv-prompt-body'), markdownHtml(parsed.preamble || ''));
        applyHtml(page.querySelector('[data-answer="short"] .iv-answer-body'), markdownHtml(sections['Short answer'] || ''));
        applyHtml(page.querySelector('[data-answer="full"] .iv-answer-body'), markdownHtml(sections['Full answer'] || ''));
        var follow = page.querySelector('.iv-follow');
        if (follow && sections['Follow-ups']) {
          follow.innerHTML = followItems(sections['Follow-ups']);
          follow.classList.add('iv-translated');
        }
        var wrong = page.querySelector('.iv-wrong');
        if (wrong && sections['Wrong answers']) {
          wrong.innerHTML = wrongItems(sections['Wrong answers']);
          wrong.classList.add('iv-translated');
        }
      }
      if (sections['Taught in']) applyHtml(page.querySelector('.iv-taught > div'), markdownHtml(sections['Taught in']));
    });
  }

  function start() {
    var page = document.querySelector('.iv-page');
    if (!page) return;
    setupFilters(page);
    setupEvidence(page);
    localizeItem(page);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
