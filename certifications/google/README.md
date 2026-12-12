# Google Cloud certification curriculum

Professional Agentic Architect and Generative AI Leader are planned. This
preview provides the shared program and [tutor onboarding](GETTING_STARTED.md);
it does not publish any Google lessons or practice exams.

This is an independent community curriculum. It is not affiliated with, endorsed
by, sponsored by, or authorized by Google. It does not issue credentials or
guarantee a passing result.

## Wave 1 lesson split

These are proposed lesson topics, not published routes or official exam domains.

| Owner | Lesson topics |
|---|---|
| Shared foundations (write once, use in both tracks) | Generative AI and model limits; Gemini models and model selection; prompts and context; grounding and retrieval; output evaluation and human review; responsible AI and data governance |
| Professional Agentic Architect | Agent patterns and orchestration; low-code agent design; enterprise data and workflow integrations; coding agents on Google Cloud; repository instructions and reusable skills; MCP tool contracts; ADK agent development; state and sessions; multimodal and structured agent inputs; A2A delegation; Agent Engine deployment; Cloud Run deployment; agent evaluation datasets; regression testing and traces; latency, cost, and rollout controls; identity and least privilege; secrets and data boundaries; approval gates and auditability; deployed ADK + MCP capstone |
| Generative AI Leader | Google Cloud product selection scenarios; use-case and workflow prioritization; adoption and change management; business value and success metrics; rollout strategy and stakeholder alignment |

The Architect track can point to the existing Claude agent-pattern and eval
lessons and AAIF MCP lessons as optional deep dives rather than repeating them.
Its capstone is planned alongside a diagnostic and two mocks. Leader is planned
with one diagnostic, one mock, and a short Cloud Digital Leader bridge page.

## Authoring and publication

- Put shared and track-specific lessons under one `lessons/` directory. Order
  them in the individual `tracks/*.json` files and maintain dependencies in
  [prerequisites.json](prerequisites.json). Put original diagnostics and mocks
  under `assessments/`.
- Follow the certification lesson contract in [AGENTS.md](../../AGENTS.md). Keep
  labs credential-free by default with fixtures or simulators and deterministic
  tests. Optional live labs must document their budget and teardown.
- Recheck the [source verification ledger](research/source-verification-ledger.md)
  and record each track's guide version and verification date before publication.
- Remove the program's `planned` status when registering the first complete
  track. Do not create placeholder track manifests, lessons, or assessments.
- This program ships on GitHub and the website, outside the EPUB/PDF and
  machine-translation workflows.
