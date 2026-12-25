const { quality, send, problem, apiHeaders, cacheable, createLimiter } = require('../../lib/agent-http');

const ORIGIN = 'https://aiengineeringfromscratch.com';
const INDEX = {
  name: 'AI Engineering from Scratch public API',
  version: '1',
  description: 'Read-only, public curriculum search and source. No authentication is required.',
  openapi: `${ORIGIN}/openapi.json`,
  docs: `${ORIGIN}/docs`,
  mcp: `${ORIGIN}/mcp`,
  llms: `${ORIGIN}/llms.txt`,
  endpoints: [
    { operationId: 'searchCurriculumV1', method: 'GET', url: `${ORIGIN}/api/v1/catalog`, description: 'Search lessons and projects by title, description, and path.' },
    { operationId: 'readResourceV1', method: 'GET', url: `${ORIGIN}/api/v1/resource`, description: 'Read the original Markdown of one lesson or project by path.' },
    { operationId: 'searchSiteV1', method: 'GET', url: `${ORIGIN}/.well-known/search`, description: 'Search lesson passages with keywords or a question.' },
    { operationId: 'getPublicRepresentationV1', method: 'GET', url: `${ORIGIN}/api/v1/markdown`, description: 'Read a navigation page as HTML or Markdown.' },
  ],
};
const BODY = JSON.stringify(INDEX) + '\n';

function createHandler({ limit = createLimiter() } = {}) {
  return (req, res) => {
    apiHeaders(res);
    if (!limit(req, res)) return;
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return problem(req, res, 405, 'method_not_allowed', 'Use GET or HEAD.');
    }
    if (!quality(req.headers.accept, 'application/json')) return problem(req, res, 406, 'representation_not_supported', 'Request application/json.');
    cacheable(res);
    send(req, res, 200, 'application/json', BODY);
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.INDEX = INDEX;
