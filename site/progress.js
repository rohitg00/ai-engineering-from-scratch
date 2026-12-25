/**
 * Local-only progress tracker.
 *
 * Stores everything in the learner's browser. No account, server, or network
 * request is involved. Version 2 keeps lesson work and quiz understanding as
 * separate signals while preserving version 1 completion history.
 *
 *   aifs:progress:v2 = {
 *     schemaVersion: 2,
 *     lessons: {
 *       "<lesson-path>": {
 *         answers: { "<qid>": { picked, correct, t } },
 *         quizPassedAt: number | null,
 *         checkpoints: {
 *           readAt: number | null,
 *           builtAt: number | null,
 *           ranAt: number | null,
 *           evidenceAt: number | null
 *         },
 *         checkpointSources: { "<checkpoint>": string },
 *         completedAt: number | null,
 *         completionSource: string,
 *         visitedAt: number
 *       }
 *     },
 *     updatedAt: number
 *   }
 */
(function (root) {
  'use strict';

  var COURSE_LESSON = /^phases\/([a-z0-9][a-z0-9-]*)\/([a-z0-9][a-z0-9-]*)$/;

  function isStaticPreview() {
    var current = root && root.location || {};
    var hostname = String(current.hostname || '').toLowerCase();
    return current.protocol === 'file:' || hostname === 'localhost' || hostname === '127.0.0.1' ||
      hostname === '::1' || hostname === '[::1]';
  }

  function lessonUrl(path, query) {
    var extras = query || {};
    var pairs = Object.keys(extras).filter(function (name) { return extras[name]; }).map(function (name) {
      return encodeURIComponent(name) + '=' + encodeURIComponent(extras[name]);
    });
    var match = COURSE_LESSON.exec(path || '');
    if (!match || isStaticPreview()) {
      return 'lesson?path=' + encodeURIComponent(path) + (pairs.length ? '&' + pairs.join('&') : '');
    }
    return '/learn/' + match[1].replace(/^\d+-/, '') + '/' + match[2].replace(/^\d+-/, '') +
      (pairs.length ? '?' + pairs.join('&') : '');
  }

  if (typeof module === 'object' && module.exports) module.exports = { lessonUrl: lessonUrl };
  if (root) root.AIFSLessonUrl = lessonUrl;
}(typeof window !== 'undefined' ? window : null));

(function () {
  'use strict';

  if (typeof window === 'undefined') return;

  var STORAGE_KEY = 'aifs:progress:v2';
  var LEGACY_STORAGE_KEY = 'aifs:progress:v1';
  var CHECKPOINT_FIELDS = {
    read: 'readAt',
    built: 'builtAt',
    ran: 'ranAt',
    evidence: 'evidenceAt'
  };
  var SOURCE_LIMIT = 40;
  var listeners = [];

  function emptyCheckpoints() {
    return { readAt: null, builtAt: null, ranAt: null, evidenceAt: null };
  }

  function emptyLesson() {
    return {
      answers: {},
      quizPassedAt: null,
      checkpoints: emptyCheckpoints(),
      checkpointSources: {},
      completedAt: null,
      completionSource: '',
      visitedAt: 0
    };
  }

  function emptyState() {
    return { schemaVersion: 2, lessons: {}, updatedAt: 0 };
  }

  function timestamp(value) {
    return Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null;
  }

  function cleanSource(value) {
    return typeof value === 'string' ? value.trim().slice(0, SOURCE_LIMIT) : '';
  }

  function normalizeSources(raw, checkpoints) {
    var sources = {};
    if (!raw || typeof raw !== 'object') return sources;
    for (var name in CHECKPOINT_FIELDS) {
      var source = cleanSource(raw[name]);
      if (source && checkpoints[CHECKPOINT_FIELDS[name]]) sources[name] = source;
    }
    return sources;
  }

  function normalizeLesson(raw, fromLegacy) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var checkpoints = raw.checkpoints && typeof raw.checkpoints === 'object'
      ? raw.checkpoints
      : {};
    var legacyCompletion = timestamp(raw.completedAt);
    var lesson = {
      answers: raw.answers && typeof raw.answers === 'object' ? raw.answers : {},
      quizPassedAt: timestamp(raw.quizPassedAt) || (fromLegacy ? legacyCompletion : null),
      checkpoints: {
        readAt: timestamp(checkpoints.readAt),
        builtAt: timestamp(checkpoints.builtAt),
        ranAt: timestamp(checkpoints.ranAt),
        evidenceAt: timestamp(checkpoints.evidenceAt)
      },
      completedAt: legacyCompletion,
      completionSource: String(raw.completionSource || (fromLegacy && legacyCompletion ? 'migrated-v1' : '')),
      visitedAt: timestamp(raw.visitedAt) || 0
    };
    lesson.checkpointSources = normalizeSources(raw.checkpointSources, lesson.checkpoints);
    if (raw.quizVersion !== undefined) lesson.quizVersion = raw.quizVersion;
    return lesson;
  }

  function normalizeState(raw, fromLegacy) {
    var state = emptyState();
    if (!raw || typeof raw !== 'object' || !raw.lessons || typeof raw.lessons !== 'object') return state;
    for (var path in raw.lessons) {
      if (!Object.prototype.hasOwnProperty.call(raw.lessons, path)) continue;
      state.lessons[path] = normalizeLesson(raw.lessons[path], fromLegacy);
    }
    state.updatedAt = timestamp(raw.updatedAt) || 0;
    return state;
  }

  // Keep the serialized snapshot so a failed edit cannot mutate the fallback.
  var lastSaved = null;
  var readable = true;

  function parseStored(raw) {
    try { return raw ? JSON.parse(raw) : null; } catch (_) { return null; }
  }

  function persistWithoutNotification(state) {
    if (!readable) return false;
    try {
      var raw = JSON.stringify(state);
      localStorage.setItem(STORAGE_KEY, raw);
      lastSaved = raw;
      return true;
    } catch (_) {
      return false;
    }
  }

  function read() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var current = parseStored(raw);
      var legacy = current ? null : parseStored(localStorage.getItem(LEGACY_STORAGE_KEY));
    } catch (_) {
      readable = false;
      return normalizeState(parseStored(lastSaved), false);
    }
    readable = true;
    lastSaved = current ? raw : null;
    if (current) return normalizeState(current, false);
    if (!legacy) return emptyState();
    var migrated = normalizeState(legacy, true);
    if (!persistWithoutNotification(migrated)) lastSaved = JSON.stringify(migrated);
    return migrated;
  }

  function notify(state) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](state); } catch (_) {}
    }
  }

  function write(state) {
    state.schemaVersion = 2;
    state.updatedAt = Date.now();
    var saved = persistWithoutNotification(state);
    notify(saved ? state : read());
    return saved;
  }

  function ensureLesson(state, path) {
    if (!state.lessons[path]) state.lessons[path] = emptyLesson();
    else state.lessons[path] = normalizeLesson(state.lessons[path], false);
    return state.lessons[path];
  }

  function recordVisit(path) {
    if (!path) return;
    var state = read();
    ensureLesson(state, path).visitedAt = Date.now();
    write(state);
  }

  function recordAnswer(path, qid, picked, correct) {
    if (!path || !qid) return;
    var state = read();
    var lesson = ensureLesson(state, path);
    lesson.answers[qid] = { picked: picked, correct: !!correct, t: Date.now() };
    write(state);
  }

  function markQuizPassed(path) {
    if (!path) return;
    var state = read();
    var lesson = ensureLesson(state, path);
    if (lesson.quizPassedAt) return;
    lesson.quizPassedAt = Date.now();
    write(state);
  }

  function unmarkQuizPassed(path) {
    if (!path) return;
    var state = read();
    var lesson = ensureLesson(state, path);
    if (!lesson.quizPassedAt) return;
    lesson.quizPassedAt = null;
    write(state);
  }

  function setCheckpoint(path, checkpoint, complete, source) {
    var field = CHECKPOINT_FIELDS[checkpoint];
    if (!path || !field) return;
    var state = read();
    var lesson = ensureLesson(state, path);
    var done = complete !== false;
    var wasDone = !!lesson.checkpoints[field];
    var previous = lesson.checkpointSources[checkpoint] || '';
    var next = '';
    if (done) next = source === undefined && wasDone ? previous : cleanSource(source);
    if (done === wasDone && next === previous) return;
    if (done !== wasDone) lesson.checkpoints[field] = done ? Date.now() : null;
    if (next) lesson.checkpointSources[checkpoint] = next;
    else delete lesson.checkpointSources[checkpoint];
    write(state);
  }

  function toggleCheckpoint(path, checkpoint) {
    var field = CHECKPOINT_FIELDS[checkpoint];
    if (!path || !field) return;
    var lesson = getLessonProgress(path);
    setCheckpoint(path, checkpoint, !lesson.checkpoints[field]);
  }

  function setLessonComplete(path, done, source) {
    if (!path) return false;
    var state = read();
    var lesson = ensureLesson(state, path);
    if (!!lesson.completedAt === done) {
      // Another tab may have saved this change before its storage event arrived.
      var saved = readable;
      notify(state);
      return saved;
    }
    lesson.completedAt = done ? Date.now() : null;
    lesson.completionSource = done ? String(source || 'learner') : '';
    return write(state);
  }

  function markLessonComplete(path, source) {
    return setLessonComplete(path, true, source);
  }

  function unmarkLessonComplete(path) {
    return setLessonComplete(path, false);
  }

  function getLessonProgress(path) {
    if (!path) return null;
    var state = read();
    return state.lessons[path] ? normalizeLesson(state.lessons[path], false) : emptyLesson();
  }

  function isLessonComplete(path) {
    var progress = getLessonProgress(path);
    return !!(progress && progress.completedAt);
  }

  function hasLessonActivity(path) {
    var progress = getLessonProgress(path);
    if (!progress) return false;
    var checkpoints = progress.checkpoints || emptyCheckpoints();
    return !!(
      progress.visitedAt ||
      progress.quizPassedAt ||
      progress.completedAt ||
      Object.keys(progress.answers || {}).length ||
      checkpoints.readAt || checkpoints.builtAt || checkpoints.ranAt || checkpoints.evidenceAt
    );
  }

  function countCompletedFromUrls(urls) {
    var state = read();
    var n = 0;
    for (var i = 0; i < urls.length; i++) {
      var path = extractPath(urls[i]);
      if (path && state.lessons[path] && state.lessons[path].completedAt) n++;
    }
    return n;
  }

  function extractPath(url) {
    if (!url) return '';
    var match = String(url).match(/(phases\/[^/]+\/[^/]+)\/?/);
    return match ? match[1] : '';
  }

  function completedLessonPaths(snapshot) {
    var state = snapshot || read();
    var paths = [];
    for (var path in state.lessons) {
      if (state.lessons[path].completedAt) paths.push(path);
    }
    return paths;
  }

  function reviewLessonPaths() {
    var state = read();
    return Object.keys(state.lessons).filter(function (path) {
      var answers = state.lessons[path].answers;
      return Object.keys(answers).some(function (qid) { return answers[qid] && answers[qid].correct === false; });
    });
  }

  function lastVisited(prefix, accept) {
    var state = read();
    var last = null;
    var at = 0;
    for (var path in state.lessons) {
      if (!Object.prototype.hasOwnProperty.call(state.lessons, path)) continue;
      if (prefix && path.indexOf(prefix) !== 0) continue;
      if (accept && !accept(path)) continue;
      var visited = state.lessons[path].visitedAt || 0;
      if (visited > at) {
        at = visited;
        last = path;
      }
    }
    return last;
  }

  function totalCompleted() {
    var state = read();
    var n = 0;
    for (var path in state.lessons) {
      if (state.lessons[path].completedAt) n++;
    }
    return n;
  }

  function reset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      lastSaved = null;
    } catch (_) {}
    notify(read());
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      var index = listeners.indexOf(fn);
      if (index >= 0) listeners.splice(index, 1);
    };
  }

  window.addEventListener('storage', function (event) {
    if (event.key !== STORAGE_KEY && event.key !== LEGACY_STORAGE_KEY) return;
    notify(read());
  });

  window.AIFSProgress = {
    recordVisit: recordVisit,
    recordAnswer: recordAnswer,
    markQuizPassed: markQuizPassed,
    unmarkQuizPassed: unmarkQuizPassed,
    setCheckpoint: setCheckpoint,
    toggleCheckpoint: toggleCheckpoint,
    markLessonComplete: markLessonComplete,
    unmarkLessonComplete: unmarkLessonComplete,
    getLessonProgress: getLessonProgress,
    isLessonComplete: isLessonComplete,
    hasLessonActivity: hasLessonActivity,
    countCompletedFromUrls: countCompletedFromUrls,
    extractPath: extractPath,
    totalCompleted: totalCompleted,
    completedLessonPaths: completedLessonPaths,
    reviewLessonPaths: reviewLessonPaths,
    lastVisited: lastVisited,
    reset: reset,
    onChange: onChange
  };
}());
