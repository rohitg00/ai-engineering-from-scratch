const fs = require('node:fs');
const path = require('node:path');
const { ORIGIN, PAGES } = require('../lib/agent-content');
const { agentFrontMatter } = require('../lib/agent-search');
const { htmlToMarkdown } = require('../lib/html-markdown');

const ROOT = path.join(__dirname, '..');
const REPO = 'https://github.com/rohitg00/ai-engineering-from-scratch';

function pageMarkdown(html, filename) {
  const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || filename;
  const text = htmlToMarkdown(html, { base: ORIGIN + '/' + filename, keepHeading: true }).body;
  return `${agentFrontMatter()}# ${title}\n\nCanonical page: ${ORIGIN}/${filename === 'index.html' ? '' : filename}\n\n${text}\n\n[Curriculum index](${ORIGIN}/llms.txt) | [API and MCP docs](${ORIGIN}/docs)\n`;
}

const DISCOVERY_HEADING = '## API and MCP';

function withDiscovery(llms) {
  if (llms.split('\n').includes(DISCOVERY_HEADING)) return llms;
  const discovery = `${DISCOVERY_HEADING}\n\n- [AI Engineering from Scratch API docs](${ORIGIN}/docs): public read-only API, authentication policy, errors, quotas, and versioning.\n- [OpenAPI 3.1](${ORIGIN}/openapi.json): typed REST operations.\n- [MCP manifest](${ORIGIN}/server.json): connect using Streamable HTTP at ${ORIGIN}/mcp.\n- [Agent skill](${ORIGIN}/skill.md): how an agent searches and reads this site.\n\n`;
  const at = llms.search(/^## /m);
  return at < 0 ? llms.trimEnd() + '\n\n' + discovery : llms.slice(0, at) + discovery + llms.slice(at);
}

function build() {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'lesson-seo.json'), 'utf8'));
  const entries = Object.values(manifest.lessons).map(entry => ({
    path: entry.path, kind: 'lesson', title: entry.title, description: entry.description,
    url: entry.canonicalUrl, sourceUrl: `${REPO}/blob/main/${entry.path}/docs/en.md`,
    ...(Array.isArray(entry.translations) ? { translations: entry.translations } : {}),
    markdown: fs.readFileSync(path.join(ROOT, entry.path, 'docs/en.md'), 'utf8'),
  }));
  for (const directory of fs.readdirSync(path.join(ROOT, 'projects')).sort()) {
    if (directory.startsWith('_') || !fs.existsSync(path.join(ROOT, 'projects', directory, 'project.json'))) continue;
    const project = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects', directory, 'project.json'), 'utf8'));
    const resourcePath = `projects/${directory}`;
    entries.push({ path: resourcePath, kind: 'project', title: project.title,
      description: project.summary, url: `${ORIGIN}/projects/${encodeURIComponent(project.id)}`,
      sourceUrl: `${REPO}/blob/main/${resourcePath}/README.md`,
      markdown: fs.readFileSync(path.join(ROOT, resourcePath, 'README.md'), 'utf8'),
    });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  fs.mkdirSync(path.join(ROOT, 'generated'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'generated/agent-content.json'), JSON.stringify(entries));
  fs.mkdirSync(path.join(__dirname, 'agent-pages'), { recursive: true });
  for (const filename of new Set(Object.values(PAGES))) {
    const html = fs.readFileSync(path.join(__dirname, filename), 'utf8');
    const markdown = filename === 'developer.html'
      ? `${agentFrontMatter()}${fs.readFileSync(path.join(__dirname, 'developer.md'), 'utf8').trimEnd()}\n\n## Summary shown on the HTML page\n\n${htmlToMarkdown(html, { base: ORIGIN + '/developer' }).body}\n`
      : pageMarkdown(html, filename);
    fs.writeFileSync(path.join(__dirname, 'agent-pages', filename.replace('.html', '.md')), markdown);
  }
  const llmsPath = path.join(__dirname, 'llms.txt');
  const llms = fs.readFileSync(llmsPath, 'utf8');
  const next = withDiscovery(llms);
  if (next !== llms) fs.writeFileSync(llmsPath, next);
  console.log(`Built ${entries.length} agent resources and ${new Set(Object.values(PAGES)).size} Markdown pages.`);
}

if (require.main === module) build();
module.exports = { pageMarkdown, withDiscovery, build };
