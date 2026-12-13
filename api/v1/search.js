const { search, resultsMarkdown, SearchInputError, MAX_QUERY } = require('../../lib/agent-search');
const { quality, send, problem, apiHeaders, cacheable, createLimiter } = require('../../lib/agent-http');

const METHODS = ['GET', 'HEAD', 'QUERY'];
const MAX_BODY = 4096;
const BODY_SHAPE = 'Send the query as plain text or as JSON {"q": "..."}.';

function readStream(req) {
  return new Promise((resolve, reject) => {
    if (typeof req.on !== 'function') return resolve('');
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) return reject(new SearchInputError(`The request body must be at most ${MAX_BODY} bytes.`));
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function bodyQuery(body, contentType) {
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  const size = typeof body === 'string' ? Buffer.byteLength(body) : Buffer.byteLength(JSON.stringify(body) || '');
  if (size > MAX_BODY) throw new SearchInputError(`The request body must be at most ${MAX_BODY} bytes.`);
  if (typeof body === 'string') {
    if (!/^application\/json\b/i.test(contentType || '')) return body;
    try { body = JSON.parse(body); } catch { throw new SearchInputError('The JSON body must be an object with a string q.'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SearchInputError(BODY_SHAPE);
  if (typeof body.q === 'string') return body.q;
  const keys = Object.keys(body);
  if (/^application\/x-www-form-urlencoded\b/i.test(contentType || '') && keys.length === 1 && body[keys[0]] === '') return keys[0];
  throw new SearchInputError(BODY_SHAPE);
}

function createHandler({ run = search, limit = createLimiter() } = {}) {
  return async (req, res) => {
    apiHeaders(res);
    if (!limit(req, res)) return;
    const method = req.method || 'GET';
    if (!METHODS.includes(method)) {
      res.setHeader('Allow', METHODS.join(', '));
      return problem(req, res, 405, 'method_not_allowed', 'Use GET or HEAD with ?q=, or QUERY with the question in the body.');
    }
    const accept = req.headers?.accept;
    const jsonQuality = quality(accept, 'application/json');
    const markdownQuality = quality(accept, 'text/markdown');
    if (!jsonQuality && !markdownQuality) return problem(req, res, 406, 'representation_not_supported', 'Request text/markdown or application/json.');
    const namesJson = /(?:^|,)\s*application\/json\s*(?:;|,|$)/i.test(accept || '');
    const json = jsonQuality > markdownQuality || (jsonQuality === markdownQuality && namesJson);
    try {
      const args = { ...req.query };
      if (method === 'QUERY') {
        const body = req.body === undefined ? await readStream(req) : req.body;
        args.q = bodyQuery(body, req.headers?.['content-type']);
      }
      if ('limit' in args) {
        if (typeof args.limit !== 'string' || !/^\d+$/.test(args.limit)) throw new SearchInputError('limit must be an integer query parameter.');
        args.limit = Number(args.limit);
      }
      const found = run(args);
      const body = json ? JSON.stringify(found) + '\n' : resultsMarkdown(found);
      if (method !== 'QUERY') cacheable(res);
      send(req, res, 200, json ? 'application/json' : 'text/markdown', body);
    } catch (error) {
      if (error instanceof SearchInputError) return problem(req, res, 400, 'invalid_parameter', error.message, `Example: /.well-known/search?q=how+does+attention+work. q is at most ${MAX_QUERY} characters.`);
      problem(req, res, 503, 'content_unavailable', 'Search is temporarily unavailable.', 'Retry later or read /llms.txt.');
    }
  };
}

module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.bodyQuery = bodyQuery;
