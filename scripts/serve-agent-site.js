const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../vercel.json');
const SITE = path.join(__dirname, '../site');
const REPO_ROOT = path.join(__dirname, '..');
const handlers = {
  '/api/markdown': require('../api/markdown'), '/api/v1/markdown': require('../api/v1/markdown'),
  '/api/v1': require('../api/v1/index'), '/api/v1/catalog': require('../api/v1/catalog'), '/api/v1/search': require('../api/v1/search'), '/api/v1/resource': require('../api/v1/resource'),
  '/api/mcp': require('../api/mcp'), '/api/not-found': require('../api/not-found'), '/api/page-not-found': require('../api/page-not-found'),
  '/api/lesson': require('../api/lesson'), '/api/certification': require('../api/certification'),
  '/api/og': require('../api/og'), '/api/blogs': require('../api/blogs'), '/api/writing': require('../api/writing'),
};
const ORIGIN = 'https://aiengineeringfromscratch.com';
const TYPES = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.md':'text/markdown; charset=utf-8','.txt':'text/markdown','.xml':'application/xml','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2'};

function queryObject(params) {
  const result = Object.create(null);
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}

function matches(rule, req) {
  return (rule.has || []).every(condition => {
    const insensitive = condition.value.startsWith('(?i)');
    const pattern = new RegExp(insensitive ? condition.value.slice(4) : condition.value, insensitive ? 'i' : '');
    return condition.type === 'header' && pattern.test(req.headers[condition.key] || '');
  });
}

function conditionParams(rule, req, url) {
  const params = {};
  const actual = condition => (condition.type === 'query' ? url.searchParams.get(condition.key) : req.headers[condition.key]);
  for (const condition of rule.has || []) {
    const value = actual(condition);
    if (value == null) return null;
    if (condition.value === undefined) continue;
    const insensitive = condition.value.startsWith('(?i)');
    const source = insensitive ? condition.value.slice(4) : condition.value;
    const match = String(value).match(new RegExp(condition.type === 'query' ? `^(?:${source})$` : source, insensitive ? 'i' : ''));
    if (!match) return null;
    Object.assign(params, match.groups || {});
  }
  return (rule.missing || []).some(condition => actual(condition) != null) ? null : params;
}

function compile(source) {
  const names = [];
  const literal = text => text.replace(/\./g, '\\.');
  let pattern = '';
  let last = 0;
  for (const match of source.matchAll(/:(\w+)(?:\(((?:[^()]|\([^()]*\))+)\))?(\*)?/g)) {
    const before = literal(source.slice(last, match.index));
    names.push(match[1]);
    if (match[2]) pattern += `${before}(${match[2]})`;
    else if (match[3] && before.endsWith('/')) pattern += `${before.slice(0, -1)}(?:/(.*))?`;
    else pattern += `${before}${match[3] ? '(.*)' : '([^/]+)'}`;
    last = match.index + match[0].length;
  }
  pattern += literal(source.slice(last));
  return { names, regex: new RegExp('^' + pattern + '$') };
}

function fill(destination, names, match) {
  return names.reduce((out, name, index) => out.replace(`:${name}`, match[index + 1] || ''), destination);
}

function headerMatch(rule, pathname) {
  if (!/:\w/.test(rule.source)) return new RegExp('^' + rule.source + '$').test(pathname) ? { names: [], match: [] } : null;
  const { names, regex } = compile(rule.source);
  const match = pathname.match(regex);
  return match ? { names, match } : null;
}

function clientCacheControl(value) {
  return String(value).split(',').map(part => part.trim()).filter(part => !/^(?:s-maxage|stale-while-revalidate)=/i.test(part)).join(', ');
}

function createServer({ localLinks = false, cdn = false } = {}) {
  return http.createServer(async (req, res) => {
    try {
      if (cdn) {
        const setHeader = res.setHeader.bind(res);
        res.setHeader = (name, value) => setHeader(name, String(name).toLowerCase() === 'cache-control' ? clientCacheControl(value) : value);
      }
      const url = new URL(req.url, 'http://127.0.0.1');
      for (const rule of config.redirects || []) {
        const { names, regex } = compile(rule.source);
        const match = url.pathname.match(regex);
        const params = match && conditionParams(rule, req, url);
        if (!params) continue;
        const destination = Object.entries(params).reduce((out, [name, value]) => out.replace(`:${name}`, value), fill(rule.destination, names, match));
        res.writeHead(rule.permanent ? 308 : 307, { Location: destination + url.search });
        return res.end();
      }
      let destination = url.pathname;
      let routed = false;
      for (const rule of config.routes) {
        const match = url.pathname.match(new RegExp('^' + rule.src + '$'));
        if (match && (!rule.methods || rule.methods.includes(req.method)) && matches(rule, req)) {
          if (!rule.dest) {
            res.writeHead(rule.status || 404, rule.headers || {});
            return res.end();
          }
          for (const [key, value] of Object.entries(rule.headers || {})) res.setHeader(key, value);
          destination = rule.dest.replace(/\$(\d+)/g, (_, n) => match[Number(n)]);
          routed = true;
          break;
        }
      }
      for (const rule of routed ? [] : config.headers) {
        const matched = headerMatch(rule, url.pathname);
        if (!matched || !conditionParams(rule, req, url)) continue;
        for (const header of rule.headers) res.setHeader(header.key, fill(header.value, matched.names, matched.match));
      }
      const isFile = name => fileFor(name) !== null;
      // Translated lessons live beside the site (i18n/<lang>/...), so /i18n/
      // resolves from the repository root instead of site/.
      const fileFor = name => {
        const root = name.startsWith('/i18n/') ? REPO_ROOT : SITE;
        const filename = path.resolve(root, '.' + name);
        return filename.startsWith(root + path.sep) && fs.existsSync(filename) && fs.statSync(filename).isFile()
          ? filename
          : null;
      };
      if (!routed && destination === '/') destination = '/index.html';
      const served = name => {
        const pathname = name.split('?')[0];
        return handlers[pathname] || isFile(pathname);
      };
      if (!routed && !served(destination)) {
        for (const rule of config.rewrites) {
          const current = destination.split('?')[0];
          const match = /:\w/.test(rule.source) ? current.match(compile(rule.source).regex) : rule.source === current && [];
          if (!match || !matches(rule, req)) continue;
          destination = fill(rule.destination, compile(rule.source).names, match);
          if (served(destination)) break;
        }
      }
      const target = new URL(destination, 'http://127.0.0.1');
      for (const [key, value] of target.searchParams) url.searchParams.append(key, value);
      req.query = queryObject(url.searchParams);
      if (handlers[target.pathname]) return await handlers[target.pathname](req, res);
      if (!isFile(target.pathname)) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(path.join(SITE, '404.html')));
      }
      const extension = path.extname(target.pathname);
      if (!res.hasHeader('Content-Type')) res.setHeader('Content-Type', TYPES[extension] || 'application/octet-stream');
      if (req.method === 'HEAD') return res.end();
      if (localLinks && ['.txt', '.xml'].includes(extension)) {
        return res.end(fs.readFileSync(fileFor(target.pathname), 'utf8').replaceAll(ORIGIN, `http://${req.headers.host}`));
      }
      fs.createReadStream(fileFor(target.pathname)).pipe(res);
    } catch {
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Local preview failed.');
    }
  });
}

if (require.main === module) {
  const port = Number(process.argv[2] || 8795);
  createServer({ localLinks: process.argv.includes('--local-links'), cdn: process.argv.includes('--cdn') }).listen(port, '127.0.0.1', () => console.log(`Agent site preview: http://127.0.0.1:${port}`));
}
module.exports = { createServer };
