(function () {
  'use strict';

  var LF = window.LF;
  if (!LF) return;

  var el = LF.el;

  function exercise(result, rows) {
    return function (host) {
      var input = el('p');
      var value = el('strong');
      var output = el('div', { class: 'lf-out', 'aria-live': 'polite' }, [input, value]);
      var state = { fixture: 0 };
      state._render = function () {
        var row = rows[state.fixture];
        input.textContent = row[0];
        value.textContent = result + ': ' + row[1];
      };
      var controls = el('div', { class: 'lf-controls' }, [
        LF.slider(state, 'fixture', 'Fixture', 0, rows.length - 1, 1,
          function (index) { return String(index + 1); })
      ]);
      host.appendChild(el('div', { class: 'lf' }, [
        el('div', { class: 'lf-head' }, [
          el('span', { class: 'lf-label' }, [result]),
          el('span', {}, ['Offline fixture comparison'])
        ]),
        el('div', { class: 'lf-body' }, [controls, output]),
        el('div', { class: 'lf-cap' }, ['Compare a changed input with the predicted result.'])
      ]));
      state._render();
    };
  }

  LF.register({
    'aws-40-exam-orientation': exercise("Weighted gap", [["weight = 28; correct = 4; attempts = 7", "12.0"], ["weight = 20; correct = 4; attempts = 5", "4.0"], ["weight = 14; correct = 0; attempts = 2", "14.0"], ["weight = 24; correct = 6; attempts = 6", "0.0"], ["weight = 14; correct = 0; attempts = 0", "None"]]),
    'aws-41-ai-ml-use-cases': exercise("Approach", [["rule sufficient = True; output = category; labels = True", "rules"], ["rule sufficient = False; output = category; labels = True", "classification"], ["rule sufficient = False; output = number; labels = True", "regression"], ["rule sufficient = False; output = groups; labels = False", "clustering"], ["rule sufficient = False; output = draft; labels = False", "generation"], ["rule sufficient = False; output = category; labels = False", "collect labels"]]),
    'aws-42-ml-data-and-learning': exercise("Leaked entities", [["train ids = ['a', 'b']; test ids = ['c']", "[]"], ["train ids = ['a', 'b']; test ids = ['a']", "['a']"], ["train ids = ['a', 'a']; test ids = ['a']", "['a']"], ["train ids = []; test ids = ['x']", "[]"], ["train ids = ['b', 'a']; test ids = ['a', 'b']", "['a', 'b']"]]),
    'aws-43-ml-lifecycle': exercise("Next stage", [["data ready = False; trained = False; accepted = False; deployed = False; drift = False", "prepare data"], ["data ready = True; trained = False; accepted = False; deployed = False; drift = False", "train"], ["data ready = True; trained = True; accepted = False; deployed = False; drift = False", "evaluate"], ["data ready = True; trained = True; accepted = True; deployed = False; drift = False", "deploy"], ["data ready = True; trained = True; accepted = True; deployed = True; drift = False", "monitor"], ["data ready = True; trained = True; accepted = True; deployed = True; drift = True", "investigate drift"]]),
    'aws-44-generative-ai-fundamentals': exercise("Remaining tokens", [["window = 8000; instructions = 500; evidence = 6000; output = 1000", "500"], ["window = 8000; instructions = 500; evidence = 6500; output = 1000", "0"], ["window = 8000; instructions = 500; evidence = 7000; output = 1000", "-500"], ["window = 1000; instructions = 200; evidence = 0; output = 400", "400"], ["window = 2000; instructions = 900; evidence = 800; output = 500", "-200"]]),
    'aws-45-genai-value-and-limits': exercise("Minutes saved", [["manual = 30; drafting = 5; review = 10; rework = 3", "12"], ["manual = 15; drafting = 5; review = 10; rework = 0", "0"], ["manual = 10; drafting = 2; review = 6; rework = 5", "-3"], ["manual = 12; drafting = 0; review = 4; rework = 0", "8"], ["manual = 20; drafting = 4; review = 3; rework = 13", "0"]]),
    'aws-46-aws-ai-service-selection': exercise("Service fit", [
      ["task = extract document fields", "Textract"],
      ["task = transcribe audio", "Transcribe"],
      ["task = analyze sentiment", "Comprehend"],
      ["task = custom FM app", "Bedrock"],
      ["task = train custom ML", "SageMaker AI"],
      ["task = managed AI workspace", "Quick"]
    ]),
    'aws-47-foundation-model-design-and-rag': exercise("Eligible evidence", [["records = [('policy', 'Return window', 'staff')]; query = return; allowed = {'staff'}", "['policy']"], ["records = [('policy', 'Return window', 'staff')]; query = return; allowed = {'guest'}", "[]"], ["records = [('policy', 'Return window', 'staff')]; query = billing; allowed = {'staff'}", "[]"], ["records = []; query = return; allowed = {'staff'}", "[]"], ["records = [('draft', 'return', 'private'), ('current', 'return', 'staff')]; query = return; allowed = {'staff'}", "['current']"]]),
    'aws-48-prompt-engineering': exercise("Accept output", [["required = ['status']; actual = {'status': 'open'}", "True"], ["required = ['status']; actual = {}", "False"], ["required = ['status']; actual = {'status': 'open', 'extra': 'x'}", "False"], ["required = ['status']; actual = {'status': 2}", "False"], ["required = ['status']; actual = {'status': ' '}", "False"]]),
    'aws-49-foundation-model-adaptation': exercise("First experiment", [["fresh facts = True; behavior gap = True; approved examples = True; domain corpus = True", "retrieval"], ["fresh facts = False; behavior gap = True; approved examples = True; domain corpus = False", "fine-tuning pilot"], ["fresh facts = False; behavior gap = False; approved examples = False; domain corpus = True", "continued pretraining study"], ["fresh facts = False; behavior gap = True; approved examples = False; domain corpus = False", "prompt first"], ["fresh facts = False; behavior gap = False; approved examples = False; domain corpus = False", "prompt first"]]),
    'aws-50-foundation-model-evaluation': exercise("Release gate", [["passed = 95; total = 100; critical misses = 0; floor = 0.95", "True"], ["passed = 94; total = 100; critical misses = 0; floor = 0.95", "False"], ["passed = 99; total = 100; critical misses = 1; floor = 0.95", "False"], ["passed = 0; total = 0; critical misses = 0; floor = 0.95", "False"], ["passed = 10; total = 10; critical misses = 0; floor = 1", "True"]]),
    'aws-51-responsible-ai-and-explainability': exercise("Absolute rate gap", [["a success = 90; a total = 100; b success = 6; b total = 10", "0.3"], ["a success = 8; a total = 10; b success = 80; b total = 100", "0.0"], ["a success = 0; a total = 0; b success = 6; b total = 10", "None"], ["a success = 0; a total = 10; b success = 10; b total = 10", "1.0"], ["a success = 3; a total = 5; b success = 2; b total = 5", "0.2"]]),
    'aws-52-ai-security-and-data-protection': exercise("Request allowed", [["requested action = read; resource = public; grants = {('read', 'public')}; data allowed = True", "True"], ["requested action = write; resource = public; grants = {('read', 'public')}; data allowed = True", "False"], ["requested action = read; resource = private; grants = {('read', 'public')}; data allowed = True", "False"], ["requested action = read; resource = public; grants = {('read', 'public')}; data allowed = False", "False"], ["requested action = read; resource = public; grants = {}; data allowed = True", "False"]]),
    'aws-53-ai-governance-and-compliance': exercise("Missing or expired", [["required = ['owner', 'review']; records = {'owner': 20, 'review': 25}; today = 20", "[]"], ["required = ['review']; records = {'review': 19}; today = 20", "['review']"], ["required = ['approval']; records = {}; today = 20", "['approval']"], ["required = ['b', 'a']; records = {}; today = 20", "['a', 'b']"], ["required = []; records = {'approval': 1}; today = 20", "[]"]]),
    'aws-54-ai-practitioner-capstone': exercise("Pilot decision", [["authorized = True; critical misses = 0; objective met = True; owner signed = True", "ship pilot"], ["authorized = False; critical misses = 0; objective met = True; owner signed = True", "stop"], ["authorized = True; critical misses = 1; objective met = True; owner signed = True", "stop"], ["authorized = True; critical misses = 0; objective met = False; owner signed = True", "review"], ["authorized = True; critical misses = 0; objective met = True; owner signed = False", "review"]])
  });
})();
