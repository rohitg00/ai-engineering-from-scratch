const { problem, apiHeaders, createLimiter } = require('../lib/agent-http');

const limit = createLimiter();

module.exports = (req, res) => {
  apiHeaders(res);
  if (!limit(req, res)) return;
  problem(req, res, 404, 'resource_not_found', 'This endpoint does not exist.', 'Start at /docs, /openapi.json, or /api/v1.');
};
