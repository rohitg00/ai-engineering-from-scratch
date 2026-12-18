---
slug: how-to-use-warp
type: guide
group: coding-agents
title: "How to Use Warp to Approve a Python Diff in the Terminal App"
description: "Set a Warp Agent Profile to ask before running commands or applying a Python test diff."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://docs.warp.dev/agents/capabilities/agent-profiles-permissions/
  - https://docs.warp.dev/agents/capabilities/planning/
  - https://docs.warp.dev/agents/local-agents/code-diffs/
  - https://www.warp.dev/pricing
  - https://docs.warp.dev/support-and-community/plans-and-billing/plans-pricing-refunds/
faq:
  - q: "Can I choose which file changes Warp applies?"
    a: "Use Code Review to inspect the diff. Keep Apply code diffs set to Always ask."
---

Use the Warp app if you want a terminal and a panel for reviewing proposed diffs. Skip this workflow if you need a guide for a standalone headless run.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Set approvals and review a plan

Open the lab directory in the Warp app. Sign in with an account approved for this work.

Open **Settings > Agents > Profiles**. Set **Apply code diffs** and **Execute commands** to **Always ask**. Check the command allowlist for entries that run without approval.

Start a local agent conversation. Use `/plan` to ask which test file should change. Review that plan before sending the edit request.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Open the [Code Review panel](https://docs.warp.dev/agents/local-agents/code-diffs/). Apply only the requested test diff. Run the verification commands yourself.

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

[Warp Free](https://www.warp.dev/pricing) costs $0 per month. Warp-provided inference on Free uses pay-as-you-go funds or a usable allowance. [Build](https://www.warp.dev/pricing) costs $20 monthly and includes $20 of agent usage.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Profile approvals | [Profiles](https://docs.warp.dev/agents/capabilities/agent-profiles-permissions/) | Warp app | 2026-12-18 | Documented only. |
| Plan creation | [Planning](https://docs.warp.dev/agents/capabilities/planning/) | Warp app | 2026-12-18 | Documented only. |
| Diff review | [Code Review](https://docs.warp.dev/agents/local-agents/code-diffs/) | Warp app | 2026-12-18 | Documented only. |
| Pricing and Free funding | [Pricing](https://www.warp.dev/pricing) | Free and Build | 2026-12-18 | Documented only. |
| Usage rules | [Billing](https://docs.warp.dev/support-and-community/plans-and-billing/plans-pricing-refunds/) | Warp Agent | 2026-12-18 | Documented only. |

{{faq}}
