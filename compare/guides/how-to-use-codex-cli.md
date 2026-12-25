---
slug: how-to-use-codex-cli
type: guide
group: coding-agents
title: "How to Use OpenAI Codex CLI for a Small Python Change"
description: "Start Codex CLI in a read-only sandbox, allow workspace writes for one test, and check the resulting diff."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/02-git-and-collaboration
sources:
  - https://developers.openai.com/codex/cli
  - https://developers.openai.com/codex/agent-approvals-security
  - https://developers.openai.com/codex/pricing
faq:
  - q: "Does read-only sandbox mode mean the model cannot read my files?"
    a: "No. The mode limits writes by sandboxed commands. Codex can still read repository context and send it to the model."
---

Use Codex CLI if you want to keep review and command approval in your terminal. Skip it if your project cannot use a remote model.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Inspect the tests in a read-only sandbox

Install Codex CLI using the [official setup guide](https://developers.openai.com/codex/cli). From the lab directory, start Codex and follow the sign-in prompt.

```bash
codex --version
codex --sandbox read-only
```

Ask Codex to identify the right test class and explain what the expected result proves. Do not approve requests to run outside the sandbox. Exit that session after reviewing the answer. Start a new session with workspace writes and retain on-request approval:

```bash
codex --sandbox workspace-write --ask-for-approval on-request
```

Send this task. Do not approve requests outside the lab for this change.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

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

[OpenAI pricing](https://developers.openai.com/codex/pricing) lists ChatGPT Plus at $20 USD per month. Included Codex usage depends on the model and task. Eligible accounts can buy credits after reaching included limits.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install, sandbox and approval options | [CLI](https://developers.openai.com/codex/cli), [Approvals](https://developers.openai.com/codex/agent-approvals-security) | Codex CLI 0.179.0 | 2026-12-18 | Firsthand: version and help. Sign-in and model workflow: documented only. |
| Monthly price and credit use | [Pricing](https://developers.openai.com/codex/pricing) | ChatGPT Plus | 2026-12-18 | Documented only. |

{{faq}}
