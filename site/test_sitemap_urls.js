const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { cleanPublicUrls } = require('./clean-urls');
const { canonicalLessonUrl, canonicalCertificationUrl } = require('./build.js');

const ORIGIN = 'https://aiengineeringfromscratch.com';

function sitemapFiles() {
  return fs.readdirSync(__dirname).filter(name => /^sitemap(?:-[A-Za-z-]+)?\.xml$/.test(name) && name !== 'sitemap-index.xml').sort();
}

function entries(name, pages) {
  const xml = cleanPublicUrls(fs.readFileSync(path.join(__dirname, name), 'utf8'), pages);
  return Array.from(xml.matchAll(/<url>([\s\S]*?)<\/url>/g), match => ({
    loc: (/<loc>([^<]*)<\/loc>/.exec(match[1]) || [])[1].replace(/&amp;/g, '&'),
    lastmod: (/<lastmod>([^<]*)<\/lastmod>/.exec(match[1]) || [])[1] || '',
  }));
}

test('every sitemap lists only the canonical clean URL of each page', () => {
  const files = sitemapFiles();
  assert.ok(files.includes('sitemap.xml'), 'run node site/build.js first');
  const manuals = path.join(__dirname, '..', 'manuals');
  const pages = new Set(fs.readdirSync(__dirname).filter(name => name.endsWith('.html') && name !== '404.html').map(name => name.slice(0, -5))
    .concat(['manuals'], fs.readdirSync(manuals).filter(id => fs.existsSync(path.join(manuals, id, 'manual.json'))).map(id => `manual-${id}`)));
  const seen = new Map();
  for (const name of files) {
    for (const { loc, lastmod } of entries(name, pages)) {
      const where = `${name}: ${loc}`;
      assert.ok(loc.startsWith(`${ORIGIN}/`), where);
      const url = new URL(loc);
      assert.equal(url.hash, '', where);
      assert.doesNotMatch(url.pathname, /\.html$/, where);
      assert.ok(url.pathname === '/' || !url.pathname.endsWith('/'), where);
      assert.match(url.pathname, /^\/[a-z0-9/-]*$/, where);
      assert.notEqual(url.pathname, '/project', where);
      const keys = Array.from(url.searchParams.keys());
      if (url.pathname === '/lesson') {
        assert.deepEqual(keys, ['path'], where);
        assert.match(url.searchParams.get('path'), /^certifications\/[a-z0-9-]+\/lessons\/[a-z0-9-]+$/, where);
        assert.equal(loc, canonicalLessonUrl(url.searchParams.get('path')), where);
      } else if (url.pathname === '/certification') {
        assert.deepEqual(keys, ['id'], where);
        assert.equal(loc, canonicalCertificationUrl(url.searchParams.get('id')), where);
      } else if (url.pathname.startsWith('/learn/')) {
        assert.match(url.pathname, /^\/learn\/[a-z0-9-]+\/[a-z0-9-]+$/, where);
        assert.ok(keys.length === 0 || (keys.length === 1 && keys[0] === 'lang' && /^sitemap-lessons-/.test(name)), where);
      } else {
        assert.deepEqual(keys, [], where);
      }
      if (lastmod) assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/, where);
      assert.ok(!seen.has(loc) || /^\/manual-[a-z0-9-]+$/.test(url.pathname) || url.pathname === '/manuals', `${loc} is in ${seen.get(loc)} and ${name}`);
      seen.set(loc, name);
    }
  }
  const all = Array.from(seen.keys());
  assert.equal(all.filter(loc => /\/lesson\?path=phases/.test(loc)).length, 0);
  assert.equal(all.filter(loc => /\/project\?id=/.test(loc)).length, 0);
  assert.ok(all.filter(loc => loc.startsWith(`${ORIGIN}/learn/`) && !loc.includes('?')).length > 500);
});

test('the sitemap index names every sitemap file that the build wrote', () => {
  const index = path.join(__dirname, 'sitemap-index.xml');
  assert.ok(fs.existsSync(index), 'run node site/build.js first');
  const listed = Array.from(fs.readFileSync(index, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g), match => match[1]);
  for (const loc of listed) {
    assert.match(loc, /^https:\/\/aiengineeringfromscratch\.com\/sitemap(?:-[A-Za-z-]+)?\.xml$/);
    assert.ok(fs.existsSync(path.join(__dirname, loc.slice(ORIGIN.length + 1))), loc);
  }
  for (const name of sitemapFiles().filter(file => file !== 'sitemap-manuals.xml')) assert.ok(listed.includes(`${ORIGIN}/${name}`), name);
});
