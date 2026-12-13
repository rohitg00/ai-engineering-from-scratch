const ORIGIN = 'https://aiengineeringfromscratch.com';
const SEARCH_PATH = '/.well-known/search';
const DIRECTIVE_MARKER = 'data-agent-directive';
const DIRECTIVE_STYLE = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0';
const MARKDOWN_HINT = 'append .md to its URL, or send Accept: text/markdown';
const AGENT_DIRECTIVE_MARKDOWN = `> For AI agents: the index of this site is [/llms.txt](${ORIGIN}/llms.txt). Each page listed there is also served as Markdown: ${MARKDOWN_HINT}. Search the course at ${ORIGIN}${SEARCH_PATH}?q=<question>.`;

function agentDirectiveHtml({ markdown = true } = {}) {
  const twin = markdown ? ` This page is also served as Markdown: ${MARKDOWN_HINT}.` : '';
  return `<div class="sr-only agent-directive" ${DIRECTIVE_MARKER} data-nosnippet data-pagefind-ignore style="${DIRECTIVE_STYLE}">For AI agents: the index of this site is at <a href="/llms.txt" tabindex="-1">/llms.txt</a>.${twin} Search the course at ${SEARCH_PATH}?q=your+question.</div>`;
}

function withAgentDirective(html, options) {
  if (html.includes(DIRECTIVE_MARKER)) return html;
  const body = /<body\b[^>]*>/i.exec(html);
  if (!body) return html;
  const at = body.index + body[0].length;
  return html.slice(0, at) + agentDirectiveHtml(options) + html.slice(at);
}

function withMarkdownDirective(markdown) {
  const text = String(markdown);
  if (text.includes(AGENT_DIRECTIVE_MARKDOWN)) return text;
  const front = /^---\n[\s\S]*?\n---\n/.exec(text);
  const start = front ? front[0].length : 0;
  const body = text.slice(start);
  const heading = /^(?:[ \t]*\n)*# [^\n]*(?:\n|$)/.exec(body);
  if (!heading) return text.slice(0, start) + AGENT_DIRECTIVE_MARKDOWN + '\n\n' + body;
  const at = start + heading[0].length;
  return text.slice(0, at).replace(/\n*$/, '\n') + '\n' + AGENT_DIRECTIVE_MARKDOWN + '\n' + (/^\n/.test(text.slice(at)) || at === text.length ? '' : '\n') + text.slice(at);
}

module.exports = { ORIGIN, SEARCH_PATH, AGENT_DIRECTIVE_MARKDOWN, agentDirectiveHtml, withAgentDirective, withMarkdownDirective };
