const LANGUAGES = {
  python: 'Python',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  rust: 'Rust',
  julia: 'Julia',
  go: 'Go',
  shell: 'Shell',
  c: 'C',
  cpp: 'C++',
  java: 'Java',
};

const COMMANDS = {
  python: path => 'python3 ' + path,
  typescript: path => 'npx tsx ' + path,
  javascript: path => 'node ' + path,
  rust: path => 'rustc --edition 2021 ' + path + ' -o lesson && ./lesson',
  julia: path => 'julia ' + path,
  go: path => 'go run ' + path,
  shell: path => 'bash ' + path,
  c: path => 'cc ' + path + ' -o lesson && ./lesson',
  cpp: path => 'c++ -std=c++17 ' + path + ' -o lesson && ./lesson',
  java: path => 'java ' + path,
};

const REASONS = {
  'no-python': 'This lesson has no Python file. The browser runs Python only.',
  'no-entry': 'This lesson has more than one Python file and no main.py, so the browser has no single file to run.',
  threads: 'This lesson starts threads. Python in the browser runs on one thread.',
  process: 'This lesson starts other programs. A browser page cannot start a program.',
  network: 'This lesson opens network connections that a browser page cannot open.',
  async: 'This lesson uses async code that Python in the browser cannot run.',
  jspi: 'This lesson uses async code that this browser cannot run. Use a current desktop browser, or run the lesson on your computer.',
  input: 'This lesson waits for typed input. The browser has no place to type it.',
  files: 'This lesson reads files that the browser does not have.',
  large: 'This lesson needs more files than the browser can load for one run.',
  timeout: 'This lesson runs longer than the time limit of the browser.',
  error: 'This lesson stopped with an error when it was tested in the browser.',
  unverified: 'This lesson is not tested in the browser yet.',
};

export function languageName(language) {
  return LANGUAGES[language] || 'text';
}

export function listNames(names) {
  if (names.length <= 1) return names.join('');
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

export function localReason(run) {
  if (run.reason === 'packages') {
    const needs = run.needs || [];
    if (!needs.length) return 'This lesson needs a package that Python in the browser does not have.';
    return 'This lesson needs ' + listNames(needs) + '. Python in the browser does not have ' + (needs.length === 1 ? 'this package.' : 'these packages.');
  }
  return REASONS[run.reason] || REASONS.unverified;
}

export function fileCommand(lesson, file) {
  const build = COMMANDS[file.language];
  return build ? build(lesson.path + '/code/' + file.name) : '';
}
