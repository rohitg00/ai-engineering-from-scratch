(function (root) {
  'use strict';

  // Local previews read the checked-out i18n/<lang>/ui.json beside the repo.
  var LOCAL_PREVIEW = /^(localhost|127\.0\.0\.1|::1|\[::1\])$/.test(root.location ? root.location.hostname : '');
  var TRANSLATIONS_BASE = LOCAL_PREVIEW
    ? '../i18n/'
    : 'https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/translations/i18n/';
  var ATTRS = ['aria-label', 'aria-valuetext', 'title', 'placeholder'];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, TEXTAREA: 1, NOSCRIPT: 1, svg: 1, SVG: 1, MATH: 1 };
  // Native language names, codes, and diagram/quiz content keep their own
  // text; everything else in the picker, TOC, and lesson navigation is chrome
  // that the dictionary should translate (or mark as an English island).
  var SKIP_SELECTOR = '.lang-glyph, .lang-native, .lang-current, .lang-code, .mermaid-render, .mermaid-modal-body, .quiz-question-text, .quiz-option-text, .quiz-explanation, [data-i18n-skip]';
  var ARTICLE_SELECTOR = '.lesson-article';
  var ARTICLE_ALLOW_SELECTOR = '.lesson-action-panel, .lesson-action-path, .ai-panels, .quiz-section, .lesson-nav-bottom, .continue-callout, .cert-notice, .newsletter-section, .mermaid-toolbar, .cb-head, .wt-figbar';
  var RTL = { ar: 1, he: 1, fa: 1, ur: 1 };
  var NUMBER = /\d+(?:[.,]\d+)*/g;
  var LATIN = /[A-Za-z]/;
  var RTL_TEXT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  var BOX = /flex|grid/;
  var ENGLISH = 'data-i18n-en';

  var records = typeof WeakMap === 'function' ? new WeakMap() : null;
  var dictionaries = {};
  var pending = {};
  var active = 'en';
  var touched = false;
  var request = 0;
  var observer = null;

  function preload(lang, dict) {
    var table = dict && typeof dict === 'object' && dict.strings && typeof dict.strings === 'object' ? dict.strings : dict;
    if (table && typeof table === 'object') dictionaries[lang] = table;
    else delete dictionaries[lang];
  }

  function dictionaryFor(lang) {
    if (!lang || lang === 'en') return null;
    var dict = dictionaries[lang];
    return dict && typeof dict === 'object' ? dict : null;
  }

  function loadDictionary(lang, done) {
    if (!lang || lang === 'en' || Object.prototype.hasOwnProperty.call(dictionaries, lang)) {
      done(dictionaryFor(lang));
      return;
    }
    if (pending[lang]) {
      pending[lang].push(done);
      return;
    }
    pending[lang] = [done];
    root.fetch(TRANSLATIONS_BASE + encodeURIComponent(lang) + '/ui.json',
      LOCAL_PREVIEW ? { cache: 'no-store' } : undefined)
      .then(function (response) {
        if (!response.ok) throw new Error('missing');
        return response.json();
      })
      .then(function (json) { preload(lang, json); }, function () {})
      .then(function () {
        var callbacks = pending[lang] || [];
        delete pending[lang];
        for (var i = 0; i < callbacks.length; i++) callbacks[i](dictionaryFor(lang));
      });
  }

  function persianDigits(value) {
    return String(value).replace(/[0-9]/g, function (digit) {
      return String.fromCharCode(0x06F0 + Number(digit));
    });
  }

  function lookup(dict, key, persian) {
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    var numbers = key.match(NUMBER);
    if (!numbers) return null;
    if (persian) numbers = numbers.map(persianDigits);
    var index = 0;
    var template = key.replace(NUMBER, function () {
      return numbers.length === 1 ? '{n}' : '{n' + (++index) + '}';
    });
    if (!Object.prototype.hasOwnProperty.call(dict, template)) return null;
    return String(dict[template]).replace(/\{n(\d*)\}/g, function (_, n) {
      return numbers[(n || 1) - 1];
    });
  }

  function translateText(text, dict) {
    if (!dict) return text;
    var source = String(text);
    var lead = source.match(/^\s*/)[0];
    var core = source.slice(lead.length);
    var trail = core.match(/\s*$/)[0];
    core = core.slice(0, core.length - trail.length);
    if (!core) return source;
    var value = lookup(dict, core.replace(/\s+/g, ' '), dictionaries.fa === dict);
    return value === null ? source : lead + value + trail;
  }

  function matches(el, selector) {
    return !!(el && el.nodeType === 1 && typeof el.matches === 'function' && el.matches(selector));
  }

  function eligible(el) {
    var inArticle = false;
    var allowedInside = false;
    for (var node = el; node && node.nodeType === 1; node = node.parentNode) {
      if (SKIP_TAGS[node.nodeName] || matches(node, SKIP_SELECTOR)) return false;
      if (matches(node, ARTICLE_ALLOW_SELECTOR)) allowedInside = true;
      if (matches(node, ARTICLE_SELECTOR)) inArticle = true;
    }
    return !inArticle || allowedInside;
  }

  function record(node) {
    if (!records) return null;
    var rec = records.get(node);
    if (!rec) {
      rec = { text: null, attrs: {} };
      records.set(node, rec);
    }
    return rec;
  }

  function applyText(node, dict) {
    var rec = record(node);
    if (!rec) return;
    var current = node.nodeValue;
    if (!rec.text || current !== rec.text.out) rec.text = { orig: current, out: current };
    var out = dict ? translateText(rec.text.orig, dict) : rec.text.orig;
    if (out !== current) node.nodeValue = out;
    rec.text.out = out;
    markDirection(node);
  }

  function translated(node) {
    var rec = records && records.get(node);
    return (rec && rec.text && rec.text.out !== rec.text.orig) || RTL_TEXT.test(node.nodeValue);
  }

  function setEnglish(el, on) {
    if (on) {
      el.setAttribute('lang', 'en');
      el.setAttribute('dir', 'ltr');
      el.setAttribute(ENGLISH, '');
    } else {
      el.removeAttribute('lang');
      el.removeAttribute('dir');
      el.removeAttribute(ENGLISH);
    }
  }

  function wholeEnglish(el) {
    var walker = root.document.createTreeWalker(el, 5, null, false);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 1 ? node.hasAttribute('lang') : translated(node)) return false;
    }
    return true;
  }

  function dissolve(island) {
    if (island.nodeName === 'BDI') {
      while (island.firstChild) island.parentNode.insertBefore(island.firstChild, island);
      island.parentNode.removeChild(island);
      return;
    }
    setEnglish(island, false);
    var walker = root.document.createTreeWalker(island, 4, null, false);
    var texts = [];
    var node;
    while ((node = walker.nextNode())) texts.push(node);
    for (var i = 0; i < texts.length; i++) markDirection(texts[i]);
  }

  function markDirection(node) {
    var parent = node.parentNode;
    if (!parent || parent.nodeType !== 1) return;
    var island = parent.closest('[' + ENGLISH + ']');
    if (!RTL[active] || translated(node)) {
      if (island) dissolve(island);
      return;
    }
    if (!LATIN.test(node.nodeValue) || island || parent.hasAttribute('dir')) return;
    var scope = parent.closest('[lang]');
    if (scope && scope !== root.document.documentElement) return;
    if (BOX.test(root.getComputedStyle(parent).display)) return;
    if (wholeEnglish(parent)) {
      setEnglish(parent, true);
      return;
    }
    var wrapper = root.document.createElement('bdi');
    setEnglish(wrapper, true);
    parent.insertBefore(wrapper, node);
    wrapper.appendChild(node);
  }

  function applyAttr(el, name, dict) {
    if (!el.hasAttribute(name)) return;
    var rec = record(el);
    if (!rec) return;
    var current = el.getAttribute(name);
    var slot = rec.attrs[name];
    if (!slot || current !== slot.out) slot = rec.attrs[name] = { orig: current, out: current };
    var out = dict ? translateText(slot.orig, dict) : slot.orig;
    if (out !== current) el.setAttribute(name, out);
    slot.out = out;
  }

  function applyElement(el, dict) {
    if (!eligible(el)) return;
    for (var i = 0; i < ATTRS.length; i++) applyAttr(el, ATTRS[i], dict);
  }

  function applyNode(node, dict) {
    if (node.nodeType === 3) {
      if (eligible(node.parentNode)) applyText(node, dict);
    } else if (node.nodeType === 1) {
      applyElement(node, dict);
    }
  }

  function applyTree(rootNode, dict) {
    if (!rootNode) return;
    applyNode(rootNode, dict);
    if (rootNode.nodeType !== 1 && rootNode.nodeType !== 9 && rootNode.nodeType !== 11) return;
    var doc = rootNode.ownerDocument || rootNode;
    var walker = doc.createTreeWalker(rootNode, 5, null, false);
    var node;
    while ((node = walker.nextNode())) applyNode(node, dict);
  }

  function applyDir(lang) {
    if (typeof root.AIFS_applyLangDir === 'function') {
      root.AIFS_applyLangDir(lang);
      return;
    }
    root.document.documentElement.lang = lang;
    root.document.documentElement.dir = RTL[lang] ? 'rtl' : 'ltr';
  }

  function setLanguage(lang) {
    var sequence = ++request;
    loadDictionary(lang, function (dict) {
      if (sequence !== request) return;
      active = lang || 'en';
      if (!dict && !touched) return;
      touched = true;
      applyTree(root.document.body, dict);
      if (dict) applyDir(active);
      observe();
    });
  }

  function observe() {
    if (observer || typeof MutationObserver !== 'function') return;
    observer = new MutationObserver(function (mutations) {
      var dict = dictionaryFor(active);
      if (!dict) return;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) applyTree(m.addedNodes[j], dict);
        } else if (m.type === 'characterData') {
          if (eligible(m.target.parentNode)) applyText(m.target, dict);
        } else if (m.type === 'attributes') {
          if (eligible(m.target)) applyAttr(m.target, m.attributeName, dict);
        }
      }
    });
    observer.observe(root.document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  function currentLang() {
    if (typeof root.AIFS_currentLang === 'function') return root.AIFS_currentLang();
    var fromQuery = '';
    try { fromQuery = new URLSearchParams(root.location.search).get('lang') || ''; } catch (_) {}
    if (fromQuery) return fromQuery;
    try { return root.localStorage.getItem('lang') || 'en'; } catch (_) { return 'en'; }
  }

  // A ?lang= choice made on any page is remembered for the pages reached
  // from it, so the Persian edition stays Persian across navigation.
  function rememberQueryLanguage() {
    var fromQuery = '';
    try { fromQuery = new URLSearchParams(root.location.search).get('lang') || ''; } catch (_) { return; }
    if (!fromQuery) return;
    try {
      if (fromQuery === 'en') root.localStorage.removeItem('lang');
      else root.localStorage.setItem('lang', fromQuery);
    } catch (_) {}
  }

  function start() {
    rememberQueryLanguage();
    if (root.AIFS_UI_STRINGS && typeof root.AIFS_UI_STRINGS === 'object') {
      for (var lang in root.AIFS_UI_STRINGS) {
        if (Object.prototype.hasOwnProperty.call(root.AIFS_UI_STRINGS, lang)) preload(lang, root.AIFS_UI_STRINGS[lang]);
      }
    }
    root.document.addEventListener('aifs:lang', function (event) {
      setLanguage(event.detail && event.detail.lang);
    });
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', function () { setLanguage(currentLang()); }, { once: true });
    } else {
      setLanguage(currentLang());
    }
  }

  var api = {
    translateText: translateText,
    persianDigits: persianDigits,
    dictionaryFor: dictionaryFor,
    loadDictionary: loadDictionary,
    preload: preload,
    currentLang: currentLang,
    rememberQueryLanguage: rememberQueryLanguage,
    setLanguage: setLanguage,
    TRANSLATIONS_BASE: TRANSLATIONS_BASE,
    ATTRS: ATTRS,
    SKIP_SELECTOR: SKIP_SELECTOR,
    ARTICLE_ALLOW_SELECTOR: ARTICLE_ALLOW_SELECTOR,
    NUMBER: NUMBER
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AIFSUiI18n = api;

  if (root.document && typeof root.document.createElement === 'function' && typeof root.fetch === 'function') start();
})(typeof window !== 'undefined' ? window : globalThis);
