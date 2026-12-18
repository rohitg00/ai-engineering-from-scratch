---
slug: how-to-use-factory-droid
type: guide
group: coding-agents
title: "How to Use Factory Droid to Review a Python Test Edit"
description: "Use Droid CLI Spec Mode to review a one-file Python change before letting the agent implement it."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://docs.factory.com/droid-cli/cli-reference.md
  - https://docs.factory.com/droid-cli/quickstart
  - https://www.factory.ai/pricing
faq:
  - q: "Can I inspect the plan without sending another edit request?"
    a: "Yes. Use Spec Mode and stop after reviewing the proposal."
---

Use Droid if you want to plan a local edit and review its diff in a terminal. Skip it if your team cannot connect an approved Factory account and inference option.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Plan the edit in Spec Mode

Install Node.js with npm for this installation method. Install the Droid CLI and launch it from the lab directory.

```bash
npm install -g droid
droid --version
droid
```

Sign in through your browser if Droid asks. Switch to **Spec Mode** with Shift+Tab. Ask Droid to identify the test class and propose one change.

Read the proposal. Do not approve a dependency, commit, or change outside the named file. Approve the plan before proceeding with the edit request.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Inspect the exact diff. Do not raise the autonomy level for this lab. Accept only the proposed test and run your own checks.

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

[Factory Free](https://www.factory.ai/pricing) costs $0 per month and requires your own inference. Your provider can charge separately. Factory Pro lists $20 per month per individual and includes access to Factory models.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| npm install and CLI | [CLI reference](https://docs.factory.com/droid-cli/cli-reference.md) | Droid 1.36.1 | 2026-12-18 | Firsthand: version and help. Sign-in: documented only. |
| Spec Mode and review | [Quickstart](https://docs.factory.com/droid-cli/quickstart) | Droid CLI | 2026-12-18 | Documented only. |
| Inference and subscription | [Pricing](https://www.factory.ai/pricing) | Free and Pro | 2026-12-18 | Documented only. |

{{faq}}
