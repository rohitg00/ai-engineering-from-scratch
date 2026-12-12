(function () {
  var root = document.documentElement;
  initCopyButton();
  document.addEventListener('DOMContentLoaded', function () {
    initThemeToggle();
    initStartLink();
    populateCurriculumSummary();
    initCurriculum();
    initModal();
  });

  function initStartLink() {
    var link = document.getElementById('mastheadStart');
    var label = document.getElementById('mastheadStartLabel');
    if (!link || !label) return;
    var startHref = link.getAttribute('href');
    var startLabel = label.textContent;

    var published = publishedLessons();

    function publishedLessons() {
      if (typeof PHASES === 'undefined' || !Array.isArray(PHASES) || !window.AIFSProgress) return null;
      var paths = new Set();
      for (var i = 0; i < PHASES.length; i++) {
        var lessons = PHASES[i].lessons || [];
        for (var j = 0; j < lessons.length; j++) {
          var path = lessons[j].url ? window.AIFSProgress.extractPath(lessons[j].url) : '';
          if (path) paths.add(path);
        }
      }
      return paths;
    }

    function lastVisitedLesson() {
      var state = null;
      try { state = JSON.parse(localStorage.getItem('aifs:progress:v2') || 'null'); } catch (_) {}
      var lessons = state && state.lessons || {};
      var last = '';
      var at = 0;
      for (var path in lessons) {
        var visited = lessons[path] && lessons[path].visitedAt || 0;
        if (visited <= at || !/^phases\/[a-z0-9-]+\/[a-z0-9-]+$/.test(path)) continue;
        if (published && !published.has(path)) continue;
        at = visited;
        last = path;
      }
      return last;
    }

    function syncStartLink() {
      var step = window.AIFSNextStep && window.AIFSNextStep.step();
      if (step && step.path) {
        link.setAttribute('href', step.href);
        label.textContent = 'Next lesson';
        return;
      }
      var last = lastVisitedLesson();
      var href = startHref;
      if (last) href = window.AIFSLessonUrl ? window.AIFSLessonUrl(last) : 'lesson?path=' + encodeURIComponent(last);
      link.setAttribute('href', href);
      label.textContent = last ? 'Resume lesson' : startLabel;
    }

    function refreshStart() {
      syncStartLink();
      if (window.AIFSNextStep) {
        window.AIFSNextStep.render(document.getElementById('homeNextStep'), { onRender: syncStartLink });
      }
    }
    refreshStart();
    if (!window.AIFSNextStep && window.AIFSProgress) window.AIFSProgress.onChange(syncStartLink);
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) refreshStart();
    });
  }

  function populateCurriculumSummary() {
    if (typeof PHASES === 'undefined' || !Array.isArray(PHASES)) return;
    var lessonTotal = PHASES.reduce(function (total, phase) {
      return total + (Array.isArray(phase.lessons) ? phase.lessons.length : 0);
    }, 0);
    var lessonLabel = countLabel(lessonTotal, 'lesson', 'lessons');
    var phaseLabel = countLabel(PHASES.length, 'phase', 'phases');
    var values = {
      mastheadLessonCount: lessonLabel,
      mastheadPhaseCount: phaseLabel,
      prefacePhaseCount: phaseLabel,
      tocLessonCount: lessonLabel,
      tocPhaseCount: phaseLabel
    };
    Object.keys(values).forEach(function (id) {
      var target = document.getElementById(id);
      if (target) target.textContent = values[id];
    });
  }

  function updateThemeIcon() {
    var icon = document.getElementById('themeIcon');
    if (!icon) return;
    var theme = root.getAttribute('data-theme');
    icon.textContent = theme === 'light' ? 'N' : 'D';
  }

  function initThemeToggle() {
    var btn = document.getElementById('themeToggle');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var current = root.getAttribute('data-theme');
      var next = current === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (_) {}
      updateThemeIcon();
    });
    updateThemeIcon();
  }

  var completed = new Set(window.AIFSProgress ? window.AIFSProgress.completedLessonPaths() : []);

  function initCurriculum() {
    var grid = document.getElementById('phasesGrid');
    if (!grid) return;
    if (typeof PHASES === 'undefined' || !PHASES.length) {
      grid.innerHTML = '<p>Unable to load the curriculum. <a href="catalog.html">Open the catalog</a></p>';
      return;
    }
    grid.innerHTML = PHASES.map(function (phase, index) {
      return '<button type="button" class="phase-card" data-phase="' + index + '" aria-haspopup="dialog">' +
        '<span class="phase-card-num" dir="ltr">Phase ' + String(phase.id).padStart(2, '0') + '</span>' +
        '<span class="phase-card-name">' + escapeHtml(phase.name) + '</span>' +
        '<span class="phase-card-desc">' + escapeHtml(phase.desc) + '</span>' +
        '<span class="phase-card-foot"></span></button>';
    }).join('');
    updateProgress();

    var filters = document.querySelector('.phase-filters');
    filters.hidden = false;
    filters.addEventListener('click', function (event) {
      var active = event.target.closest('button');
      if (!active) return;
      filters.querySelectorAll('button').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button === active));
      });
      var ids = active.dataset.phases.split(' ');
      grid.querySelectorAll('.phase-card').forEach(function (card) {
        var id = PHASES[card.dataset.phase].id;
        card.hidden = ids[0] !== 'all' && !ids.includes(String(id));
      });
    });
  }

  function updateProgress() {
    var nextMarked = false;
    document.querySelectorAll('#phasesGrid .phase-card').forEach(function (card) {
      var lessons = PHASES[card.dataset.phase].lessons;
      var total = lessons.length;
      var done = 0;
      if (completed.size) {
        lessons.forEach(function (lesson) {
          if (completed.has(window.AIFSProgress.extractPath(lesson.url))) done++;
        });
      }
      var count = done ? done + ' / ' + total : countLabel(total, 'lesson', 'lessons');
      var action = '';
      if (done && done === total) action = 'Done';
      else if (done) action = 'Continue';
      else if (!nextMarked && total) action = 'Start here';
      if (done < total) nextMarked = true;
      card.querySelector('.phase-card-foot').innerHTML =
        '<span class="phase-card-count">' + count + '</span>' +
        (action ? '<span class="phase-card-action">' + action + '</span>' : '') +
        (done ? '<span class="phase-card-bar" aria-hidden="true"><span style="transform:scaleX(' + done / total + ')"></span></span>' : '');
    });
  }

  function initModal() {
    var overlay = document.getElementById('modalOverlay');
    var modal = document.getElementById('modal');
    var closeBtn = document.getElementById('modalClose');
    if (!overlay || !modal || !closeBtn) return;

    overlay.setAttribute('aria-hidden', 'true');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'modalTitle');
    modal.setAttribute('aria-describedby', 'modalDesc');
    closeBtn.setAttribute('aria-label', 'Close phase details');

    document.getElementById('phasesGrid').addEventListener('click', function (e) {
      var row = e.target.closest('.phase-card');
      if (row) openModal(Number(row.dataset.phase), e.detail === 0);
    });
    document.getElementById('modalLessons').addEventListener('click', function (e) {
      var button = e.target.closest('.modal-lesson-toggle');
      if (!button || !window.AIFSProgress) return;
      var path = button.dataset.path;
      var wasDone = completed.has(path);
      if (wasDone) window.AIFSProgress.unmarkLessonComplete(path);
      else window.AIFSProgress.markLessonComplete(path);
      document.getElementById('modalSaveStatus').textContent = completed.has(path) === wasDone
        ? 'Progress not saved. Check browser storage and try again.'
        : 'Progress saved in browser only';
    });

    closeBtn.addEventListener('click', function () { closeModal(false); });
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var activeSearch = document.getElementById('modalSearch');
        if (activeSearch && document.activeElement === activeSearch && activeSearch.value) {
          activeSearch.value = '';
          if (currentPhaseIdx >= 0 && PHASES[currentPhaseIdx]) {
            renderModalLessons(PHASES[currentPhaseIdx]);
          }
          return;
        }
        closeModal(true);
        return;
      }
      if (e.key !== 'Tab' || !overlay.classList.contains('open')) return;
      var focusable = modal.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    var resetBtn = document.getElementById('modalReset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (!window.AIFSProgress) return;
        var ok = window.confirm('Clear all your local progress (quiz answers and completed lessons)? This cannot be undone.');
        if (!ok) return;
        window.AIFSProgress.reset();
      });
    }

    var searchInput = document.getElementById('modalSearch');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        if (currentPhaseIdx >= 0 && PHASES[currentPhaseIdx]) {
          renderModalLessons(PHASES[currentPhaseIdx]);
        }
      });
    }
  }

  var currentPhaseIdx = -1;
  var modalReturnFocus = null;
  var modalReturnPhase = null;

  function phaseRow(idx) {
    return document.querySelector('.phase-card[data-phase="' + idx + '"]');
  }

  function openModal(idx, fromKeyboard) {
    var p = PHASES[idx];
    if (!p) return;
    currentPhaseIdx = idx;
    modalReturnFocus = phaseRow(idx);
    modalReturnPhase = idx;

    document.getElementById('modalPhaseNum').textContent = 'PHASE ' + String(p.id).padStart(2, '0');
    document.getElementById('modalTitle').textContent = p.name;
    document.getElementById('modalSaveStatus').textContent = 'Progress saved in browser only';
    document.getElementById('modalDesc').textContent = p.desc;
    var searchInput = document.getElementById('modalSearch');
    if (searchInput) searchInput.value = '';
    var hubLink = document.getElementById('modalPhaseLink');
    if (hubLink) {
      hubLink.hidden = !p.hub;
      if (p.hub) {
        hubLink.setAttribute('href', p.hub);
        hubLink.textContent = 'Open the ' + p.name + ' overview';
      }
    }

    renderModalLessons(p);

    var overlay = document.getElementById('modalOverlay');
    overlay.classList.toggle('no-motion', !!fromKeyboard);
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(function () {
      var close = document.getElementById('modalClose');
      if (close) close.focus();
      overlay.classList.remove('no-motion');
    });
  }

  function renderModalLessons(p) {
    var container = document.getElementById('modalLessons');
    if (!container) return;
    var searchWrap = document.getElementById('modalSearchWrap');
    if (searchWrap) searchWrap.hidden = !p.lessons || p.lessons.length === 0;

    var hasProgress = !!window.AIFSProgress;
    var userDone = 0;
    var html = '';
    var searchInput = document.getElementById('modalSearch');
    var query = searchInput ? (searchInput.value || '').toLowerCase().trim() : '';

    for (var i = 0; i < p.lessons.length; i++) {
      var l = p.lessons[i];
      var pathMatch = l.url ? l.url.match(/(phases\/[^/]+\/[^/]+)\/?$/) : null;
      var lessonPath = pathMatch ? pathMatch[1] : '';
      var userComplete = hasProgress && lessonPath && completed.has(lessonPath);
      if (userComplete) userDone++;
      if (query && (l.name || '').toLowerCase().indexOf(query) === -1) continue;

      var canOpen = (l.status === 'complete' || userComplete) && lessonPath;
      var lessonUrl = canOpen ? window.AIFSLessonUrl(lessonPath) : '';
      var lessonLabel = escapeHtml(l.name);
      var lessonMeta = '<span class="modal-lesson-meta"><span class="modal-lesson-type" data-type="' + escapeHtml(l.type) + '"' + (l.combines ? ' title="Combines: ' + escapeHtml(l.combines) + '"' : '') + '>' + escapeHtml(l.type) + '</span><span aria-hidden="true">·</span><span class="modal-lesson-lang">' + escapeHtml(l.lang) + '</span></span>';

      var lessonCopy = '<span class="modal-lesson-copy"><span class="modal-lesson-name" dir="auto" title="' + lessonLabel + '">' + lessonLabel + '</span>' + lessonMeta + '</span>';

      html += '<div class="modal-lesson' + (userComplete ? ' user-done' : '') + '">';
      if (canOpen) {
        html += '<a href="' + lessonUrl + '" class="modal-lesson-open" aria-label="Open lesson: ' + lessonLabel + '">';
        html += lessonCopy;
        html += '<span class="modal-lesson-cta">' + (userComplete ? 'Review' : 'Open lesson') + '<span aria-hidden="true">→</span></span></a>';
      } else {
        html += '<span class="modal-lesson-open is-unavailable" aria-disabled="true">';
        html += lessonCopy;
        html += '<span class="modal-lesson-cta">Coming soon</span></span>';
      }

      var toggleHtml = '';
      if (hasProgress && canOpen) {
        toggleHtml = '<button type="button" class="modal-lesson-toggle' + (userComplete ? ' done' : '') + '" data-path="' + lessonPath + '" title="' + (userComplete ? 'Mark as not done' : 'Mark complete') + '" aria-label="' + (userComplete ? 'Mark as not done' : 'Mark complete') + '"><span class="modal-lesson-check" aria-hidden="true">' + (userComplete ? '✓' : '') + '</span><span class="modal-lesson-toggle-label">' + (userComplete ? 'Done' : 'Mark done') + '</span></button>';
      }
      html += toggleHtml;
      html += '</div>';
    }

    if (!html) {
      html = query
        ? '<p class="modal-lessons-empty" role="status">No lessons match “' + escapeHtml(query) + '”.</p>'
        : '<p class="modal-lessons-empty">No lessons are published in this phase yet.</p>';
    }
    container.innerHTML = html;

    var progEl = document.getElementById('modalProgress');
    var barEl = document.getElementById('modalProgressBar');
    var barFill = document.getElementById('modalProgressBarFill');
    if (hasProgress && p.lessons.length > 0) {
      var pct = Math.round((userDone / p.lessons.length) * 100);
      if (progEl) {
        progEl.style.display = '';
        progEl.innerHTML = '<span><strong class="modal-progress-count">' + formatCount(userDone) + '</strong> of ' + countLabel(p.lessons.length, 'lesson', 'lessons') + ' complete</span><span class="modal-progress-pct">' + pct + '%</span>';
      }
      if (barEl && barFill) {
        barEl.style.display = '';
        barEl.setAttribute('role', 'progressbar');
        barEl.setAttribute('aria-label', p.name + ' progress');
        barEl.setAttribute('aria-valuemin', '0');
        barEl.setAttribute('aria-valuemax', '100');
        barEl.setAttribute('aria-valuenow', String(pct));
        barFill.style.transform = 'scaleX(' + (pct / 100) + ')';
      }
    } else {
      if (progEl) progEl.style.display = 'none';
      if (barEl) barEl.style.display = 'none';
    }
  }

  if (window.AIFSProgress) {
    function refreshProgress(state) {
      completed = new Set(window.AIFSProgress.completedLessonPaths(state));
      if (currentPhaseIdx >= 0 && PHASES[currentPhaseIdx]) {
        var focused = document.activeElement;
        var focusedPath = focused && focused.classList && focused.classList.contains('modal-lesson-toggle') ? focused.getAttribute('data-path') : '';
        renderModalLessons(PHASES[currentPhaseIdx]);
        var again = focusedPath ? document.querySelector('#modalLessons .modal-lesson-toggle[data-path="' + focusedPath + '"]') : null;
        if (again) again.focus();
      }
      updateProgress();
    }
    window.AIFSProgress.onChange(refreshProgress);
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) refreshProgress();
    });
  }

  function closeModal(fromKeyboard) {
    var overlay = document.getElementById('modalOverlay');
    if (!overlay || !overlay.classList.contains('open')) return;
    overlay.classList.toggle('no-motion', !!fromKeyboard);
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    var returnTo = modalReturnFocus && modalReturnFocus.isConnected ? modalReturnFocus : null;
    if (!returnTo && modalReturnPhase !== null) returnTo = phaseRow(modalReturnPhase);
    if (returnTo && typeof returnTo.focus === 'function') returnTo.focus();
    modalReturnFocus = null;
    modalReturnPhase = null;
    currentPhaseIdx = -1;
    requestAnimationFrame(function () {
      overlay.classList.remove('no-motion');
    });
  }

  // One clipboard implementation for every copy chip on the site: debounced
  // copied-state revert, execCommand fallback when the async API is denied.
  function wireCopyButton(btn, label, getText) {
    if (!btn || !label) return;
    var revertTimer = null;
    var defaultLabel = label.textContent || 'copy';
    var defaultAriaLabel = btn.getAttribute('aria-label') || 'Copy command';
    function resetCopyState() {
      label.textContent = defaultLabel;
      btn.classList.remove('copied');
      btn.setAttribute('aria-label', defaultAriaLabel);
    }
    function scheduleReset() {
      if (revertTimer) clearTimeout(revertTimer);
      revertTimer = setTimeout(resetCopyState, 1500);
    }
    function confirmCopied() {
      label.textContent = 'copied';
      btn.classList.add('copied');
      btn.setAttribute('aria-label', 'Command copied');
      scheduleReset();
    }
    function reportCopyFailure() {
      label.textContent = 'retry';
      btn.classList.remove('copied');
      btn.setAttribute('aria-label', 'Copy failed. Try again');
      scheduleReset();
    }
    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.width = '1px';
      ta.style.height = '1px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (copied) confirmCopied();
      else reportCopyFailure();
    }
    btn.addEventListener('click', function () {
      var text = getText();
      if (!text) {
        reportCopyFailure();
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(confirmCopied).catch(function () { fallbackCopy(text); });
      } else {
        fallbackCopy(text);
      }
    });
  }

  function initCopyButton() {
    var code = document.getElementById('cloneCmd');
    if (code) {
      wireCopyButton(
        document.getElementById('copyBtn'),
        document.getElementById('copyBtnLabel'),
        function () { return code.textContent; }
      );
    }
    var installBtn = document.getElementById('installCopy');
    if (installBtn) {
      wireCopyButton(
        installBtn,
        document.getElementById('installCopyLabel'),
        function () { return installBtn.getAttribute('data-cmd'); }
      );
    }
  }

  function formatCount(value) {
    return (Number(value) || 0).toLocaleString('en');
  }

  function countLabel(value, singular, plural) {
    return formatCount(value) + ' ' + (Number(value) === 1 ? singular : plural);
  }

  function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str == null ? '' : str;
    return div.innerHTML.replace(/"/g, '&quot;');
  }
})();
