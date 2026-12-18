---
slug: how-to-use-gemini-cli
type: guide
group: coding-agents
title: "How to Use Gemini CLI to Plan and Test a Change"
description: "Use Gemini CLI Plan Mode to inspect an AEFS lesson, approve one test edit, and verify the result."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/10-terminal-and-shell
sources:
  - https://geminicli.com/docs/get-started/installation/
  - https://geminicli.com/docs/cli/plan-mode/
  - https://geminicli.com/docs/resources/quota-and-pricing/
faq:
  - q: "Does approving a Gemini plan only save the plan?"
    a: "No. Approving a finalized plan exits Plan Mode and starts implementation. Read it before approving."
---

Use Gemini CLI if you want a Google sign-in option and a read-only planning phase in your terminal. Skip it if your workspace cannot use the selected Google service.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Approve a plan for one test

Install Node.js 20 or later with npm. Install Gemini CLI, then open it in Plan Mode from the lab directory. Sign in with Google to use an eligible personal account.

```bash
npm install -g @google/gemini-cli
gemini --version
gemini --approval-mode=plan
```

Send this task in Plan Mode. Ask Gemini to name the exact test file and expected list before proposing edits.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Read the final plan before approving it. Approval exits Plan Mode and starts implementation. Decline the plan if it changes the implementation or proposes an install.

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

The [quota table](https://geminicli.com/docs/resources/quota-and-pricing/) lists up to 1,000 requests per user per day for Gemini Code Assist Individual with Google sign-in. That option has a free tier. API key and Vertex AI access have separate quotas and billing.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Installation and Plan Mode | [Installation](https://geminicli.com/docs/get-started/installation/), [Plan Mode](https://geminicli.com/docs/cli/plan-mode/) | Gemini CLI 0.74.1 | 2026-12-18 | Firsthand: version and help. Sign-in and plan approval: documented only. |
| Google sign-in quota | [Quotas and pricing](https://geminicli.com/docs/resources/quota-and-pricing/) | Gemini Code Assist Individual | 2026-12-18 | Documented only. |

{{faq}}
