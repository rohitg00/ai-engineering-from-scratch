const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { lessonDates } = require('./build-dates');
const { annotateDates, urlsetXml } = require('./build');

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-dates-'));
  const git = (args, date) => execFileSync('git', args, {
    cwd: root, stdio: 'ignore',
    env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null' },
  });
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const commit = (date, subject) => {
    git(['add', '-A'], date);
    git(['-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--message', subject], date);
  };
  git(['init', '-q']);
  write('phases/01-math/01-vectors/docs/en.md', '# Vectors\n');
  write('phases/01-math/02-calculus/docs/en.md', '# Calculus\n');
  write('certifications/claude/lessons/00-strategy/docs/en.md', '# Strategy\n');
  commit('2026-01-05T12:00:00Z', 'first');
  write('phases/01-math/01-vectors/docs/en.md', '# Vectors\n\nMore.\n');
  write('phases/01-math/01-vectors/code/main.py', 'print(1)\n');
  commit('2026-03-09T12:00:00Z', 'second');
  write('phases/01-math/02-calculus/code/main.py', 'print(2)\n');
  commit('2026-06-01T12:00:00Z', 'code only');
  write('phases/01-math/03-late/docs/en.md', '# Late\n');
  commit('2026-07-01T00:30:00+05:30', 'committed just after midnight in a zone ahead of UTC');
  write('phases/01-math/04-future/docs/en.md', '# Future\n');
  commit('2099-01-01T12:00:00Z', 'a commit with a clock set far ahead');
  return root;
}

test('dates are read from a full clone and left out of a shallow one', () => {
  const root = repo();
  assert.deepEqual([...lessonDates(root)].sort(), [
    ['certifications/claude/lessons/00-strategy', '2026-01-05'],
    ['phases/01-math/01-vectors', '2026-03-09'],
    ['phases/01-math/02-calculus', '2026-01-05'],
    ['phases/01-math/03-late', '2026-06-30'],
  ]);
  const shallow = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-dates-shallow-'));
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${root}`, shallow], { stdio: 'ignore' });
  assert.equal(lessonDates(root).has('phases/01-math/04-future'), false);
  assert.equal(lessonDates(shallow).size, 0);
  assert.equal(lessonDates(os.tmpdir()).size, 0);
});

test('the manifest and the sitemap carry a date only when one is known', () => {
  const manifest = { lessons: { a: { path: 'a' }, b: { path: 'b' } } };
  annotateDates(manifest, new Map([['a', '2026-03-09']]));
  assert.equal(manifest.lessons.a.dateModified, '2026-03-09');
  assert.equal('dateModified' in manifest.lessons.b, false);
  const xml = urlsetXml([
    { loc: '/learn/x/a', priority: '0.6', freq: 'monthly', lastmod: '2026-03-09' },
    { loc: '/learn/x/b', priority: '0.6', freq: 'monthly', lastmod: undefined },
  ]);
  assert.match(xml, /<loc>https:\/\/aiengineeringfromscratch\.com\/learn\/x\/a<\/loc>\n    <lastmod>2026-03-09<\/lastmod>\n    <changefreq>/);
  assert.equal(xml.split('<lastmod>').length - 1, 1);
});

test('the build fetches history before any page is built', () => {
  const steps = fs.readFileSync(path.join(__dirname, 'prebuild.js'), 'utf8');
  assert.match(steps, /const STEPS = \['deepen-history\.js', /);
  const source = fs.readFileSync(path.join(__dirname, 'deepen-history.js'), 'utf8');
  assert.match(source, /'--unshallow', '--filter=blob:none'/);
  const { publicRemote } = require('./deepen-history');
  assert.equal(publicRemote({ VERCEL_GIT_PROVIDER: 'github', VERCEL_GIT_REPO_OWNER: 'rohitg00', VERCEL_GIT_REPO_SLUG: 'ai-engineering-from-scratch' }), 'https://github.com/rohitg00/ai-engineering-from-scratch.git');
  for (const env of [{}, { VERCEL_GIT_PROVIDER: 'gitlab', VERCEL_GIT_REPO_OWNER: 'a', VERCEL_GIT_REPO_SLUG: 'b' }, { VERCEL_GIT_PROVIDER: 'github', VERCEL_GIT_REPO_OWNER: 'a/b', VERCEL_GIT_REPO_SLUG: 'c' }, { VERCEL_GIT_PROVIDER: 'github', VERCEL_GIT_REPO_OWNER: 'a', VERCEL_GIT_REPO_SLUG: '--upload-pack=x' }]) assert.equal(publicRemote(env), '');
});
