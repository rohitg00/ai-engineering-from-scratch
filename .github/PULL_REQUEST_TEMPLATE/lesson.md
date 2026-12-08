## Lesson

<!-- phases/NN-phase/MM-slug, and the issue: Closes #123 -->

## What changed and why

## Checks I ran

- [ ] `python3 scripts/audit_lessons.py`
- [ ] The code runs as `docs/en.md` shows, and `python3 -m unittest discover -s code/tests` passes from the lesson folder (or the language's own runner)
- [ ] `python3 scripts/run_lesson_tests.py --phase NN-phase-name`
- [ ] `quiz.json` changed: `python3 scripts/check_quiz_bias.py --check` and `python3 scripts/debias_quizzes.py --check`
- [ ] `node site/build-cheatsheets.js --check` and `node site/build-cheatsheets.js --check-quality` (a new lesson needs a topic in `cheatsheets/topics.yaml`)

## Checklist

- [ ] Built from raw math or plain code first, then run through the production library
- [ ] Only the dependencies that `AGENTS.md` allows; original code that cites papers and specifications, never another course
- [ ] New lesson: a `[Title](phases/NN-phase/MM-slug/)` row in `README.md` and a status row in `ROADMAP.md`
- [ ] Every fenced code block has a language tag; diagrams are Mermaid or SVG
- [ ] No comments in code beyond the lesson header
- [ ] Commit subject like `feat(phase-NN/MM): <slug>`, 72 characters or fewer
- [ ] `site/data.js` is not in the diff
