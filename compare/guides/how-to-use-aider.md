---
slug: how-to-use-aider
type: guide
group: coding-agents
title: "How to Use Aider to Edit One File Without a Commit"
description: "Give Aider just the AEFS test file, discuss the change in Ask mode, then edit with automatic commits disabled."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/02-git-and-collaboration
sources:
  - https://aider.chat/docs/install.html
  - https://aider.chat/docs/usage/modes.html
  - https://aider.chat/docs/git.html
  - https://aider.chat/docs/llms.html
  - https://platform.claude.com/docs/en/about-claude/pricing
faq:
  - q: "Why turn off Aider auto-commits?"
    a: "This exercise uses an uncommitted diff for review. Automatic commits can be useful later when you want a Git checkpoint after each edit."
---

Use Aider if you want terminal pair programming and want to name the files it can edit. Skip it if you need a managed cloud agent to open a pull request for you.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Open one test file and choose when to commit

Follow the [Aider install guide](https://aider.chat/docs/install.html). Set up a [model provider](https://aider.chat/docs/llms.html) before opening the session. Keep credentials out of the lab and prompts.

```bash
aider --version
aider --no-auto-commits phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py
```

If you have not set a default model, use `--model` with the name from your provider setup. Use `/ask` to ask which batch case is missing. For the edit, send `/code` followed by this task in the same message:

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Decline requests to add other files to the chat. Exit without asking Aider to commit. With automatic commits off, review the working tree yourself.

## 3. Verify the test and review the diff

Run the test suite yourself. Check that the diff adds one test and leaves the implementation alone.

```bash
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
git status --short
git diff -- phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py
```

The test run should end in `OK` and include one more test than the baseline. The reference assertion is:

```python
self.assertEqual(list(batches(range(4), 2, drop_last=True)), [[0, 1], [2, 3]])
```

## Pricing and limits

The Aider installer does not include paid model usage. For example, [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) lists Sonnet 4.6 at $3 USD per million standard input tokens and $15 per million output tokens. Provider rate limits still apply.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install, chat modes and automatic commits | [Install](https://aider.chat/docs/install.html), [Chat modes](https://aider.chat/docs/usage/modes.html), [Git integration](https://aider.chat/docs/git.html) | Aider 0.86.2 | 2026-12-18 | Firsthand: version and help. Model calls and edits: documented only. |
| Provider setup and example API price | [Providers](https://aider.chat/docs/llms.html), [Claude API pricing](https://platform.claude.com/docs/en/about-claude/pricing) | Claude Sonnet 4.6 standard API | 2026-12-18 | Documented only. |

{{faq}}
