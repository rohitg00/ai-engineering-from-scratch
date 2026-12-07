(function (root) {
  'use strict';

  var ANNOTATIONS = { readOnlyHint: true };
  var KINDS = ['all', 'lesson', 'project'];

  function modelContext(win) {
    var candidates = [win.document && win.document.modelContext, win.navigator && win.navigator.modelContext];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && typeof candidates[i].registerTool === 'function') return candidates[i];
    }
    return null;
  }

  function sameOrigin(win, target) {
    var url = new URL(target, win.location.origin);
    if (url.origin !== win.location.origin) throw new Error('Only pages on ' + win.location.origin + ' can be opened.');
    return url;
  }

  function getJson(win, target, params, options) {
    var url = sameOrigin(win, target);
    Object.keys(params).forEach(function (key) {
      if (params[key] !== undefined && params[key] !== null && params[key] !== '') url.searchParams.set(key, String(params[key]));
    });
    var init = { headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (options && options.signal) init.signal = options.signal;
    return win.fetch(url.href, init).then(function (response) {
      return response.json().catch(function () { return null; }).then(function (body) {
        if (!response.ok) throw new Error((body && (body.detail || body.title)) || 'Request failed with status ' + response.status + '.');
        return body;
      });
    });
  }

  function lessonPath(url) {
    var match = /\/tree\/main\/(phases\/[^/]+\/[^/]+)\/?$/.exec(String(url || ''));
    return match ? match[1] : null;
  }

  function phaseList(win) {
    var phases = win.PHASES;
    if (Array.isArray(phases)) return phases;
    return typeof PHASES !== 'undefined' && Array.isArray(PHASES) ? PHASES : null;
  }

  function tools(win) {
    var list = [
      {
        name: 'search_course',
        title: 'Search the course',
        description: 'Search AI Engineering from Scratch lessons, glossary terms, manuals, practice tasks, and interview questions. Returns ranked Markdown passages, each with the URL of its page.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', minLength: 1, maxLength: 300, description: 'Keywords or a natural-language question.' },
            limit: { type: 'integer', minimum: 1, maximum: 20, default: 8, description: 'Maximum number of passages.' }
          },
          required: ['query'],
          additionalProperties: false
        },
        annotations: ANNOTATIONS,
        execute: function (input, options) {
          return getJson(win, '/.well-known/search', { q: input.query, limit: input.limit }, options);
        }
      },
      {
        name: 'list_course_catalog',
        title: 'List lessons and projects',
        description: 'List published lessons and projects with their resource path, page URL, and source link. Every word in query must match the title, description, or path. Page through results with offset.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', maxLength: 200, default: '', description: 'Words to match; empty lists everything.' },
            kind: { type: 'string', enum: KINDS, default: 'all', description: 'Resource category to include.' },
            limit: { type: 'integer', minimum: 1, maximum: 50, default: 10, description: 'Maximum number of results.' },
            offset: { type: 'integer', minimum: 0, maximum: 10000, default: 0, description: 'Zero-based offset; use nextOffset to continue.' }
          },
          additionalProperties: false
        },
        annotations: ANNOTATIONS,
        execute: function (input, options) {
          var args = input || {};
          return getJson(win, '/api/v1/catalog', { q: args.query, kind: args.kind, limit: args.limit, offset: args.offset }, options);
        }
      },
      {
        name: 'read_lesson_markdown',
        title: 'Read a lesson as Markdown',
        description: 'Read the original Markdown of a lesson or project by the exact path returned by list_course_catalog or list_phases, for example phases/00-setup-and-tooling/01-dev-environment.',
        inputSchema: {
          type: 'object',
          properties: {
            path: { type: 'string', minLength: 1, maxLength: 240, description: 'Exact resource path.' }
          },
          required: ['path'],
          additionalProperties: false
        },
        annotations: ANNOTATIONS,
        execute: function (input, options) {
          return getJson(win, '/api/v1/resource', { path: input.path }, options).then(function (resource) {
            return { path: resource.path, title: resource.title, url: resource.url, markdown: resource.markdown };
          });
        }
      },
      {
        name: 'open_course_page',
        title: 'Open a course page',
        description: 'Navigate this tab to a page on this site, such as a lesson URL returned by another tool. Only same-site pages open.',
        inputSchema: {
          type: 'object',
          properties: {
            url: { type: 'string', minLength: 1, maxLength: 2048, description: 'A path such as /learn/setup-and-tooling/dev-environment, or a full URL on this site.' }
          },
          required: ['url'],
          additionalProperties: false
        },
        annotations: { readOnlyHint: false },
        execute: function (input) {
          var url = sameOrigin(win, input.url);
          win.location.assign(url.href);
          return Promise.resolve({ opened: url.href });
        }
      }
    ];
    if (phaseList(win)) {
      list.push({
        name: 'list_phases',
        title: 'List course phases',
        description: 'List the phases of the course with their lesson counts, or the lessons of one phase with the path read_lesson_markdown accepts.',
        inputSchema: {
          type: 'object',
          properties: {
            phase: { type: 'integer', minimum: 0, maximum: 99, description: 'Phase number; omit it to list every phase.' }
          },
          additionalProperties: false
        },
        annotations: ANNOTATIONS,
        execute: function (input) {
          var phases = phaseList(win) || [];
          var wanted = input && typeof input.phase === 'number' ? input.phase : null;
          if (wanted === null) {
            return Promise.resolve({ phases: phases.map(function (phase) {
              return { phase: phase.id, name: phase.name, description: phase.desc || '', lessons: (phase.lessons || []).length };
            }) });
          }
          var found = phases.filter(function (phase) { return phase.id === wanted; })[0];
          if (!found) return Promise.reject(new Error('No phase ' + wanted + '.'));
          return Promise.resolve({ phase: found.id, name: found.name, lessons: (found.lessons || []).map(function (lesson) {
            return { title: lesson.name, path: lessonPath(lesson.url), summary: lesson.summary || '' };
          }) });
        }
      });
    }
    return list;
  }

  function register(win) {
    var context = modelContext(win);
    if (!context) return [];
    return tools(win).filter(function (tool) {
      try {
        var pending = context.registerTool(tool);
        if (pending && typeof pending.then === 'function') pending.then(null, function () {});
        return true;
      } catch (error) {
        return false;
      }
    }).map(function (tool) { return tool.name; });
  }

  var api = { register: register, tools: tools, modelContext: modelContext };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else if (root && root.document) register(root);
}(typeof window !== 'undefined' ? window : this));
