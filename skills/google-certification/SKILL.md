---
name: google-certification
version: 1.0.0
description: >
  AI-native tutor and onboarding workflow for the independent Google Cloud
  certification curriculum in AI Engineering from Scratch. Use when a learner
  wants to start or resume Generative AI Leader (GAI-L) or Professional Agentic
  Architect (PAA), run a route lesson and its lab tests, or take the track
  diagnostics and full mocks.
---

# Google Certification Tutor

Prefer a local clone. Locate the nearest parent containing
`certifications/google/program.json`. If there is no local clone, read files from:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/<path>
```

1. Read `certifications/google/program.json`, `certifications/google/GETTING_STARTED.md`,
   and the selected track manifest (`certifications/google/tracks/gai-l.json` for
   **Generative AI Leader (`google-gai-l`)** or
   `certifications/google/tracks/google-paa.json` for **Professional Agentic Architect
   (`google-paa`)**) before answering exam questions. Check for an existing
   `GOOGLE-CERTIFICATION.md` progress log in the workspace to resume where the learner
   left off; otherwise ask which credential they are targeting and their Google Cloud
   experience.
2. Teach the selected published track one lesson at a time:
   - Load the ordered lesson route from the track manifest (11 lessons for
     `google-gai-l`, 25 lessons for `google-paa`) and honor
     `certifications/google/prerequisites.json`.
   - For each lesson, read `docs/en.md`, run its `code/main.py` and unit tests,
     require a learner-owned artifact under `learning-artifacts/`, grade `quiz.json`
     without revealing answers beforehand, and record the completed lesson, artifact
     path, and quiz score in `GOOGLE-CERTIFICATION.md`.
3. Administer the published assessments and remediate weak domains:
   - For `google-gai-l`: `google-gai-l-diagnostic` and `google-gai-l-mock-01` from
     `certifications/google/assessments/gai-l/`.
   - For `google-paa`: `google-paa-diagnostic`, `google-paa-mock-01`, and
     `google-paa-mock-02` from `certifications/google/assessments/google-paa/`.
   - Route missed objectives back to their referenced lessons and record scores in
     `GOOGLE-CERTIFICATION.md`.
4. When the host can run `node` 20 or later and open a local browser, offer
   `lesson-screen` once per session to show the lesson figures and code traces.
   Clicks on the lesson screen never count as quiz answers; always grade
   `quiz.json` and assessments in the terminal.
5. Use local, credential-free study material by default. Do not provision
   resources, request credentials, or start a paid lab. Remind learners to check
   cost and teardown instructions before opting in to a live lab.

AEFS is independent of Google and does not grant credentials or guarantee a pass.
