# Start preparing for a Google Cloud certification

AEFS provides independent study paths for Google Cloud credentials:

| If your goal is… | AEFS status | Official Google page |
|---|---|---|
| Choose generative AI products, govern risk, and lead adoption | **Live:** [Generative AI Leader (`gai-l`)](tracks/gai-l.json) — 11 lessons, diagnostic, 50-question mock, and [Cloud Digital Leader bridge](CLOUD_DIGITAL_LEADER_BRIDGE.md) | [Generative AI Leader](https://cloud.google.com/learn/certification/generative-ai-leader) |
| Design and operate cloud solutions against business, security, and reliability requirements | **Live:** [Professional Cloud Architect (`pca`)](tracks/pca.json) — 7 lessons, diagnostic, 56-question standard-exam mock, [practice casebook](PCA_CASEBOOK.md), and architecture packet | [Professional Cloud Architect](https://cloud.google.com/learn/certification/cloud-architect) |
| Design, build, evaluate, and deploy agents on Google Cloud | **In development** (shared foundation lessons `00`–`05` are live) | [Professional Agentic Architect](https://cloud.google.com/learn/certification/agentic-architect) |

Use [the Google certification tutor](../../skills/google-certification/SKILL.md)
to choose a route and work through lessons interactively. In a compatible agent,
ask it to use `google-certification`; in Claude Code, run `/google-certification`.

Before running a lab or its tests, use a local checkout or download the lesson's
`code/` and `outputs/` directories into the same lesson directory. From that
directory, run `python3 code/main.py` and
`python3 -m unittest discover -s code/tests -v` for the PCA labs. If the files
are unavailable, continue with the reading and report the lab as not run.

See the [source verification ledger](research/source-verification-ledger.md)
for the guide links and Vertex AI -> Gemini Enterprise Agent Platform naming notes.

AEFS is not affiliated with Google. Check Google's official pages for current
exam details.
