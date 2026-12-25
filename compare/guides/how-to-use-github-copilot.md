---
slug: how-to-use-github-copilot
type: guide
group: coding-agents
title: "How to Use GitHub Copilot Agent Mode in VS Code"
description: "Start a Copilot agent session in VS Code, review one local test edit, and know when to use Copilot in the cloud."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/08-editor-setup
sources:
  - https://code.visualstudio.com/docs/agents/run/move-to-copilot
  - https://code.visualstudio.com/docs/agents/run/agent-harnesses
  - https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent
  - https://github.com/features/copilot/plans
faq:
  - q: "Is VS Code agent mode the same as Copilot in the cloud?"
    a: "No. This VS Code session works against your local clone. The cloud workflow runs remotely and can deliver changes as a pull request."
---

Use GitHub Copilot if you want a local VS Code agent now and the option to delegate GitHub work later. Skip the cloud agent for this exercise if you only need a local diff.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or newer. Clone a disposable copy of AEFS and run the Python lesson tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) uses `batches` to group data. It tests dropping a short last batch. Here you will test that a full last batch stays.

## 2. Choose a Copilot session in VS Code

Open the lab folder in VS Code. Sign in to GitHub and open Chat. Select **New Chat**, open **Session Target**, and choose **Copilot**.

Select an available model. Choose **Agent** in the agent picker. **Ask** cannot edit files.

Send the task. Review individual permission requests. Reject commands or changes that go beyond the stated test.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Review the file diff in VS Code. The [Copilot in the cloud workflow](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent) is separate. It can work on a GitHub repository and create a pull request. This exercise does not need either step.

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

[GitHub pricing](https://github.com/features/copilot/plans) lists Copilot Pro at $10 USD per month. Agent usage consumes GitHub AI Credits. Cloud compute draws from a separate GitHub account allowance, so do not budget from AI credits alone.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| VS Code session target | [Copilot harness](https://code.visualstudio.com/docs/agents/run/move-to-copilot) | Copilot harness | 2026-12-18 | Documented only. |
| Built-in agents and edit access | [Agent picker](https://code.visualstudio.com/docs/agents/run/agent-harnesses) | Copilot harness | 2026-12-18 | Documented only. |
| Cloud workflow | [GitHub Docs](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent) | Copilot in the cloud | 2026-12-18 | Documented only. |
| Monthly price and AI credits | [Pricing](https://github.com/features/copilot/plans) | Copilot Pro | 2026-12-18 | Documented only. |

{{faq}}
