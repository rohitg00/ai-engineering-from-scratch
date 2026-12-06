const fs = require('node:fs');
const path = require('node:path');
const { pageError } = require('../lib/agent-http');

module.exports = (req, res) => pageError(req, res, {
  status: 404,
  code: 'resource_not_found',
  title: 'Page not found',
  detail: 'This path does not exist on AI Engineering from Scratch.',
  html: fs.readFileSync(path.join(__dirname, '../site/404.html'), 'utf8'),
});
