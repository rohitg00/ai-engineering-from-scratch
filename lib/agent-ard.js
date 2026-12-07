const { ORIGIN, SEARCH_PATH } = require('./agent-directive');

const PUBLISHER = new URL(ORIGIN).hostname;
const ARD_PATH = '/.well-known/ard.json';
const MCP_CARD_PATH = '/.well-known/mcp.json';
const OPENAPI_PATH = '/openapi.json';
const ARD_LINK = `<link rel="ard" href="${ARD_PATH}">`;
const QUERIES = {
  mcp: [
    'explain how self-attention works with a lesson built from scratch',
    'find a free lesson on retrieval-augmented generation',
    'read the Markdown of an AI engineering lesson about transformers',
  ],
  api: [
    'search a free AI engineering course for lessons on fine-tuning',
    'list AI engineering lessons and projects with their source links',
    'get the original Markdown of an AI engineering lesson',
  ],
  skill: [
    'teach me how embeddings work from first principles',
    'find a practice exercise on gradient descent',
    'give me interview questions on serving large language models',
  ],
};

function urn(namespace, name) {
  return `urn:air:${PUBLISHER}:${namespace}:${name}`;
}

function absolute(url) {
  return new URL(url, ORIGIN).href;
}

function mcpEntry(server, tools) {
  const remote = server.remotes[0];
  return {
    identifier: urn('mcp', server.name.split('/').pop()),
    displayName: server.title || server.name,
    type: 'application/mcp-server-card+json',
    url: absolute(MCP_CARD_PATH),
    description: server.description,
    version: server.version,
    capabilities: tools.map(tool => tool.name),
    tags: ['ai-engineering', 'course', 'mcp'],
    metadata: { endpoint: remote.url, transport: remote.type },
    representativeQueries: QUERIES.mcp,
  };
}

function apiEntry(openapi) {
  const operations = Object.values(openapi.paths).filter(item => item.get && item.get.responses['200']).map(item => item.get.operationId);
  return {
    identifier: urn('api', 'public-resources'),
    displayName: openapi.info.title,
    type: 'application/vnd.oai.openapi+json',
    url: absolute(OPENAPI_PATH),
    description: openapi.info.description,
    version: openapi.info.version,
    capabilities: operations,
    tags: ['ai-engineering', 'course', 'openapi'],
    metadata: { search: `${ORIGIN}${SEARCH_PATH}?q={query}`, llmsTxt: absolute('/llms.txt'), documentation: absolute('/docs') },
    representativeQueries: QUERIES.api,
  };
}

function skillEntry(skill) {
  return {
    identifier: urn('skill', skill.name),
    displayName: skill.name,
    type: 'application/agent-skills+md',
    url: absolute(skill.url),
    description: skill.description,
    tags: ['ai-engineering', 'course', 'agent-skill'],
    metadata: { digest: skill.digest },
    representativeQueries: QUERIES.skill,
  };
}

function ardManifest({ server, tools, openapi, skills }) {
  return { entries: [mcpEntry(server, tools), apiEntry(openapi), ...skills.skills.map(skillEntry)] };
}

module.exports = { ARD_PATH, ARD_LINK, PUBLISHER, ardManifest };
