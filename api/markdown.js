const fs = require('node:fs');
const path = require('node:path');
const { PAGES } = require('../lib/agent-content');
const { representation, prefersJson, send, problem } = require('../lib/agent-http');
const pageNotFound = require('./page-not-found');

const ORIGIN = 'https://aiengineeringfromscratch.com';

module.exports = (req, res) => {
  res.setHeader('Vary', 'Accept, Accept-Encoding');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=86400, must-revalidate');
  res.setHeader('X-API-Version', '1');
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    res.setHeader('Allow', 'GET, HEAD');
    return problem(req, res, 405, 'method_not_allowed', 'Use GET or HEAD to read public resources.');
  }
  const requested = req.query?.path ?? '/';
  if (typeof requested !== 'string') return problem(req, res, 400, 'invalid_parameter', 'Supply path once as a string.');
  const filename = Object.hasOwn(PAGES, requested) ? PAGES[requested] : null;
  if (!filename) return pageNotFound(req, res);
  const json = prefersJson(req.headers.accept);
  const type = representation(req.headers.accept);
  if (!type && !json) return problem(req, res, 406, 'representation_not_supported', 'Request text/html, text/markdown, or application/json.');
  try {
    const root = path.join(__dirname, '../site');
    const markdown = () => fs.readFileSync(path.join(root, 'agent-pages', filename.replace('.html', '.md')), 'utf8');
    if (json) return send(req, res, 200, 'application/json', JSON.stringify({ path: requested, url: ORIGIN + requested, markdown: markdown() }) + '\n');
    send(req, res, 200, type, type === 'text/html' ? fs.readFileSync(path.join(root, filename), 'utf8') : markdown());
  } catch {
    problem(req, res, 503, 'content_unavailable', 'This page is temporarily unavailable.', 'Retry later or use /llms.txt to find the source on GitHub.');
  }
};
