---
name: google-certification
version: 0.2.0
description: >
  Teach independent Google Cloud study routes for Generative AI Leader, Associate
  Cloud Engineer, Professional Cloud Architect, Professional Machine Learning
  Engineer, and Professional Cloud DevOps Engineer, or point learners to official
  Professional Agentic Architect sources while it is in development.
---

# Google Certification Tutor

Prefer a local clone. Locate the nearest parent containing
`certifications/google/program.json`. If there is no local clone, read files from:

```text
https://raw.githubusercontent.com/rohitg00/ai-engineering-from-scratch/main/<path>
```

1. Read `certifications/google/program.json` and
   `certifications/google/research/source-verification-ledger.md`
   before answering exam questions. Ask the learner which role they are aiming for
   and what hands-on experience they have with Google Cloud.
2. Use `certifications/google/GETTING_STARTED.md` to
   recommend a route and point to the official exam guide. Tell the learner which
   AEFS material is planned, not published. Do not invent Google lessons,
   labs, prompts from the official exam, assessment scores, or progress.
3. For a published track, read its manifest under `certifications/google/tracks/`.
   If starting, offer the diagnostic or one of the track's study plans. If
   resuming, read `GOOGLE-CERTIFICATION.md` if it exists and use the next required
   lesson in route order. Keep optional deep dives optional.
4. Teach one decision at a time. Show a lesson's scenario, run
   `python3 <lesson-path>/code/main.py` and
   `python3 -m unittest discover -s <lesson-path>/code/tests -v`, then ask the
   learner to create their own artifact under `learning-artifacts/google/`.
   Do not edit the checked-in reference artifact. Use the `lesson-screen` skill
   only for a lesson that supports it. Screen interactions never count as quiz
   answers.
5. Present stored questions without answers until the learner responds. Score
   multi-select questions by exact set, report raw practice percentages only,
   and use the question's references to suggest review. Save the track ID,
   completed lesson, artifact path, and next action in `GOOGLE-CERTIFICATION.md`
   when the learner asks to save progress.
6. Use local, credential-free study material by default. Do not provision
   resources, request credentials, or start a paid lab. Remind learners to check
   cost and teardown instructions before opting in to a live lab.

AEFS is independent of Google and does not grant credentials or guarantee a pass.
