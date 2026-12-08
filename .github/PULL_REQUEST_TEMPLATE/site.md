## What this changes

<!-- The pages and the issue: Closes #123. Add before and after screenshots for visible changes. -->

## Checks I ran

- [ ] `node site/build.js && node --test site/test_*.js`
- [ ] The test for the page I changed, as `.github/workflows/curriculum.yml` runs it
- [ ] I opened the changed pages locally at desktop and phone width

## Checklist

- [ ] When I changed a generator of a tracked page, such as `site/build-skills.js` or `scripts/*-machine/build.mjs`, I reran it and committed its output
- [ ] Other build-rewritten files are restored: `git checkout -- site/data.js` and any tracked file I did not mean to change
- [ ] A new static page has an entry in `PAGES` in `lib/og-cards.js`
- [ ] No comments in code files
- [ ] Commit subject like `fix(site): <what>`, 72 characters or fewer
