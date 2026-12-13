const fs = require('node:fs');
const path = require('node:path');

const ORIGIN = 'https://aiengineeringfromscratch.com';

function cleanHref(value, pages) {
  const match = value.match(/^(https:\/\/aiengineeringfromscratch\.com\/|\/|\.\/)?([a-z0-9-]+)\.html([?#].*)?$/);
  if (!match || !pages.has(match[2])) return value;
  const [, prefix = '', page, suffix = ''] = match;
  if (page === 'index') return (prefix || './') + suffix;
  return prefix + page + suffix;
}

function lessonCanonicals(siteRoot) {
  const file = path.join(siteRoot, 'lesson-seo.json');
  const lessons = new Map();
  if (!fs.existsSync(file)) return lessons;
  for (const entry of Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).lessons || {})) {
    const url = new URL(entry.canonicalUrl);
    if (url.origin === ORIGIN && url.pathname.startsWith('/learn/')) lessons.set(entry.path, url.pathname);
  }
  return lessons;
}

function cleanLessonHref(value, lessons) {
  const match = value.match(/^(https:\/\/aiengineeringfromscratch\.com)?(?:\/|\.\/)?lesson(?:\.html)?\?path=([^&#]+)(?:&(?:amp;)?([^#]+))?(#.*)?$/);
  if (!match) return value;
  const [, origin = '', encoded, query = '', hash = ''] = match;
  let lessonPath;
  try { lessonPath = decodeURIComponent(encoded).replace(/\/+$/, ''); } catch { return value; }
  const clean = lessons.get(lessonPath);
  return clean ? origin + clean + (query ? '?' + query : '') + hash : value;
}

function cleanPublicUrls(text, pages) {
  return text.replace(/https:\/\/aiengineeringfromscratch\.com\/[a-z0-9-]+\.html(?=[?#\s"'<>)}\]]|$)/g,
    value => cleanHref(value, pages));
}

function cleanHtml(html, pages, lessons = new Map()) {
  return cleanPublicUrls(html, pages).replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script\s*>|<[^>]+>/gi, tag => {
    if (/^<!--|^<script\b/i.test(tag)) return tag;
    return tag.replace(/(\shref\s*=\s*)(["'])(.*?)\2/gi,
      (_, before, quote, value) => before + quote + cleanLessonHref(cleanHref(value, pages), lessons) + quote);
  });
}

function nestedPages(siteRoot, dir = 'manual') {
  const root = path.join(siteRoot, dir);
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory())
    .flatMap(entry => fs.readdirSync(path.join(root, entry.name)).filter(name => name.endsWith('.html')).map(name => path.join(root, entry.name, name)));
}

function cleanSite(siteRoot = __dirname) {
  const files = fs.readdirSync(siteRoot);
  const lessons = lessonCanonicals(siteRoot);
  const pages = new Set(files.filter(name => name.endsWith('.html') && name !== '404.html')
    .map(name => name.slice(0, -5)));
  for (const name of files.filter(name => /\.(html|xml|txt|json|md)$/.test(name))) {
    const filename = path.join(siteRoot, name);
    const source = fs.readFileSync(filename, 'utf8');
    let output = name.endsWith('.html') ? cleanHtml(source, pages, lessons) : cleanPublicUrls(source, pages);
    if (name === 'sitemap.xml' && pages.has('projects') && !output.includes(`<loc>${ORIGIN}/projects</loc>`)) {
      output = output.replace('</urlset>', `  <url><loc>${ORIGIN}/projects</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n</urlset>`);
    }
    if (source !== output) fs.writeFileSync(filename, output);
  }
  for (const filename of nestedPages(siteRoot)) {
    const source = fs.readFileSync(filename, 'utf8');
    const output = cleanHtml(source, pages, lessons);
    if (source !== output) fs.writeFileSync(filename, output);
  }
  const markdownRoot = path.join(siteRoot, 'agent-pages');
  if (fs.existsSync(markdownRoot)) {
    for (const name of fs.readdirSync(markdownRoot).filter(name => name.endsWith('.md'))) {
      const filename = path.join(markdownRoot, name);
      const source = fs.readFileSync(filename, 'utf8');
      const output = cleanPublicUrls(source, pages);
      if (source !== output) fs.writeFileSync(filename, output);
    }
  }
  const resourcesPath = path.join(siteRoot, '../generated/agent-content.json');
  if (fs.existsSync(resourcesPath)) {
    const resources = JSON.parse(fs.readFileSync(resourcesPath, 'utf8'));
    for (const entry of resources) entry.url = cleanHref(entry.url, pages);
    fs.writeFileSync(resourcesPath, JSON.stringify(resources));
  }
  return pages.size;
}

if (require.main === module) console.log(`Published clean URLs for ${cleanSite(process.argv[2] || __dirname)} pages.`);
module.exports = { cleanHref, cleanLessonHref, lessonCanonicals, cleanPublicUrls, cleanHtml, cleanSite, nestedPages };
