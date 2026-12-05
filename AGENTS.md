# AGENTS.md

AI Engineering from Scratch: a curriculum. Lessons live in `phases/NN-phase/MM-lesson/`.
The checks below are the contract. Run the ones for what you changed and make them pass.

```bash
python3 scripts/audit_lessons.py                     # lesson layout, frontmatter, quiz, code, links
python3 scripts/run_lesson_tests.py --phase NN-phase # each lesson's own tests
python3 scripts/check_quiz_bias.py --check
python3 scripts/debias_quizzes.py --check
python3 scripts/test_repo_rules.py
python3 scripts/check_pr_hygiene.py --base origin/main  # commits, build output, new code comments
python3 scripts/audit_certifications.py              # certifications/
node scripts/audit_manuals.js                        # manuals/, must print TOTAL 0
node site/build-cheatsheets.js --check               # every lesson needs a cheat sheet topic
python3 scripts/build_readme_i18n.py --check         # README.md changes need every i18n/*/README.md
```

For one lesson, also run its code: `cd phases/NN-phase/MM-lesson/code && python3 main.py && python3 -m unittest discover tests`.

Only when you changed `site/`: `node site/build.js && node --test site/test_*.js`.
The site builders rewrite tracked files (`site/data.js`, `site/*.html`, `README.md`, `SPONSORS.md`).
Before you finish, run `git status` and `git checkout --` every file you did not edit by hand.

Judgment the checks cannot make:

- Build each algorithm from raw math first, then run it through the production library.
- Write original implementations. Cite RFCs, official specs and papers, never other curriculum repos.
- Add a term to `glossary/terms.md` when more than one lesson uses it.
- Certification content: exam facts from the official guide, original questions, no confidential exam content, no pass guarantees.
- Write direct prose with no marketing tone. A commit body says why, not what.
