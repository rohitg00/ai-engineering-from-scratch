const fs = require('node:fs');
const path = require('node:path');
const { problem, pageError, apiHeaders, createLimiter } = require('../lib/agent-http');

const limit = createLimiter();

module.exports = (req, res, negotiated = false) => {
  const requested = String(req.url || '').split('?')[0];
  const api = req.query?.api === '1' || (!negotiated && req.query?.page !== '1' && requested.startsWith('/api/'));
  if (api) {
    apiHeaders(res);
    if (!limit(req, res)) return;
    return problem(req, res, 404, 'resource_not_found', 'This endpoint does not exist.', 'Start at /docs, /openapi.json, or /api/v1.');
  }
  pageError(req, res, {
    status: 404,
    code: 'resource_not_found',
    title: 'Page not found',
    detail: 'This path does not exist on AI Engineering from Scratch.',
    html: fs.readFileSync(path.join(__dirname, '../site/404.html'), 'utf8'),
  });
};
