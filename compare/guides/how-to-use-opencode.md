---
slug: how-to-use-opencode
type: guide
group: coding-agents
title: "How to Use OpenCode to Add and Review a Python Test"
description: "Connect a provider in OpenCode, attach a test file, and review a change made by the Build agent."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/10-terminal-and-shell
sources:
  - https://opencode.ai/docs/
  - https://opencode.ai/docs/cli/tui.md
  - https://opencode.ai/docs/agents/
  - https://opencode.ai/docs/go/
faq:
  - q: "Must I buy OpenCode Go to use the CLI?"
    a: "No. Connect a supported provider and select a model. Check that provider's cost and permissions first."
---

Use OpenCode if you want a terminal agent that lets you choose a model provider. Skip it if your team requires a provider or billing workflow that you cannot configure.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Choose a provider and attach one file

Install Node.js and npm for this installation method. Install the current CLI from the [OpenCode docs](https://opencode.ai/docs/), then launch it from the lab directory.

```bash
npm install -g @opencode/cli
opencode --version
opencode
```

Use `/connect` to connect a provider and `/models` to choose your model. Use `/agents` to confirm you selected **Build**. Type `@` and select the lesson test file.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Review the permissions and any requested commands. Do not attach unrelated files or include credentials in the chat.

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

[OpenCode Go](https://opencode.ai/docs/go/) costs $10 USD on the monthly plan. Its five-hour usage limit is 20% of the monthly allowance. Other providers have separate pricing and quotas.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install, provider connection, file context and agents | [Intro](https://opencode.ai/docs/), [Terminal UI](https://opencode.ai/docs/cli/tui.md), [Agents](https://opencode.ai/docs/agents/) | OpenCode 2.6.3 | 2026-12-18 | Firsthand: version and help. Provider connection and edits: documented only. |
| Monthly price and usage window | [Go](https://opencode.ai/docs/go/) | OpenCode Go | 2026-12-18 | Documented only. |

{{faq}}
