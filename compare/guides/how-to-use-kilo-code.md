---
slug: how-to-use-kilo-code
type: guide
group: coding-agents
title: "How to Use Kilo Code to Move from Ask to a Python Edit"
description: "Set up Kilo Code CLI and switch from the Ask agent to Code for a scoped Python test edit."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://kilo.ai/docs/code-with-ai/platforms/cli
  - https://kilo.ai/docs/code-with-ai/agents/using-agents
  - https://kilo.ai/docs/customize/agent-permissions
  - https://kilo.ai/pricing
faq:
  - q: "Why did Kilo explain the test without editing it?"
    a: "Ask is read-only. Select Code and send the edit request again."
---

Use Kilo Code if you want to ask about a repository before you give an agent permission to edit. Skip it if you cannot use an approved model or provider.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Connect a model and switch agents

Install Node.js with npm. Install the [Kilo CLI](https://kilo.ai/docs/code-with-ai/platforms/cli) and launch it from the lab directory.

```bash
npm install -g @kilocode/cli
kilo --version
kilo
```

Use `/connect` to sign in or configure a provider. Choose a model with `/models`. Check that auto-approval is off and inspect your [permission rules](https://kilo.ai/docs/customize/agent-permissions).

Use `/agents` to select **Ask**. Ask where the lesson tests `drop_last`. Switch to **Code** with `/agents` before sending the edit request.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Review each edit or command request. Do not enable auto-approval just to finish the task.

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

The [Kilo Free plan](https://kilo.ai/pricing) lets individuals connect their own keys or use local models. Your provider can bill requests made with its key. Kilo Gateway lists inference at provider rates without markup.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install and slash commands | [CLI](https://kilo.ai/docs/code-with-ai/platforms/cli) | Kilo 7.9.0 | 2026-12-18 | Firsthand: version and help. Provider setup: documented only. |
| Ask and Code capabilities | [Agents](https://kilo.ai/docs/code-with-ai/agents/using-agents) | Kilo CLI | 2026-12-18 | Documented only. |
| Edit and command permissions | [Permissions](https://kilo.ai/docs/customize/agent-permissions) | Kilo CLI | 2026-12-18 | Documented only. |
| Platform plan and inference | [Pricing](https://kilo.ai/pricing) | Free and Kilo Gateway | 2026-12-18 | Documented only. |

{{faq}}
