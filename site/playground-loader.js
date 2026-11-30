(function (root) {
  'use strict';

  var MAP_NAME = 'playground-map.json';
  var STYLE_WAIT_MS = 5000;
  var FETCH_LIMIT = 6;
  var PACKAGE_NAMES = {
    torch: 'PyTorch',
    torchvision: 'torchvision',
    jax: 'JAX',
    optax: 'Optax',
    anthropic: 'the Anthropic SDK',
    datasets: 'Hugging Face Datasets',
    huggingface_hub: 'the Hugging Face Hub client',
    diffusers: 'Diffusers',
    langchain_core: 'LangChain',
    langchain_anthropic: 'LangChain',
    langgraph: 'LangGraph',
    umap: 'UMAP',
    optuna: 'Optuna',
    z3: 'Z3',
    elftools: 'pyelftools'
  };
  var REASONS = {
    network: 'This lesson opens network connections, which Python in the browser cannot do.',
    async: 'This lesson runs an asyncio event loop, which Python in the browser cannot do.',
    threads: 'This lesson starts threads, which Python in the browser cannot do.',
    process: 'This lesson starts other programs, which Python in the browser cannot do.',
    files: 'This lesson uses files that are not available in the browser.',
    large: 'This lesson needs more files than the browser can load for one run.',
    input: 'This lesson waits for typed input, which the browser playground cannot give it.',
    timeout: 'This lesson runs longer than the time limit of the browser.',
    error: 'This lesson stopped with an error when it was tested in the browser.',
    'no-python': 'This lesson has no Python program to run in the browser.',
    'no-entry': 'This lesson has more than one Python file and no main.py, so it runs on your computer only.'
  };
  var UNTESTED = 'This lesson has not been tested in the browser yet.';

  function repoRootCommand(filename, path) {
    var ext = filename.split('.').pop().toLowerCase();
    var relativePath = String(path).replace(/^\/+/, '');
    var pathArg = /^[A-Za-z0-9_./-]+$/.test(relativePath)
      ? relativePath
      : "'" + relativePath.replace(/'/g, "'\\''") + "'";
    if (ext === 'py') return 'python3 ' + pathArg;
    if (ext === 'ts') return 'npx tsx ' + pathArg;
    if (ext === 'js') return 'node ' + pathArg;
    if (ext === 'rs') return 'rustc ' + pathArg + ' -o /tmp/aiefs-lesson-main && /tmp/aiefs-lesson-main';
    if (ext === 'jl') return 'julia ' + pathArg;
    if (ext === 'sh') return 'bash ' + pathArg;
    return 'test -e ' + pathArg;
  }

  function joinNames(names) {
    if (names.length < 2) return names.join('');
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function reasonText(item) {
    if (!item || item.run === 'browser') return '';
    if (item.reason === 'packages' && item.needs && item.needs.length) {
      var names = [];
      item.needs.forEach(function (need) {
        var label = PACKAGE_NAMES[need] || need;
        if (names.indexOf(label) < 0) names.push(label);
      });
      return 'This lesson needs ' + joinNames(names) + ', which ' + (names.length > 1 ? 'are' : 'is') + ' not available in the browser.';
    }
    return REASONS[item.reason] || UNTESTED;
  }

  function slugTitle(lessonPath) {
    var slug = String(lessonPath || '').split('/').pop().replace(/^\d+-/, '');
    return slug.split('-').filter(Boolean).map(function (word) {
      return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
  }

  function runFile(item) {
    if (item.entry) return item.entry;
    var names = item.files.map(function (file) { return file.name; });
    for (var i = 0; i < names.length; i++) {
      if (/^main\.(py|ts|js|rs|jl|sh)$/i.test(names[i])) return names[i];
    }
    return names.length === 1 ? names[0] : '';
  }

  function has(object, key) {
    return Object.prototype.hasOwnProperty.call(object, key);
  }

  function repoPath(lessonPath, name) {
    var text = String(name || '');
    if (!text || text.charAt(0) === '/' || /[\\\u0000-\u001f]/.test(text)) return '';
    var parts = [];
    var segments = (String(lessonPath).replace(/^\/+|\/+$/g, '') + '/code/' + text).split('/');
    for (var i = 0; i < segments.length; i++) {
      if (!segments[i] || segments[i] === '.') continue;
      if (segments[i] !== '..') parts.push(segments[i]);
      else if (!parts.pop()) return '';
    }
    return parts[0] === 'phases' && parts.length > 1 ? parts.join('/') : '';
  }

  function fileContent(bytes) {
    try {
      return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch (_) {
      return bytes;
    }
  }

  function create(env) {
    var doc = env.document;
    var win = env.window;
    var mapPromise = null;
    var bundlePromise = null;
    var stylePromise = null;
    var runtime = null;
    var preloaded = false;
    var views = [];
    var files = Object.create(null);
    var waiting = [];
    var fetching = 0;

    function mapUrl() {
      return new URL(MAP_NAME, env.base).href;
    }

    function loadMap() {
      if (!mapPromise) {
        mapPromise = env.fetch(mapUrl()).then(function (response) {
          if (!response.ok) throw new Error('The playground map did not load.');
          return response.json();
        }).then(function (map) {
          if (!map || !map.lessons || !map.assets || !map.assets.script || !map.assets.worker) {
            throw new Error('The playground map is incomplete.');
          }
          return map;
        });
        mapPromise.catch(function () { mapPromise = null; });
      }
      return mapPromise;
    }

    function assetUrl(map, name) {
      return new URL(map.assets[name], mapUrl()).href;
    }

    function itemFor(map, lessonPath) {
      return has(map.lessons, lessonPath) ? map.lessons[lessonPath] : null;
    }

    function available() {
      return loadMap().then(function () { return true; }, function () { return false; });
    }

    function lessonExists(lessonPath) {
      return fetchRepo(lessonPath + '/docs/en.md', 'text').then(function () { return true; }, function () { return false; });
    }

    function lookup(lessonPath) {
      return loadMap().then(function (map) {
        return itemFor(map, lessonPath);
      }, function () {
        return null;
      });
    }

    function addLink(rel, href, attributes) {
      var link = doc.createElement('link');
      link.rel = rel;
      link.href = href;
      for (var name in attributes) {
        if (has(attributes, name)) link.setAttribute(name, attributes[name]);
      }
      doc.head.appendChild(link);
      return link;
    }

    function preload() {
      if (preloaded) return;
      preloaded = true;
      loadMap().then(function (map) {
        addLink('modulepreload', assetUrl(map, 'script'));
        if (map.assets.style) addLink('preload', assetUrl(map, 'style'), { as: 'style' });
        addLink('preconnect', new URL(map.pyodide).origin, { crossorigin: 'anonymous' });
      }, function () {
        preloaded = false;
      });
    }

    function loadStyle(map) {
      if (!map.assets.style) return Promise.resolve();
      if (!stylePromise) {
        stylePromise = new Promise(function (resolve) {
          var link = addLink('stylesheet', assetUrl(map, 'style'));
          link.addEventListener('load', resolve);
          link.addEventListener('error', resolve);
          env.setTimeout(resolve, STYLE_WAIT_MS);
        });
      }
      return stylePromise;
    }

    function loadBundle(map) {
      if (!bundlePromise) {
        bundlePromise = Promise.resolve().then(function () {
          return env.importModule(assetUrl(map, 'script'));
        });
        bundlePromise.catch(function () { bundlePromise = null; });
      }
      return bundlePromise;
    }

    function sharedRuntime(bundle, map) {
      if (!runtime) {
        runtime = bundle.createRuntime({
          workerUrl: assetUrl(map, 'worker'),
          pyodideUrl: map.pyodide,
          onStatus: function (event) {
            views.slice().forEach(function (view) { view.status(event); });
          }
        });
      }
      return runtime;
    }

    function fetchRepo(relativePath, read) {
      var source = win.AIFSContentSource;
      var primary = source && source.repoUrl ? source.repoUrl(relativePath) : relativePath;
      var fallback = source && source.rawRepoUrl ? source.rawRepoUrl(relativePath) : '';
      var options = source && source.isLocal && source.isLocal() ? { cache: 'no-store' } : undefined;
      function get(url) {
        return env.fetch(url, options).then(function (response) {
          if (!response.ok) throw new Error('fetch-failed');
          return response[read]();
        });
      }
      return get(primary).catch(function (error) {
        if (!fallback || fallback === primary) throw error;
        return get(fallback);
      });
    }

    function nextFetch() {
      while (fetching < FETCH_LIMIT && waiting.length) waiting.shift()();
    }

    function limited(task) {
      return new Promise(function (resolve, reject) {
        waiting.push(function () {
          fetching += 1;
          Promise.resolve().then(task).then(resolve, reject).then(function () {
            fetching -= 1;
            nextFetch();
          });
        });
        nextFetch();
      });
    }

    function fileBytes(key) {
      if (!files[key]) {
        var pending = limited(function () {
          return fetchRepo(key.split('/').map(encodeURIComponent).join('/'), 'arrayBuffer');
        });
        files[key] = pending;
        pending.catch(function () {
          if (files[key] === pending) delete files[key];
        });
      }
      return files[key];
    }

    function loadFile(lessonPath, item, name) {
      var key = repoPath(lessonPath, name);
      if (!key) return Promise.reject(new Error('Could not load ' + name + '. The path leaves the lesson folders.'));
      var shown = item.files.some(function (file) { return file.name === name; });
      return fileBytes(key).then(function (buffer) {
        var bytes = new Uint8Array(buffer);
        return shown ? new TextDecoder().decode(bytes) : fileContent(bytes);
      }, function () {
        throw new Error('Could not load ' + name + '.');
      });
    }

    function lessonTitle(lessonPath) {
      return fetchRepo(lessonPath + '/docs/en.md', 'text').then(function (markdown) {
        var match = /^# (.+)$/m.exec(markdown);
        return match ? match[1].trim() : slugTitle(lessonPath);
      }, function () {
        return slugTitle(lessonPath);
      });
    }

    function sourceUrl(lessonPath) {
      var config = win.__AIFS_SOURCE || {};
      var owner = /^[A-Za-z0-9-]+$/.test(config.owner || '') ? config.owner : 'rohitg00';
      var repo = /^[A-Za-z0-9_.-]+$/.test(config.repo || '') ? config.repo : 'ai-engineering-from-scratch';
      var ref = win.__AIFS_REF || 'main';
      return 'https://github.com/' + owner + '/' + repo + '/tree/' + encodeURIComponent(ref) + '/' + lessonPath + '/code';
    }

    function languageOf(map, name) {
      var dot = name.lastIndexOf('.');
      return dot >= 0 && map.languages && has(map.languages, name.slice(dot)) ? map.languages[name.slice(dot)] : 'text';
    }

    function lessonFor(map, lessonPath, item, options) {
      var file = runFile(item);
      return {
        path: lessonPath,
        title: options.title || slugTitle(lessonPath),
        files: item.files.map(function (entry) {
          return { name: entry.name, language: languageOf(map, entry.name) };
        }),
        support: item.support || [],
        url: options.url || '',
        entry: item.entry || '',
        run: {
          mode: item.run,
          reason: item.reason || '',
          packages: item.packages || [],
          seconds: item.seconds || 0,
          needs: item.needs || [],
          jspi: !!item.jspi
        },
        command: options.command || (file ? repoRootCommand(file, lessonPath + '/code/' + file) : ''),
        sourceUrl: options.sourceUrl || sourceUrl(lessonPath)
      };
    }

    function linksFor(item, options) {
      return (item.practice || []).map(function (problem) {
        return { label: 'Practice: ' + problem.title, href: problem.href };
      }).concat(options.links || []);
    }

    function storage() {
      try {
        return win.localStorage || null;
      } catch (_) {
        return null;
      }
    }

    function track(view) {
      views.push(view);
      var destroy = view.destroy;
      view.destroy = function () {
        var index = views.indexOf(view);
        if (index >= 0) views.splice(index, 1);
        return destroy.apply(view, arguments);
      };
      return view;
    }

    function open(container, lessonPath, options) {
      options = options || {};
      return loadMap().then(function (map) {
        var item = itemFor(map, lessonPath) || { files: [], run: 'browser', entry: '' };
        return Promise.all([loadBundle(map), loadStyle(map)]).then(function (loaded) {
          var bundle = loaded[0];
          var shared = sharedRuntime(bundle, map);
          var view = track(bundle.mount(container, {
            lesson: lessonFor(map, lessonPath, item, options),
            loadFile: function (name) { return loadFile(lessonPath, item, name); },
            runtime: shared,
            storage: options.storage !== undefined ? options.storage : storage(),
            layout: options.layout || 'dock',
            share: options.share || null,
            links: linksFor(item, options)
          }));
          shared.warm();
          return view;
        });
      });
    }

    return {
      lookup: lookup,
      available: available,
      lessonExists: lessonExists,
      preload: preload,
      open: open,
      lessonTitle: lessonTitle,
      command: repoRootCommand,
      reasonText: reasonText
    };
  }

  var api = { create: create, repoRootCommand: repoRootCommand, reasonText: reasonText, repoPath: repoPath, fileContent: fileContent };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }

  var script = root.document.currentScript;
  root.AIFSPlayground = create({
    window: root,
    document: root.document,
    base: script && script.src ? script.src : root.document.baseURI,
    fetch: function (url, options) { return root.fetch(url, options); },
    importModule: function (url) { return import(url); },
    setTimeout: function (fn, ms) { return root.setTimeout(fn, ms); }
  });
})(typeof window !== 'undefined' ? window : this);
