# AGENTS.md

AI Engineering from Scratch: a curriculum. Lessons live in `phases/NN-phase/MM-lesson/`.
The checks below are the contract. Run the ones for what you changed and make them pass.

```bash
python3 scripts/audit_lessons.py                     # lesson layout, frontmatter, quiz, code, links
python3 scripts/run_lesson_tests.py --phase NN-phase # each lesson's own tests
python3 scripts/check_quiz_bias.py --check
python3 scripts/debias_quizzes.py --check
python3 scripts/test_repo_rules.py
python3 scripts/check_pr_hygiene.py --base origin/<base-branch>  # fetch the base first; commits, build output, new code comments
python3 scripts/audit_certifications.py              # certifications/
node scripts/audit_manuals.js && node --test site/test_manuals.js  # manuals/, audit must print TOTAL 0
node site/build-cheatsheets.js --check && node site/build-cheatsheets.js --check-quality  # cheat sheet topics and rubric
python3 scripts/build_readme_i18n.py --check         # README.md changes need every i18n/*/README.md
node scripts/audit_lesson_figures.js                 # figures in docs/en.md; needs Chrome and puppeteer-core, see its usage line
```

New lesson: `scripts/scaffold-lesson.sh <NN-phase> <MM-slug> "Title"`, then add a `[Title](phases/NN-phase/MM-slug/)` row to the phase table in `README.md` (the audit checks it) and commit as `feat(phase-NN/MM): <slug>`. Open the pull request against `main`.

For one lesson, run its code the way its `docs/en.md` shows (some need arguments such as `--demo`) and, if it has `code/tests/`, `python3 -m unittest discover -s code/tests` from the lesson directory.

Only when you changed `site/`: `node site/build.js && node --test site/test_*.js site/test_playground_ui.mjs`. Playground changes also need the steps in `.github/workflows/playground.yml`.
The site builders rewrite tracked build output. Before you finish, undo only what `check_pr_hygiene.py` names, restoring from the commit it compares against (`base=$(git merge-base HEAD origin/<base-branch>)`): `git restore --source=$base --staged --worktree -- site/data.js`, `git restore -p --source=$base --staged --worktree <file>` for a generated block in a file you also edited, and delete any `catalog.json` or `package-lock.json`.

Judgment the checks cannot make:

- Build each algorithm from raw math first, then run it through the production library.
- Write original implementations. Cite RFCs, official specs and papers, never other curriculum repos.
- Add a term to `glossary/terms.md` when more than one lesson uses it.
- Quiz options: when `check_quiz_bias.py` flags a question, shorten the correct option and give the distractors specific, wrong content of similar length before running `debias_quizzes.py`. After fixing a baselined question, run `python3 scripts/check_quiz_bias.py --update-baseline`.
- Certification content: exam facts from the official guide, original questions, no confidential exam content, no pass guarantees.
- Write direct prose with no marketing tone. A commit body says why, not what.
