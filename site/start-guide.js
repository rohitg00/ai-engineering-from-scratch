(function (root) {
  'use strict';

  var LEVEL_KEY = 'aifs:start-level';
  var PLACEMENT_KEY = 'aifs:placement';
  var LEVELS = ['new', 'builder', 'advanced'];

  var DOORS = [
    {
      id: 'new',
      label: 'New to AI',
      question: 'I am new to AI or machine learning.',
      promise: 'Run your first code in two minutes. Nothing to install.'
    },
    {
      id: 'builder',
      label: 'I can code',
      question: 'I write software and want to build with AI.',
      promise: 'Skip what you know. Ship a working project this week.'
    },
    {
      id: 'advanced',
      label: 'I work in AI',
      question: 'I already work with models and want depth.',
      promise: 'Find the exact lesson, manual, or API in seconds.'
    }
  ];

  var BEGINNER = [
    { path: 'phases/02-ml-fundamentals/01-what-is-machine-learning', title: 'What Is Machine Learning', minutes: 45, why: 'The whole field in one lesson, with code you run in the page.' },
    { path: 'phases/01-math-foundations/01-linear-algebra-intuition', title: 'Linear Algebra Intuition', minutes: 60, why: 'Vectors and matrices as pictures before formulas.' },
    { path: 'phases/01-math-foundations/02-vectors-matrices-operations', title: 'Vectors, Matrices & Operations', minutes: 60, why: 'The operations every model is built from.' },
    { path: 'phases/01-math-foundations/04-calculus-for-ml', title: 'Calculus for Machine Learning', minutes: 60, why: 'How a model knows which way to improve.' },
    { path: 'phases/02-ml-fundamentals/02-linear-regression', title: 'Linear Regression', minutes: 90, why: 'Your first model, trained by your own code.' },
    { path: 'phases/03-deep-learning-core/01-the-perceptron', title: 'The Perceptron', minutes: 60, why: 'The neuron that every network starts from.' }
  ];

  var PYTHON_PREP = { path: 'phases/00-setup-and-tooling/13-python-for-ai-engineering', title: 'Python for AI Engineering', minutes: 120, why: 'Only if Python is new to you. It runs in the page too.' };
  var SETUP = { path: 'phases/00-setup-and-tooling/01-dev-environment', title: 'Dev Environment', minutes: 45, why: 'Set up your computer when a lesson first needs it.' };

  var GOALS = [
    {
      id: 'rag',
      title: 'Ship a RAG app',
      outcome: 'A chatbot that answers from your own documents, with tests for its answers.',
      lessons: [
        'phases/11-llm-engineering/01-prompt-engineering',
        'phases/11-llm-engineering/04-embeddings',
        'phases/11-llm-engineering/06-rag',
        'phases/11-llm-engineering/07-advanced-rag',
        'phases/11-llm-engineering/10-evaluation',
        'phases/11-llm-engineering/13-production-app'
      ],
      project: 'phases/19-capstone-projects/08-production-rag-chatbot'
    },
    {
      id: 'agent',
      title: 'Build an agent',
      outcome: 'A tool-using agent with memory, checks, and a stop condition.',
      lessons: [
        'phases/13-tools-and-protocols/01-the-tool-interface',
        'phases/11-llm-engineering/09-function-calling',
        'phases/14-agent-engineering/01-the-agent-loop',
        'phases/14-agent-engineering/06-tool-use-and-function-calling',
        'phases/14-agent-engineering/07-memory-virtual-context-memgpt',
        'phases/14-agent-engineering/30-eval-driven-agent-development'
      ],
      project: 'phases/14-agent-engineering/42-agent-workbench-capstone'
    },
    {
      id: 'llm',
      title: 'Understand how LLMs work',
      outcome: 'A small GPT that you build, train, and evaluate yourself.',
      lessons: [
        'phases/07-transformers-deep-dive/01-why-transformers',
        'phases/07-transformers-deep-dive/02-self-attention-from-scratch',
        'phases/10-llms-from-scratch/01-tokenizers',
        'phases/10-llms-from-scratch/04-pre-training-mini-gpt',
        'phases/10-llms-from-scratch/10-evaluation'
      ],
      project: 'phases/19-capstone-projects/35-gpt-model-assembly'
    },
    {
      id: 'production',
      title: 'Run AI in production',
      outcome: 'A served model with evaluation, guardrails, tracing, and an on-call plan.',
      lessons: [
        'phases/11-llm-engineering/10-evaluation',
        'phases/11-llm-engineering/12-guardrails',
        'phases/17-infrastructure-and-production/04-vllm-serving-internals',
        'phases/17-infrastructure-and-production/13-llm-observability',
        'phases/17-infrastructure-and-production/23-sre-for-ai'
      ],
      project: 'phases/19-capstone-projects/11-llm-observability-dashboard'
    },
    {
      id: 'tools-mcp',
      title: 'Connect tools with MCP',
      outcome: 'Validated tool calls and an MCP client and server you can connect to your app.',
      lessons: [
        'phases/13-tools-and-protocols/02-function-calling-deep-dive',
        'phases/13-tools-and-protocols/05-tool-schema-design',
        'phases/13-tools-and-protocols/06-mcp-fundamentals',
        'phases/13-tools-and-protocols/07-building-an-mcp-server',
        'phases/13-tools-and-protocols/08-building-an-mcp-client',
        'phases/13-tools-and-protocols/09-mcp-transports',
        'phases/13-tools-and-protocols/15-mcp-security-tool-poisoning',
        'phases/13-tools-and-protocols/16-mcp-security-oauth-2-1'
      ],
      project: 'phases/19-capstone-projects/21-tool-registry-schema-validation'
    }
  ];

  var PLACEMENT = [
    { phase: 0, name: 'Python for AI', lesson: 'phases/00-setup-and-tooling/13-python-for-ai-engineering' },
    { phase: 1, name: 'Math foundations', lesson: 'phases/01-math-foundations/02-vectors-matrices-operations' },
    { phase: 2, name: 'Machine learning', lesson: 'phases/02-ml-fundamentals/02-linear-regression' },
    { phase: 3, name: 'Deep learning', lesson: 'phases/03-deep-learning-core/03-backpropagation' },
    { phase: 7, name: 'Transformers', lesson: 'phases/07-transformers-deep-dive/02-self-attention-from-scratch' },
    { phase: 10, name: 'LLMs from scratch', lesson: 'phases/10-llms-from-scratch/01-tokenizers' },
    { phase: 11, name: 'LLM engineering', lesson: 'phases/11-llm-engineering/06-rag' },
    { phase: 13, name: 'Tools and protocols', lesson: 'phases/13-tools-and-protocols/06-mcp-fundamentals' },
    { phase: 14, name: 'Agent engineering', lesson: 'phases/14-agent-engineering/01-the-agent-loop' },
    { phase: 17, name: 'Production', lesson: 'phases/17-infrastructure-and-production/04-vllm-serving-internals' }
  ];

  var ADVANCED = [
    { href: 'catalog', title: 'Every lesson, filterable', detail: 'Filter by phase, language, and whether it runs in the browser.' },
    { href: 'manuals', title: 'Manuals', detail: 'vLLM, SGLang, LangChain, A2A, Agent Substrate, Docker Sandboxes, and more.' },
    { href: 'inside-an-llm-serving-gpu', title: 'Inside an LLM serving GPU', detail: 'One request traced through scheduler, KV cache, and kernels.' },
    { href: 'phases/19-capstone-projects', title: 'Capstone projects', detail: 'End-to-end builds that combine several phases.', repo: true },
    { href: 'interviews', title: 'Interview practice', detail: 'Questions and incident scenarios graded against the lessons.' },
    { href: 'developer', title: 'API and MCP server', detail: 'Query the curriculum from your own tools and agents.' },
    { href: 'skills', title: 'Skills for your coding agent', detail: 'Let your agent teach and test lessons inside your repository.' }
  ];

  function storage() {
    try {
      return root.localStorage || null;
    } catch (_) {
      return null;
    }
  }

  function readJson(key) {
    var store = storage();
    if (!store) return null;
    try {
      return JSON.parse(store.getItem(key) || 'null');
    } catch (_) {
      return null;
    }
  }

  function writeJson(key, value) {
    var store = storage();
    if (!store) return false;
    try {
      if (value === null) store.removeItem(key);
      else store.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function getLevel() {
    var saved = readJson(LEVEL_KEY);
    return saved && LEVELS.indexOf(saved.level) >= 0 ? saved.level : null;
  }

  function setLevel(level) {
    if (level !== null && LEVELS.indexOf(level) < 0) return false;
    if (level === null) return writeJson(LEVEL_KEY, null);
    var saved = readJson(LEVEL_KEY);
    if (saved && saved.level === level) return true;
    var record = { level: level, at: Date.now() };
    if (saved && saved.goal) record.goal = saved.goal;
    return writeJson(LEVEL_KEY, record);
  }

  function getGoal() {
    var saved = readJson(LEVEL_KEY);
    return saved && saved.goal && goalById(saved.goal) ? saved.goal : null;
  }

  function setGoal(id) {
    var saved = readJson(LEVEL_KEY) || { level: 'builder', at: Date.now() };
    if (id !== null && !goalById(id)) return false;
    saved.goal = id;
    if (id !== null && saved.level !== 'builder') {
      saved.level = 'builder';
      saved.at = Date.now();
    }
    return writeJson(LEVEL_KEY, saved);
  }

  function goalById(id) {
    for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i];
    return null;
  }

  function getPlacement() {
    var saved = readJson(PLACEMENT_KEY);
    return saved && typeof saved.start === 'string' ? saved : null;
  }

  function setPlacement(result) {
    return writeJson(PLACEMENT_KEY, result === null ? null : { start: result.start, phase: result.phase, known: result.known || [], at: Date.now() });
  }

  function placementFrom(answers) {
    var known = [];
    for (var i = 0; i < PLACEMENT.length; i++) {
      var step = PLACEMENT[i];
      var got = answers[step.phase] || { right: 0, total: 0 };
      if (!got.total || got.right < got.total) return { start: step.lesson, phase: step.phase, name: step.name, known: known };
      known.push(step.phase);
    }
    var last = PLACEMENT[PLACEMENT.length - 1];
    return { start: last.lesson, phase: last.phase, name: last.name, known: known, done: true };
  }

  function lessonUrl(path, query) {
    return (root.AIFSLessonUrl || require('./progress.js').lessonUrl)(path, query);
  }

  function nextStep(progress) {
    var level = getLevel();
    var done = function (path) {
      return Boolean(progress && progress.isLessonComplete && progress.isLessonComplete(path));
    };
    var firstOpen = function (paths) {
      for (var i = 0; i < paths.length; i++) if (!done(paths[i])) return paths[i];
      return null;
    };
    if (level === 'new') {
      var open = null;
      for (var b = 0; b < BEGINNER.length; b++) if (!done(BEGINNER[b].path)) { open = BEGINNER[b]; break; }
      if (open) return { level: level, path: open.path, title: open.title, minutes: open.minutes, reason: open.why };
      return { level: level, path: 'phases/03-deep-learning-core/02-multi-layer-networks', title: 'Multi-Layer Networks and Forward Pass', minutes: 90, reason: 'Your first week is done. Keep going through deep learning.' };
    }
    if (level === 'builder') {
      var goal = goalById(getGoal());
      if (goal) {
        var path = firstOpen(goal.lessons.concat(goal.project));
        if (path) return { level: level, path: path, goal: goal.id, reason: goal.title };
      }
      var placement = getPlacement();
      if (placement) return { level: level, path: placement.start, reason: 'Where your placement check started you.' };
      return { level: level, path: null, reason: 'Pick a goal or take the 10-minute placement check.' };
    }
    if (level === 'advanced') {
      var recent = progress && progress.lastVisited ? progress.lastVisited('phases/') : null;
      if (recent) return { level: level, path: recent, reason: 'Where you left off.' };
      return { level: level, path: null, href: 'catalog', reason: 'Search every lesson.' };
    }
    return null;
  }

  var api = {
    LEVEL_KEY: LEVEL_KEY,
    PLACEMENT_KEY: PLACEMENT_KEY,
    LEVELS: LEVELS,
    DOORS: DOORS,
    BEGINNER: BEGINNER,
    PYTHON_PREP: PYTHON_PREP,
    SETUP: SETUP,
    GOALS: GOALS,
    PLACEMENT: PLACEMENT,
    ADVANCED: ADVANCED,
    getLevel: getLevel,
    setLevel: setLevel,
    getGoal: getGoal,
    setGoal: setGoal,
    goalById: goalById,
    getPlacement: getPlacement,
    setPlacement: setPlacement,
    placementFrom: placementFrom,
    lessonUrl: lessonUrl,
    nextStep: nextStep
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AIFSStart = api;
}(typeof window !== 'undefined' ? window : this));
