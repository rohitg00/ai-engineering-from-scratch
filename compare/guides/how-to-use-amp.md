---
slug: how-to-use-amp
type: guide
group: coding-agents
title: "How to Use Amp to Review a Python Test in a Local Thread"
description: "Start an Amp thread on your machine and use permission rules to review one Python test edit."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://ampcode.com/docs/cli
  - https://ampcode.com/notes/permissions
  - https://ampcode.com/docs/pricing
faq:
  - q: "Does a local thread run the model on my machine?"
    a: "No. The executor controls where tools run. Check how your selected inference option handles prompts and code."
---

Use Amp if you want a terminal agent that can work in a local thread and apply tool rules. Skip this workflow if your team requires remote execution. A local thread does not mean model requests stay on your machine.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Start a local thread with review rules

Install Amp from the [CLI docs](https://ampcode.com/docs/cli). Run these commands in the lab directory.

```bash
amp --version
amp login
amp permissions list
```

Use `amp permissions edit` to review the active rules before starting. Set **ask** for file edits and shell commands in the rule editor. Check rule order. Amp uses the first matching rule, so place review rules before broader allow rules.

Run `amp` without an executor flag to start a local thread.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Approve only actions needed to read or edit the requested file. Exit the thread before you run the checks yourself.

## 3. Check the result yourself

Run the test suite. Check that only the named file changed and that the suite reports one more test than the baseline.

```bash
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
git status --short
git diff -- phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py
```

Expect `OK` and this assertion in the new test:

```python
self.assertEqual(list(batches(range(4), 2, drop_last=True)), [[0, 1], [2, 3]])
```

## Pricing and limits

Amp [Hobby](https://ampcode.com/docs/pricing) has no subscription fee. Amp credits on Hobby charge list price for inference. Individual costs $20 per month and includes $20 of agent usage that does not roll over.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| CLI install, sign-in and local threads | [CLI](https://ampcode.com/docs/cli) | Amp 0.0.1797552066-gd75723 | 2026-12-18 | Firsthand: version and help. Sign-in and threads: documented only. |
| Rule order and approval | [Permissions](https://ampcode.com/notes/permissions) | Amp CLI | 2026-12-18 | Documented only. |
| Subscription and usage | [Pricing](https://ampcode.com/docs/pricing) | Hobby and Individual | 2026-12-18 | Documented only. |

{{faq}}
