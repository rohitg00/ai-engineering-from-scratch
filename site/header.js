/**
 * Shared header behaviors: responsive navigation, current-page state, and the
 * live GitHub star counter.
 */
(function () {
  'use strict';

  var REPO = 'rohitg00/ai-engineering-from-scratch';
  var CACHE_KEY = 'gh:stars:' + REPO;
  var CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
  var NARROW_HEADER_QUERY = '(max-width: 820px)';
  var NARRATION_VERSION = '20260829a';
  var UI_I18N_VERSION = '20261212a';
  var STAR_NUDGE_VERSION = '20261013a';
  var THEME_MENU_VERSION = '20261214a';
  var COMPACT_HEADER_QUERY = '(max-width: 1180px)';
  var PRIORITY_LABELS = ['catalog', 'learning paths', 'projects', 'practice', 'interviews'];
  var COMPACT_PRIORITY_COUNT = 3;
  var FREE_CREDITS_TOTAL = '$4.8M';
  var NAV_GROUPS = [
    { label: 'Learn', keys: ['how-to-learn.html', 'skills.html', 'catalog.html', 'learning-paths.html', 'index.html#contents', 'roadmap.html', 'projects.html', 'practice.html', 'interviews.html'] },
    { label: 'Reference', keys: ['manuals.html', 'cheatsheets.html', 'glossary.html', 'index.html#books', 'certifications.html', 'landscape.html', 'blogs.html'] },
    { label: 'Yours', keys: ['highlights.html'] },
    { label: '', keys: ['free-credits.html', 'whats-new.html', 'about.html', 'sponsors.html', 'newsletter'] }
  ];
  var NAV_ORDER = NAV_GROUPS.reduce(function (all, group) { return all.concat(group.keys); }, []);
  var NAV_ICONS = {
    'how-to-learn.html': 'M5.5 10.5a3.5 3.5 0 1 1 5 0v2h-5zM6.5 14.5h3M8 1.5v1M2.5 7h1M12.5 7h1',
    'skills.html': 'M1.5 2.5h13v11h-13zM4.5 6l2.5 2-2.5 2M8.5 10.5h3',
    'catalog.html': 'M2.5 2.5h4.5v11H2.5zM9 2.5h4.5v11H9z',
    'learning-paths.html': 'M3.5 13.5V6.5M3.5 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12.5 2.5v6M12.5 13.5a2 2 0 1 0 0-4M3.5 13.5h4a5 5 0 0 0 5-5',
    'index.html#contents': 'M5.5 3.5h9M5.5 8h9M5.5 12.5h9M1.5 3.5h1.5M1.5 8h1.5M1.5 12.5h1.5',
    'roadmap.html': 'M3.5 14.5v-13M3.5 2.5h9l-2 3 2 3h-9',
    'projects.html': 'M2 14l5.5-5.5M9.5 2l4.5 4.5-5 5-4.5-4.5z',
    'practice.html': 'M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    'interviews.html': 'M1.5 2.5h13v8.5H8l-3.5 3v-3h-3z',
    'manuals.html': 'M8 4v10M8 4C6.5 2.8 4.5 2.5 1.5 2.5v10c3 0 5 .3 6.5 1.5 1.5-1.2 3.5-1.5 6.5-1.5v-10c-3 0-5 .3-6.5 1.5z',
    'cheatsheets.html': 'M3 1.5h7l3 3v10H3zM10 1.5v3h3M5.5 8h5M5.5 11h5',
    'glossary.html': 'M6 1.5l-1.5 13M11.5 1.5l-1.5 13M2 5.5h12.5M1.5 10.5h12.5',
    'index.html#books': 'M1.5 14.5h13M2.5 14.5v-11h3v11M7 14.5v-9h3v9M11 5.5l2.5-.7 1.6 9.3',
    'certifications.html': 'M8 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5.5 9l-1 5.5L8 13l3.5 1.5-1-5.5',
    'landscape.html': 'M1.5 1.5h5v5h-5zM9.5 1.5h5v5h-5zM1.5 9.5h5v5h-5zM9.5 9.5h5v5h-5z',
    'blogs.html': 'M10.5 2l3.5 3.5-8 8H2.5V10zM9 3.5L12.5 7',
    'highlights.html': 'M3.5 1.5h9v13L8 11l-4.5 3.5z',
    'free-credits.html': 'M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM10 5.5H7.25a1.25 1.25 0 0 0 0 2.5h1.5a1.25 1.25 0 0 1 0 2.5H6M8 4v1.5M8 10.5V12',
    'whats-new.html': 'M8 1.5v4M8 10.5v4M1.5 8h4M10.5 8h4M3.5 3.5l2 2M10.5 10.5l2 2M12.5 3.5l-2 2M5.5 10.5l-2 2',
    'about.html': 'M8 14.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM8 7v4.5M8 4.5V5.5',
    'sponsors.html': 'M8 13.5c-2-1.3-6.5-4.2-6.5-8a3.25 3.25 0 0 1 6.5-.8 3.25 3.25 0 0 1 6.5.8c0 3.8-4.5 6.7-6.5 8z',
    newsletter: 'M1.5 3.5h13v9h-13zM1.5 3.5L8 9l6.5-5.5',
    other: 'M2.5 8h10M9 4.5L12.5 8 9 11.5'
  };
  var TAB_ITEMS = [
    { href: 'catalog.html', label: 'Learn', icon: 'M3 4h7v16H3zM14 4h7v16h-7z' },
    { href: 'learning-paths.html', label: 'Paths', icon: 'M5 19V9M5 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 5v10M19 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 19h8a6 6 0 0 0 6-6' },
    { href: '/practice', label: 'Practice', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
    { href: 'projects.html', label: 'Projects', icon: 'M4 20l6-6M14 4l6 6-8 8-6-6z' },
    { href: 'roadmap.html', label: 'Progress', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' }
  ];
  var navId = 0;

  function isStaticPreview(locationValue) {
    var current = locationValue || window.location;
    var hostname = String(current && current.hostname || '').toLowerCase();
    return !!(current && current.protocol === 'file:') ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '[::1]';
  }

  function cleanLessonHref(pathname, suffix) {
    if (!/(^|\/)lesson$/.test(pathname) || suffix.charAt(0) !== '?') return '';
    var hashIndex = suffix.indexOf('#');
    var hash = hashIndex < 0 ? '' : suffix.slice(hashIndex);
    var params;
    try {
      params = new URLSearchParams(hashIndex < 0 ? suffix : suffix.slice(0, hashIndex));
    } catch (_) {
      return '';
    }
    var match = /^phases\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*)$/.exec(params.get('path') || '');
    if (!match || params.has('track')) return '';
    params.delete('path');
    var query = params.toString();
    var base = pathname.slice(0, -'lesson'.length) || '/';
    return base + 'learn/' + match[1].replace(/^\d+-/, '') + '/' + match[2].replace(/^\d+-/, '') + (query ? '?' + query : '') + hash;
  }

  function previewRoot(locationValue) {
    var match = /^(.*\/site)\//.exec(String((locationValue || window.location).pathname || ''));
    return match ? match[1] : '';
  }

  function adaptRouteHref(href, locationValue) {
    if (typeof href !== 'string') return href;
    if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.indexOf('//') === 0) {
      try {
        var resolved = new URL(href, (locationValue || window.location).href);
        if (resolved.origin !== (locationValue || window.location).origin) return href;
      } catch (_) {
        return href;
      }
    }
    var boundary = href.search(/[?#]/);
    var pathname = boundary < 0 ? href : href.slice(0, boundary);
    var suffix = boundary < 0 ? '' : href.slice(boundary);
    var pages = '(index|about|catalog|glossary|roadmap|developer|contact|privacy|sponsors|projects|project|learning-paths|certifications|certification|assessment|lesson|blogs|manuals|manual-[a-z0-9-]+|inside-an-ai-agent|inside-a-decompiler|inside-an-llm-serving-gpu|skills|how-to-learn|highlights|playground|whats-new|landscape)';
    if (isStaticPreview(locationValue)) {
      if (pathname === '/free-credits') return previewRoot(locationValue) + '/hubs/index/free-credits.html' + suffix;
      return pathname.replace(new RegExp('(^|/)' + pages + '$'), '$1$2.html') + suffix;
    }
    var cleanPathname = pathname.replace(new RegExp('(^|/)' + pages + '\\.html$'), function (_, prefix, page) {
      return page === 'index' ? (prefix || './') : prefix + page;
    });
    return cleanLessonHref(cleanPathname, suffix) || cleanPathname + suffix;
  }

  function adaptRouteLink(link) {
    if (!link || typeof link.getAttribute !== 'function') return;
    var href = link.getAttribute('href');
    var adapted = adaptRouteHref(href);
    if (adapted !== href) link.setAttribute('href', adapted);
  }

  function adaptRouteTree(root) {
    if (!root) return;
    if (typeof root.matches === 'function' && root.matches('a[href]')) adaptRouteLink(root);
    if (typeof root.querySelectorAll !== 'function') return;
    var links = root.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) adaptRouteLink(links[i]);
  }

  function setupRouteLinks() {
    window.AIFSRouteLinks = {
      isStaticPreview: isStaticPreview,
      adaptHref: adaptRouteHref,
      adaptLink: adaptRouteLink,
      adaptTree: adaptRouteTree
    };
    adaptRouteTree(document);
    document.addEventListener('click', function (event) {
      var target = event.target;
      var link = target && typeof target.closest === 'function' ? target.closest('a[href]') : null;
      adaptRouteLink(link);
    }, true);

    if (typeof MutationObserver === 'function') {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          if (mutations[i].type === 'attributes') adaptRouteLink(mutations[i].target);
          var added = mutations[i].addedNodes || [];
          for (var j = 0; j < added.length; j++) adaptRouteTree(added[j]);
        }
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['href'],
        childList: true,
        subtree: true
      });
    }
  }

  function format(n) {
    if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }

  function paint(n) {
    var els = document.querySelectorAll(
      '.header-github .star-count, #starCount, [data-gh-stars="' + REPO + '"]'
    );
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = format(n);
      els[i].removeAttribute('data-loading');
    }
    var links = document.querySelectorAll('.header-github');
    for (var j = 0; j < links.length; j++) {
      links[j].setAttribute('aria-label', 'View ai-engineering-from-scratch on GitHub, ' + format(n) + ' stars');
    }
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (Date.now() - parsed.t > CACHE_TTL_MS) return null;
      return parsed.n;
    } catch (e) {
      return null;
    }
  }

  function writeCache(n) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ n: n, t: Date.now() }));
    } catch (e) {
      // localStorage may be disabled
    }
  }

  function loadStars() {
    var cached = readCache();
    if (cached != null) {
      paint(cached);
      return;
    }
    fetch('https://api.github.com/repos/' + REPO, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then(function (r) {
        if (!r.ok) throw new Error('gh ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var n = data.stargazers_count;
        if (typeof n !== 'number') return;
        writeCache(n);
        paint(n);
      })
      .catch(function () {
        // Leave the placeholder; the link still works.
      });
  }

  /**
   * Narration is a site capability, not a page-template responsibility. Load
   * it once from the shared header so new pages cannot silently omit it.
   */
  function ensureNarration() {
    if (window.__AIFS_TTS_VERSION === NARRATION_VERSION || document.querySelector('script[data-aifs-tts="' + NARRATION_VERSION + '"]')) return;
    var script = document.createElement('script');
    script.src = 'tts.js?v=' + NARRATION_VERSION;
    script.async = true;
    script.setAttribute('data-aifs-tts', NARRATION_VERSION);
    document.head.appendChild(script);
  }

  function ensureUiI18n() {
    if (window.AIFSUiI18n || document.querySelector('script[data-aifs-ui-i18n="' + UI_I18N_VERSION + '"]')) return;
    var script = document.createElement('script');
    script.src = 'ui-i18n.js?v=' + UI_I18N_VERSION;
    script.async = true;
    script.setAttribute('data-aifs-ui-i18n', UI_I18N_VERSION);
    document.head.appendChild(script);
  }

  function ensureStarNudge() {
    if (window.AIFSStarNudge || document.querySelector('script[data-aifs-star-nudge]')) return;
    var script = document.createElement('script');
    script.src = 'star-nudge.js?v=' + STAR_NUDGE_VERSION;
    script.async = true;
    script.setAttribute('data-aifs-star-nudge', STAR_NUDGE_VERSION);
    document.head.appendChild(script);
  }

  function ensureThemeMenu() {
    if (window.AIFSThemeMenu || document.querySelector('script[data-aifs-theme-menu]')) return;
    var script = document.createElement('script');
    script.src = 'theme-menu.js?v=' + THEME_MENU_VERSION;
    script.async = true;
    script.setAttribute('data-aifs-theme-menu', THEME_MENU_VERSION);
    document.head.appendChild(script);
  }

  function ensureNewsletter() {
    if (document.querySelector('script[data-aifs-newsletter]')) return;
    var stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'newsletter.css?v=20260926b';
    document.head.appendChild(stylesheet);
    var script = document.createElement('script');
    script.src = 'newsletter.js?v=20261118a';
    script.async = true;
    script.setAttribute('data-aifs-newsletter', 'true');
    document.head.appendChild(script);
  }

  function pageFile(url) {
    try {
      var parsed = new URL(url, location.href);
      if (parsed.origin !== location.origin) return '';
      var file = parsed.pathname.replace(/\/+$/, '').split('/').pop() || 'index.html';
      if (file.indexOf('.') === -1) file += '.html';
      return file.toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function currentSection() {
    var path = location.pathname;
    if (/^\/interviews(?:\/|$)/.test(location.pathname)) return 'interviews.html';
    var section = path.match(/^\/(practice|projects|cheatsheets|glossary|blogs)(?:\/|$)/);
    if (section) return section[1] + '.html';
    if (/^\/phase\//.test(path)) return 'catalog.html';
    if (/^\/project\//.test(path)) return 'projects.html';
    if (/^\/learn\//.test(path)) return 'lesson.html';
    return pageFile(location.href);
  }

  function syncCurrentPage(header) {
    var nav = header.querySelector('.header-nav');
    var logo = header.querySelector('.logo');
    if (!nav) return;

    var links = nav.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) links[i].removeAttribute('aria-current');
    if (logo) logo.removeAttribute('aria-current');

    var current = currentSection();
    if (current === 'index.html') {
      if (logo) logo.setAttribute('aria-current', 'page');
      return;
    }

    var target = current;
    if (current === 'project.html') {
      target = 'projects.html';
    } else if (current === 'certification.html' || current === 'assessment.html') {
      target = 'certifications.html';
    } else if (/^manual-[a-z0-9-]+\.html$/.test(current)) {
      target = 'manuals.html';
    } else if (current === 'lesson.html') {
      target = 'catalog.html';
      try {
        var params = new URLSearchParams(location.search);
        var lessonPath = params.get('path') || '';
        if (params.has('learningPath')) target = 'learning-paths.html';
        if (params.has('track') || params.has('fromTrack') || lessonPath.indexOf('certifications/') === 0) {
          target = 'certifications.html';
        }
      } catch (_) {}
    }

    for (var j = 0; j < links.length; j++) {
      if (pageFile(links[j].href) === target) {
        links[j].setAttribute('aria-current', 'page');
        break;
      }
    }
  }

  function ensureNavigationLink(nav, filename, label, className) {
    var links = nav.querySelectorAll('a');
    var target = pageFile(filename);
    for (var i = 0; i < links.length; i++) {
      if (pageFile(links[i].href) === target) return;
    }

    var link = document.createElement('a');
    link.href = filename;
    if (className) link.className = className;
    link.textContent = label;
    var github = nav.querySelector('.header-github');
    nav.insertBefore(link, github || null);
  }

  function addNavigationLinks(nav) {
    ensureNavigationLink(nav, 'learning-paths.html', 'Learning Paths', '');
    ensureNavigationLink(nav, 'how-to-learn.html', 'How to Learn', '');
    ensureNavigationLink(nav, 'projects.html', 'Projects', '');
    ensureNavigationLink(nav, 'manuals.html', 'Manuals', '');
    ensureNavigationLink(nav, '/cheatsheets', 'Cheat Sheets', '');
    ensureNavigationLink(nav, '/practice', 'Practice', '');
    ensureNavigationLink(nav, '/interviews', 'Interviews', '');
    ensureNavigationLink(nav, 'skills.html', 'Skills', '');
    ensureNavigationLink(nav, 'highlights.html', 'My Highlights', '');
    ensureNavigationLink(nav, '/blogs', 'Blogs & Guides', '');
    ensureNavigationLink(nav, 'landscape.html', 'Landscape', '');
    ensureNavigationLink(nav, '/free-credits', 'Free Credits', '');
    ensureNavigationLink(nav, '/whats-new', "What's New", '');
    ensureNavigationLink(nav, 'certifications.html', 'Certifications', 'header-mobile-only');
    ensureNavigationLink(nav, 'sponsors.html', 'Sponsor us', 'header-mobile-only');
  }

  function linkKey(link) {
    return link.hasAttribute('data-newsletter-open') ? 'newsletter' : navigationKey(link.href);
  }

  function groupIndex(key) {
    for (var i = 0; i < NAV_GROUPS.length; i++) {
      if (NAV_GROUPS[i].keys.indexOf(key) >= 0) return i;
    }
    return NAV_GROUPS.length - 1;
  }

  function iconHtml(key) {
    return '<svg class="header-nav-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="square" aria-hidden="true" focusable="false"><path d="'
      + (NAV_ICONS[key] || NAV_ICONS.other) + '"/></svg>';
  }

  function decorateLink(link) {
    if (link.tagName !== 'A' || link.classList.contains('header-github') || link.querySelector('.header-nav-icon')) return;
    var key = linkKey(link);
    link.insertAdjacentHTML('afterbegin', iconHtml(key));
    if (key === 'free-credits.html') link.insertAdjacentHTML('beforeend', ' <span class="header-nav-pill">' + FREE_CREDITS_TOTAL + '</span>');
  }

  function groupNavigationLinks(nav) {
    var sections = NAV_GROUPS.map(function (group) {
      var section = document.createElement('div');
      section.className = 'header-nav-' + (group.label.toLowerCase() || 'more');
      if (group.label) {
        var label = document.createElement('span');
        label.className = 'header-nav-group';
        label.id = nav.id + '-' + group.label;
        label.textContent = group.label;
        section.setAttribute('role', 'group');
        section.setAttribute('aria-labelledby', label.id);
        section.appendChild(label);
      }
      nav.appendChild(section);
      return section;
    });
    function addLink(link) {
      decorateLink(link);
      sections[groupIndex(linkKey(link))].appendChild(link);
    }
    Array.prototype.forEach.call(nav.querySelectorAll('a:not(.header-github)'), addLink);
    return addLink;
  }

  function navigationKey(href) {
    var file = pageFile(href);
    if (file !== 'index.html') return file;
    try {
      return file + new URL(href, location.href).hash;
    } catch (_) {
      return file;
    }
  }

  function orderNavigationLinks(nav) {
    var links = Array.prototype.filter.call(nav.children, function (child) {
      return child.tagName === 'A' && !child.classList.contains('header-github');
    });
    var rank = function (link) {
      var index = NAV_ORDER.indexOf(navigationKey(link.href));
      return index < 0 ? NAV_ORDER.length : index;
    };
    var ordered = links.map(function (link, index) {
      return { link: link, rank: rank(link), index: index };
    }).sort(function (a, b) {
      return a.rank - b.rank || a.index - b.index;
    });
    var anchor = nav.querySelector('.header-github');
    ordered.forEach(function (entry) {
      nav.insertBefore(entry.link, anchor || null);
    });
  }

  function setupNavigation(header) {
    var inner = header.querySelector('.header-inner');
    var nav = header.querySelector('.header-nav');
    var logo = header.querySelector('.logo');
    if (!inner || !nav || !logo || inner.querySelector('.header-menu-toggle')) return;

    addNavigationLinks(nav);
    orderNavigationLinks(nav);
    syncCurrentPage(header);

    navId += 1;
    if (!nav.id) nav.id = 'siteNavigation' + navId;
    if (!nav.getAttribute('aria-label')) nav.setAttribute('aria-label', 'Primary');
    var addGroupedLink = groupNavigationLinks(nav);

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'header-menu-toggle';
    toggle.setAttribute('aria-controls', nav.id);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
    toggle.innerHTML = '<span class="header-menu-icon" aria-hidden="true">'
      + '<span></span><span></span><span></span></span>';

    var priorityNav = document.createElement('nav');
    priorityNav.className = 'header-priority-nav';
    priorityNav.setAttribute('aria-label', 'Quick links');
    priorityNav.hidden = true;
    inner.insertBefore(priorityNav, nav);

    var priorityEntries = [];
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (link) {
      var label = link.textContent.trim().toLowerCase();
      if (PRIORITY_LABELS.indexOf(label) < 0) return;
      var marker = document.createComment('header-priority-' + label);
      link.parentNode.insertBefore(marker, link);
      priorityEntries.push({ link: link, marker: marker });
    });

    var github = nav.querySelector('.header-github');
    if (github) {
      github.setAttribute('data-header-persistent', 'true');
      inner.insertBefore(github, nav.nextSibling);
    }
    inner.appendChild(toggle);
    inner.appendChild(nav);

    var tools = document.createElement('div');
    tools.className = 'header-mobile-tools';
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', 'Site tools');
    nav.appendChild(tools);

    if (!inner.querySelector('.search-toggle')) {
      var trigger = document.createElement('a');
      trigger.className = 'search-toggle';
      trigger.href = 'catalog.html#catalogSearch';
      trigger.setAttribute('aria-label', 'Search the course');
      trigger.setAttribute('data-cmd-palette', '');
      trigger.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>';
      inner.insertBefore(trigger, toggle);
      if (window.CmdPalette) {
        trigger.addEventListener('click', function (event) {
          event.preventDefault();
          window.CmdPalette.open();
        });
      }
    }
    if (!window.CmdPalette && !document.querySelector('script[src*="cmdpalette.js"]')) {
      var script = document.createElement('script');
      script.src = 'cmdpalette.js';
      document.head.appendChild(script);
    }

    var directChildren = Array.prototype.slice.call(inner.children);
    var search = directChildren.find(function (child) {
      return child.classList && child.classList.contains('search-toggle');
    });
    var narrow = window.matchMedia ? window.matchMedia(NARROW_HEADER_QUERY) : null;
    var compact = window.matchMedia ? window.matchMedia(COMPACT_HEADER_QUERY) : null;
    var open = false;

    function isMovableTool(child) {
      return child !== logo && child !== nav && child !== toggle && child !== priorityNav && child !== github && child !== search;
    }

    function appendTool(child) {
      var theme = tools.querySelector('.theme-toggle:not(.tts-toggle)');
      if (child.classList && child.classList.contains('tts-toggle') && theme) {
        tools.insertBefore(child, theme);
      } else {
        tools.appendChild(child);
      }
    }

    function moveToolsIntoMenu() {
      var children = Array.prototype.slice.call(inner.children);
      children.forEach(function (child) {
        if (isMovableTool(child)) appendTool(child);
      });
    }

    function movePriorityLinksOut() {
      var limit = compact && compact.matches ? COMPACT_PRIORITY_COUNT : priorityEntries.length;
      for (var i = 0; i < priorityEntries.length; i++) {
        var entry = priorityEntries[i];
        if (i < limit) priorityNav.appendChild(entry.link);
        else entry.marker.parentNode.insertBefore(entry.link, entry.marker.nextSibling);
      }
      priorityNav.hidden = priorityEntries.length === 0;
    }

    function restorePriorityLinks() {
      for (var i = 0; i < priorityEntries.length; i++) {
        var entry = priorityEntries[i];
        entry.marker.parentNode.insertBefore(entry.link, entry.marker.nextSibling);
      }
      priorityNav.hidden = true;
    }

    function setOpen(next, restoreFocus, animate) {
      open = !!next;
      header.classList.toggle('header-nav-open', open);
      nav.classList.toggle('header-nav-animate', open && !!animate);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      nav.hidden = !open;
      if (open) nav.scrollTop = 0;
      if (restoreFocus && !open) toggle.focus();
    }

    function syncLayout() {
      if (window.AIFSThemeMenu && typeof window.AIFSThemeMenu.close === 'function') window.AIFSThemeMenu.close();
      var isNarrow = narrow ? narrow.matches : false;
      var menuHadFocus = nav.contains(document.activeElement);
      var priorityHadFocus = priorityNav.contains(document.activeElement);
      if (isNarrow) restorePriorityLinks();
      else movePriorityLinksOut();
      moveToolsIntoMenu();
      setOpen(false, menuHadFocus || (isNarrow && priorityHadFocus));
    }

    toggle.addEventListener('click', function (event) { setOpen(!open, false, event.detail > 0); });
    toggle.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      setOpen(true, false);
      var firstLink = nav.querySelector('a:not([hidden])');
      if (firstLink) firstLink.focus();
    });
    document.addEventListener('focusin', function (event) {
      if (open && !header.contains(event.target) && !event.target.closest('#aifsThemeMenu, .lang-panel')) {
        setOpen(false, false);
      }
    });
    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) setOpen(false, false);
    });
    document.addEventListener('click', function (event) {
      if (open && !header.contains(event.target)) setOpen(false, false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && open && !event.defaultPrevented && !document.querySelector('.lang-panel:not([hidden]), #aifsThemeMenu:not([hidden])')) {
        event.preventDefault();
        setOpen(false, true);
      }
    });
    document.addEventListener('aifs:overlayopen', function (event) {
      if (open && event.detail && event.detail.source === 'palette') setOpen(false, false);
    });

    if (narrow) {
      if (typeof narrow.addEventListener === 'function') narrow.addEventListener('change', syncLayout);
      else if (typeof narrow.addListener === 'function') narrow.addListener(syncLayout);
    }
    if (compact && typeof compact.addEventListener === 'function') compact.addEventListener('change', syncLayout);

    if (typeof MutationObserver === 'function') {
      var observer = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            if (added[j].nodeType === 1 && isMovableTool(added[j])) appendTool(added[j]);
          }
        }
      });
      observer.observe(inner, { childList: true });
      new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            if (added[j].tagName === 'A') addGroupedLink(added[j]);
          }
        }
      }).observe(nav, { childList: true });
    }
    syncLayout();
  }

  var BANNER_KEY = 'aifs:banner:dismissed';
  var BANNER_ID = 'manuals-20261114';
  var BANNER_HTML = '<div class="site-banner-inner">'
    + '<span class="site-banner-tag">New</span>'
    + '<p class="site-banner-text">'
    + '<span class="site-banner-long">Detailed manuals for LangChain, Agent Substrate, vLLM, Miles, SGLang, A2A, Docker Sandboxes and Reverse Engineering. </span>'
    + '<span class="site-banner-short">Detailed manuals. </span>'
    + '<a class="site-banner-link" href="manuals.html">Read the manuals<span aria-hidden="true"> →</span></a>'
    + '</p>'
    + '<button type="button" class="site-banner-close" aria-label="Dismiss the manuals announcement">'
    + '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">'
    + '<path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" fill="none"/></svg>'
    + '</button></div>';

  function bannerDismissed() {
    try {
      return localStorage.getItem(BANNER_KEY) === BANNER_ID;
    } catch (_) {
      return false;
    }
  }

  function rememberBannerDismissed() {
    try {
      localStorage.setItem(BANNER_KEY, BANNER_ID);
    } catch (_) {}
  }

  function setupBanner() {
    var header = document.querySelector('.site-header');
    var root = document.documentElement;
    var banner = document.querySelector('.site-banner');
    if (!header || !header.parentNode || (banner && !banner.hasAttribute('data-announcement'))) return;
    if (root.hasAttribute('data-poster') || bannerDismissed()) {
      if (banner) banner.remove();
      return;
    }
    if (!banner) {
      banner = document.createElement('aside');
      banner.className = 'site-banner';
      banner.setAttribute('aria-label', 'Announcement');
      header.parentNode.insertBefore(banner, header);
    }
    banner.removeAttribute('data-announcement');
    banner.innerHTML = BANNER_HTML;
    adaptRouteTree(banner);
    root.classList.add('has-site-banner');

    var height = 0;
    var frame = 0;
    var previousOffset = -1;

    function syncOffset() {
      frame = 0;
      var offset = Math.max(0, height - (window.pageYOffset || root.scrollTop || 0));
      if (offset === previousOffset) return;
      previousOffset = offset;
      root.style.setProperty('--site-banner-offset', offset + 'px');
    }

    function requestSync() {
      if (previousOffset === 0 && window.pageYOffset >= height) return;
      if (!frame) frame = window.requestAnimationFrame(syncOffset);
    }

    function measure() {
      height = banner.offsetHeight;
      root.style.setProperty('--site-banner-h', height + 'px');
      syncOffset();
    }

    var resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (resizeObserver) resizeObserver.observe(banner);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', requestSync, { passive: true });
    measure();

    banner.querySelector('.site-banner-close').addEventListener('click', function () {
      rememberBannerDismissed();
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', requestSync);
      if (frame) window.cancelAnimationFrame(frame);
      var scrollY = window.pageYOffset || root.scrollTop || 0;
      banner.parentNode.removeChild(banner);
      root.classList.remove('has-site-banner');
      root.style.removeProperty('--site-banner-h');
      root.style.removeProperty('--site-banner-offset');
      if (scrollY > 0) window.scrollTo({ top: Math.max(0, scrollY - height), behavior: 'instant' });
      var logo = header.querySelector('.logo');
      if (logo) logo.focus();
    });
  }

  function setupTabBar() {
    if (document.querySelector('.site-tabbar') || !document.querySelector('.site-header')) return;
    if (document.documentElement.hasAttribute('data-poster') || document.querySelector('.lesson-layout')) return;
    var bar = document.createElement('nav');
    bar.className = 'site-tabbar';
    bar.setAttribute('aria-label', 'Sections');
    var current = currentSection();
    var html = '';
    for (var i = 0; i < TAB_ITEMS.length; i++) {
      var item = TAB_ITEMS[i];
      var active = pageFile(item.href) === current;
      html += '<a href="' + item.href + '"' + (active ? ' aria-current="page"' : '') + '>'
        + '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square" aria-hidden="true"><path d="' + item.icon + '"/></svg>'
        + '<span>' + item.label + '</span></a>';
    }
    bar.innerHTML = html;
    adaptRouteTree(bar);
    document.body.appendChild(bar);
    document.body.classList.add('has-site-tabbar');
  }

  function load() {
    setupBanner();
    setupTabBar();
    var headers = document.querySelectorAll('.site-header');
    for (var i = 0; i < headers.length; i++) setupNavigation(headers[i]);
    var footers = document.querySelectorAll('.footer-links');
    for (var j = 0; j < footers.length; j++) {
      ensureNavigationLink(footers[j], '/blogs', 'Blogs & Guides', '');
      ensureNavigationLink(footers[j], 'skills.html', 'Skills', '');
      ensureNavigationLink(footers[j], '/practice', 'Practice', '');
      ensureNavigationLink(footers[j], '/interviews', 'Interviews', '');
      ensureNavigationLink(footers[j], '/compare', 'Compare', '');
      ensureNavigationLink(footers[j], '/how-to', 'How-To Guides', '');
      ensureNavigationLink(footers[j], 'highlights.html', 'My Highlights', '');
    }
    loadStars();
    ensureThemeMenu();
    ensureNarration();
    // Fork: i18n.js is the only translator. ui-i18n.js reads the same `lang`
    // key and ?lang=zh, then applies upstream's Simplified zh/ui.json over the
    // zh-Hant dictionary and resets <html lang>.
    ensureNewsletter();
    ensureStarNudge();
  }

  setupRouteLinks();
  window.AIFSNavigation = { groups: NAV_GROUPS, order: NAV_ORDER, total: FREE_CREDITS_TOTAL, groupIndex: groupIndex, iconHtml: iconHtml };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', load);
  } else {
    load();
  }
})();
