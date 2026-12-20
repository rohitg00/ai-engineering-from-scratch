## What this adds or changes

<!-- One entry per pull request: a landscape tool, glossary term, interview item, practice problem, comparison page or cheat sheet. Closes #123 -->

## Evidence

- Official source:
- Date checked (YYYY-MM-DD):
- Landscape only: star count or public docs URL, and the latest release date:

## Checks I ran

- [ ] Landscape: `node site/build-landscape.js --check` and `node --test site/test_landscape.js`
- [ ] Glossary: `node site/build.js` parses `glossary/terms.md` without errors, then `git checkout -- site/data.js`
- [ ] Interviews: `node scripts/interviews/validate.js` and `node site/build-interviews.js --check`
- [ ] Practice: `python3 scripts/practice/validate.py <id> --write`, then `python3 scripts/practice/validate.py`
- [ ] Compare: `node --test site/test_compare.js` and `node site/build-compare.js --check`
- [ ] Cheat sheets: `node site/build-cheatsheets.js --check` and `node site/build-cheatsheets.js --check-quality`

## Checklist

- [ ] I read the rules for this hub: `landscape/README.md`, `interviews/AUTHORING.md`, `practice/AUTHORING.md`, `cheatsheets/AUTHORING.md`, or the entry format in `glossary/terms.md`
- [ ] Links carry no affiliate, referral or tracking parameters
- [ ] No generated files in the diff: `site/data.js`, `site/landscape-data.js`, generated interview READMEs
- [ ] Commit subject like `feat(landscape): add <tool>`, 72 characters or fewer
