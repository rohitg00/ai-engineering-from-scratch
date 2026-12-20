---
slug: how-to-use-kiro-cli
type: guide
group: coding-agents
title: "How to Use Kiro CLI to Approve a Python Edit in the Terminal"
description: "Start a Kiro V3 chat in a local clone, review permission prompts, and verify one Python test change."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://kiro.dev/docs/cli/
  - https://kiro.dev/docs/cli/v3/permissions/
  - https://kiro.dev/pricing/
faq:
  - q: "Should I use the old Amazon Q command for this lab?"
    a: "No. Run kiro-cli chat and check that you have Kiro CLI 3 or later."
---

Use Kiro CLI if you want to work in a terminal with capability-based permissions. Skip this lab if you cannot install a release that uses the V3 harness.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Start a V3 chat and review the prompts

Install Kiro CLI from the [official guide](https://kiro.dev/docs/cli/). Use version 3 or later and start from the lab directory.

```bash
kiro-cli --version
kiro-cli chat
```

Sign in if prompted. Keep **Approve for me** off. With no custom permission rules, V3 asks before operations beyond workspace reads and common read-only commands. Review any configured rules first.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Approve only the requested file edit. Do not save a broad write or shell allowance. Run the tests yourself after leaving chat.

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

[Kiro Free](https://kiro.dev/pricing/) costs $0 and lists 50 credits. Available models and rate limits depend on your account. Check the subscription dashboard before running another task.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install and V3 harness | [CLI](https://kiro.dev/docs/cli/) | Kiro CLI 3.12.0 | 2026-12-18 | Firsthand: version and help. Sign-in and chat: documented only. |
| Default tool approvals | [V3 permissions](https://kiro.dev/docs/cli/v3/permissions/) | V3 harness | 2026-12-18 | Documented only. |
| Account allowance | [Pricing](https://kiro.dev/pricing/) | Kiro Free | 2026-12-18 | Documented only. |

{{faq}}
