---
slug: best-ai-engineering-projects
type: comparison
group: courses
title: "Best AI Engineering Projects for a Portfolio in 2026"
description: "The AI engineering portfolio projects that five published lists agree on, what each one proves, and which of our 79 graded project briefs build them."
phrase: "ai engineering projects"
searches: 110
difficulty: 20
searches_date: 2026-12-09
searches_source: "DataForSEO Labs keyword_overview (US, en), pulled 2026-12-09 via treg; data last updated 2026-11-17. The same pull measured 'ai engineer portfolio projects' at 10 searches, with no difficulty score."
updated: 2026-12-09
lessons:
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/07-advanced-rag
  - phases/11-llm-engineering/03-structured-outputs
  - phases/11-llm-engineering/09-function-calling
  - phases/14-agent-engineering/01-the-agent-loop
  - phases/11-llm-engineering/10-evaluation
  - phases/14-agent-engineering/30-eval-driven-agent-development
  - phases/13-tools-and-protocols/07-building-an-mcp-server
  - phases/11-llm-engineering/08-fine-tuning-lora
  - phases/11-llm-engineering/13-production-app
  - phases/19-capstone-projects/08-production-rag-chatbot
  - phases/19-capstone-projects/03-realtime-voice-assistant
  - phases/19-capstone-projects/07-end-to-end-fine-tuning-pipeline
  - phases/19-capstone-projects/13-mcp-server-with-registry
sources:
  - https://github.com/landedjobs/ai-engineer-portfolio-projects
  - https://www.dataquest.io/blog/ai-projects/
  - https://careery.pro/blog/ai-careers/ai-engineer-project-ideas
  - https://labs.codersarts.com/blog/portfolio-projects/ai-engineer-portfolio-projects
  - https://dev.to/klement_gunndu/5-ai-portfolio-projects-that-actually-get-you-hired-in-2026-5bpl
  - https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/projects
faq:
  - q: "What are the best AI engineering projects for a portfolio?"
    a: "The five lists we read agree on two projects: a retrieval (RAG) system over real documents that cites its sources, and an agent that calls tools within set limits. Most also name structured extraction with validation, a deployed service behind an API, and an evaluation harness. Build the first two, then add whichever of the others fits the job you want."
  - q: "How many projects should an AI engineering portfolio have?"
    a: "Fewer than most people build. Dataquest says three well-chosen projects are enough, and Careery suggests three from different difficulty tiers. Landed's list says depth on four to six evaluated projects beats a long list of clones. Each one needs a README, numbers from an evaluation and an honest list of failure modes."
  - q: "Are guided or tutorial projects worth putting in a portfolio?"
    a: "Only after you change them. Codersarts lists tutorial-based projects as the first reason portfolios do not get interviews, and Landed calls copy-pasted demos a red flag. A guided project teaches the mechanism. Swap in your own data, measure it, deploy it and write down what broke, and it becomes your work."
  - q: "Do I need a GPU or a paid model API to build these projects?"
    a: "For the 79 graded projects in this curriculum, no. Their core tests use local fixtures and need no model credentials; a live model is optional. Capstone briefs, such as fine-tuning an 8B-class model, sit outside that graded set and state their own requirements. For the other lists, check each project's stack, since several assume a hosted model API."
  - q: "Do I get a certificate for finishing a project here?"
    a: "You can download one, but it is self-attested. When your own grader report shows every stage passing, the project page builds a printable completion certificate. It is a local community record, not a proctored or vendor credential, so the repository and its evaluation numbers are the real proof for a reviewer."
---

The best AI engineering portfolio projects are a retrieval (RAG) system that cites its sources and measures its own errors, and a tool-calling agent that works inside set limits. All five project lists we read name both, and most add structured extraction, a deployed API and an evaluation harness. This page is published by the maintainers of AI Engineering from Scratch, whose 79 graded project briefs are one of the six sources compared below.

## The project ideas at a glance

| Project idea | What it shows a reviewer | Lists that name it (of 5) | Graded project here | Level, language and time here |
|---|---|---|---|---|
| RAG over real documents, with citations | Retrieval, grounding, and knowing when the answer is not in the documents | 5 | Document QA With Citations and LangChain; Retrieval Evaluation Lab; RAG Freshness Pipeline | Levels 2, 2 and 3; Python; about 8 hours each |
| Tool-calling agent with limits | Loop design, tool permissions, stopping on evidence or budget | 5 | Tiny Coding Agent; Research Report Agent; Tool Call Firewall | Level 1, Python, 8 hours; level 2, Rust, Python and TypeScript, 7 stages, 20 hours; level 4, Rust, 8 hours |
| Structured extraction with validation | Typed output, source spans, review of uncertain fields | 4 | Document Extraction Review Desk; Meeting Notes to Actions; JSON Schema Output Guard | Levels 2, 2 and 1; Python and TypeScript; about 8 hours each |
| Deployed service behind an API | That you can ship software, not a notebook | 3 | None; every graded project runs locally | A lesson and capstone briefs only |
| Evaluation or regression harness | Golden sets, release gates, comparing versions | 3 | Prompt Regression Tester; Local Model Evaluation Harness; Report Judge | Levels 1, 2 and 3; Python; about 8 hours each |
| Data analyst or text-to-SQL | Safe query generation and a record of what ran | 4 | CSV Question Workbench | Level 2, Python, about 8 hours |
| Voice assistant | Audio handling, streaming and latency | 3 | Voice Note Transcriber Pipeline, which processes recorded notes and is not live conversation. Its offline demo runs on a supplied transcript fixture; recognizing your own audio needs a transcription endpoint you provide | Level 3, Python, about 8 hours |
| Code review agent | Reading diffs, combining several reviewers | 2 | Multi-Agent Code Review Panel; PR Review Reporter | Level 3, TypeScript; level 2, Python and TypeScript |
| Fine-tuning a small model | Training data, LoRA, comparison with the base model | 1 | None; a capstone brief only | Not graded |
| MCP server | Tool discovery and a standard protocol boundary | 1 | MCP Tool Discovery Workbench; Persistent Memory Server | Level 4, Python and TypeScript, about 10 hours; level 3, TypeScript and Rust |

The five lists are Landed's GitHub catalog, Dataquest, Careery, Codersarts and a DEV Community post, each read on 9 December 2026 and linked in this page's sources. "Lists that name it" is our count of how many of the five include a project of that kind; Landed counts where one of its ten themes or build guides matches. The last two columns come from the `projects/` folder of this repository on the same day.

## The six sources compared

| Source | What it gives you | Size | Time estimates | Who publishes it |
|---|---|---|---|---|
| Landed, ai-engineer-portfolio-projects | A catalog grouped by theme with references, plus 10 step-by-step build guides and README and eval report templates | 86 projects in 10 themes | Difficulty labels, not hours | Landed, a jobs company; free under the MIT licence; links to its own free courses |
| Dataquest, Best AI Projects to Build in 2026 | A sequence from beginner to portfolio-ready, with advice on which three to build | 10 projects | 1 weekend to 4 weeks each | Dataquest, dated 4 July 2026; links to its AI Engineering in Python career path |
| Careery, project ideas for AI engineers | A ranking by difficulty with a Cursor prompt for each project | 8 projects | 1 to 2 days up to 2 to 4 weeks | Careery, published 12 February 2026; the page also advertises a Premium plan |
| Codersarts, AI engineer portfolio projects | Business problem, architecture and stack for each idea | 10 projects | 2 to 6 weeks each | Codersarts, dated 15 July 2026; ends with an offer of its mentorship programs |
| A DEV Community post | Short code for each project with LangChain, LangGraph, DeepEval and FastAPI | 5 projects | Not stated | An individual DEV author; posted 7 March 2026 |
| AI Engineering from Scratch projects (this site) | A starter workspace, cumulative stage tests and a reference solution per project | 79 ready, 25 more planned | About 8 hours for most; 10 to 20 hours for a few | The maintainers of this curriculum; free |

The first five are idea lists: they tell you what to build and leave the building to you. Ours is a set of graded briefs: you implement each stage in your own workspace and a local grader runs tests against your code. That difference is the reason to use one or the other.

## How to choose

### Choose an idea list when

- You already know how to build the mechanism and need a target. Dataquest's sequencing and Landed's polish checklist (architecture diagram, clean-clone setup, demo, an eval table with three or more metrics, cost, failure modes) are the most useful parts.
- You want to work in the popular frameworks from day one. The DEV post's code uses LangChain, LangGraph, DeepEval and FastAPI.

### Choose a graded brief when

- You do not yet know how retrieval scoring, an agent's stop condition or a release gate works inside, and you want tests to tell you when you got it right.
- You have no GPU and no API budget. The core tests run on local fixtures.
- You want to see the measurement before you write about it. Retrieval Evaluation Lab, for example, computes precision and recall at k and compares two systems query by query.

### Pick your three

If you build three, cover RAG, an agent and an evaluation. In our catalog that could be Document QA With Citations, then Tiny Coding Agent or Research Report Agent, then Prompt Regression Tester. For a longer build, [the Production RAG Chatbot capstone](/learn/capstone-projects/production-rag-chatbot) describes the full production shape in about 30 hours, as a brief rather than a graded project.

## Where this catalog is weaker

- **The projects are guided.** A reviewer who opens a finished brief sees that you followed our stages. Codersarts and Landed both warn against tutorial clones. Change the data, the domain or the interface before you pin it.
- **Nothing is deployed.** Every graded project runs on your machine. Landed and Careery both ask for a live demo link. Our [production application lesson](/learn/llm-engineering/production-app) covers the serving side; the deployment is yours to do.
- **The fixtures are ours.** Our projects README says evaluation scores describe the published fixtures and do not establish production performance. Run them on your own documents before you quote a number.
- **Gaps in the catalog.** There is no graded fine-tuning project and no live voice agent. Both exist only as capstone briefs: [the fine-tuning pipeline capstone](/learn/capstone-projects/end-to-end-fine-tuning-pipeline) and [the real-time voice capstone](/learn/capstone-projects/realtime-voice-assistant).
- **The certificate is self-attested.** It is not proctored or independently verified.

## Turning a brief into a portfolio project

Finish the stages, then do the parts a reviewer looks for. Replace the fixture with a document set from a domain you know. Write a small golden set and report three numbers before and after one change. Put the tool behind an API and record a short demo. Write a README with the problem, a diagram, the numbers, the cost and the cases that still fail. The lists above agree on that order of evidence even where they disagree on the projects.

For an MCP project, the graded MCP Tool Discovery Workbench pairs with [the MCP server capstone](/learn/capstone-projects/mcp-server-with-registry), which adds a registry, authorization and audit. The full catalog is on the [projects page](/projects), and the [interview bank](/interviews) has questions on the same topics for when a reviewer asks you to explain your choices.

{{faq}}

## Learn it by building

Each project idea above rests on a few lessons. Read these before you start the matching project:

1. [RAG (Retrieval-Augmented Generation)](/learn/llm-engineering/rag), then [Advanced RAG (Chunking, Reranking, Hybrid Search)](/learn/llm-engineering/advanced-rag): the RAG projects.
2. [Structured Outputs: JSON, Schema Validation, Constrained Decoding](/learn/llm-engineering/structured-outputs): the extraction projects.
3. [Function Calling & Tool Use](/learn/llm-engineering/function-calling) and [The Agent Loop: Observe, Think, Act](/learn/agent-engineering/the-agent-loop): the agent projects.
4. [Evaluation & Testing LLM Applications](/learn/llm-engineering/evaluation) and [Eval-Driven Agent Development](/learn/agent-engineering/eval-driven-agent-development): the evaluation harnesses.
5. [Building an MCP Server: Stateless Python and TypeScript](/learn/tools-and-protocols/building-an-mcp-server): the MCP projects.
6. [Fine-Tuning with LoRA & QLoRA](/learn/llm-engineering/fine-tuning-lora): the fine-tuning idea none of our graded projects cover.
7. [Building a Production LLM Application](/learn/llm-engineering/production-app): the deployment step every list asks for.
