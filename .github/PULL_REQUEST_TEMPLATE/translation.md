## Language and files

<!-- The code from languages.json and the files changed. Closes #123 -->

## Base branch

- [ ] Lesson translations: the base branch is `translations`, and files sit at `i18n/<lang>/phases/<phase>/<lesson>/docs/<lang>.md`
- [ ] README translation, interface strings or `languages.json`: the base branch is `main`

## Checks I ran

- [ ] README: `python3 scripts/build_readme_i18n.py --check` and `python3 scripts/test_audit_readme_locales.py`
- [ ] Interface strings: `python3 scripts/test_translate_ui_strings.py`
- [ ] `languages.json`: `python3 scripts/test_translate_workflow.py`

## Checklist

- [ ] I read `docs/i18n.md`
- [ ] I am fluent in this language, or a fluent speaker reviewed the text
- [ ] Code blocks, commands, links and numbers match the English
- [ ] No lesson translation files on `main`
- [ ] Commit subject like `docs(i18n): <what>`, 72 characters or fewer
