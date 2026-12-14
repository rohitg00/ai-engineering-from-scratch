# Start preparing for a Google Cloud certification

AEFS provides independent study paths for Google Cloud credentials:

| If your goal is… | AEFS route | Official Google Cloud page |
|---|---|---|
| Choose generative AI products, govern risk, and lead adoption | **Live:** [Generative AI Leader (`gai-l`)](tracks/gai-l.json) — 11 lessons, diagnostic, 50-question mock, and [Cloud Digital Leader bridge](CLOUD_DIGITAL_LEADER_BRIDGE.md) | [Generative AI Leader](https://cloud.google.com/learn/certification/generative-ai-leader) |
| Set up, deploy, operate, and secure cloud workloads | **Live:** [Associate Cloud Engineer (`ace`)](tracks/ace.json) — seven lessons, diagnostic, 50-question mock, and a Cloud Run retrieval capstone for an AI agent | [Associate Cloud Engineer](https://cloud.google.com/learn/certification/cloud-engineer) |
| Design and operate cloud solutions against business, security, and reliability requirements | **Live:** [Professional Cloud Architect (`pca`)](tracks/pca.json) — 7 lessons, diagnostic, 56-question standard-exam mock, [practice casebook](PCA_CASEBOOK.md), and architecture packet | [Professional Cloud Architect](https://cloud.google.com/learn/certification/cloud-architect) |
| Design, build, and operate governed data systems | **Live:** [Professional Data Engineer (`pde`)](tracks/pde.json) — ten lessons, diagnostic, 50-question mock, and a data platform release rehearsal | [Professional Data Engineer](https://cloud.google.com/learn/certification/data-engineer) |
| Train, serve, and operate predictive and generative models | **Live:** [Professional Machine Learning Engineer (`pmle`)](tracks/pmle.json) — eight offline lessons, diagnostic, 55-question mock, and a monitored release capstone | [Professional Machine Learning Engineer](https://cloud.google.com/learn/certification/machine-learning-engineer) |
| Govern delivery pipelines and operate reliable production systems | **Live:** [Professional Cloud DevOps Engineer (`devops`)](tracks/devops.json) — seven lessons, diagnostic, 50-question mock, and a release rehearsal | [Professional Cloud DevOps Engineer](https://cloud.google.com/learn/certification/cloud-devops-engineer) |
| Design, build, evaluate, deploy, and govern agents on Google Cloud | **Live:** [Professional Agentic Architect (`google-paa`)](tracks/google-paa.json) — 25 lessons, capstone, diagnostic, and two 55-question mocks | [Professional Agentic Architect](https://cloud.google.com/learn/certification/agentic-architect) |

Use [the Google certification tutor](../../skills/google-certification/SKILL.md)
to choose a route, work through lessons interactively, and track progress in
`GOOGLE-CERTIFICATION.md`. In a compatible agent, ask it to use
`google-certification`; in Claude Code, run `/google-certification`.

Before running a lab or its tests, use a local checkout or download the lesson's
`code/` and `outputs/` directories into the same lesson directory. From that
directory, run `python3 code/main.py` and
`python3 -m unittest discover -s code/tests -v` for the PCA labs. If the files
are unavailable, continue with the reading and report the lab as not run.

See the [source verification ledger](research/source-verification-ledger.md)
for the guide links and Vertex AI -> Gemini Enterprise Agent Platform naming notes.

For ACE, start with the [diagnostic](assessments/ace/diagnostic.json) or open
the [web track](https://aiengineeringfromscratch.com/certification?id=google-ace)
to take it interactively. Pick a 14-day or 28-day plan from the track manifest.
Work through lessons 40–46, then take the 120-minute [full mock](assessments/ace/mock-01.json).
The labs run offline by default; the capstone's cloud runbook is optional.

For PMLE, take the [diagnostic](assessments/pmle/diagnostic.json) from the
[web track](https://aiengineeringfromscratch.com/certification?id=google-pmle),
follow the 14-day or 28-day plan through lessons 80–87, then take the 120-minute
[full mock](assessments/pmle/mock-01.json). The capstone rehearses promotion,
rollback, and incident escalation without deploying resources.

For DevOps, start with the [diagnostic](assessments/devops/diagnostic.json) on
the [web track](https://aiengineeringfromscratch.com/certification?id=google-devops)
or choose a 14-day or 28-day plan. Work through lessons 100–105 and rehearse
the release in lesson 119 before taking the [timed mock](assessments/devops/mock-01.json).

For PDE, start with the [diagnostic](assessments/pde/diagnostic.json) on the
[web track](https://aiengineeringfromscratch.com/certification?id=google-pde).
Follow the 14-day or 28-day plan, rehearse the release in lesson 139, then take
the 120-minute [full mock](assessments/pde/mock-01.json). All PDE labs use local
fixtures and require no cloud credentials.

AEFS is not affiliated with Google. Check Google's official pages for current
exam details.
