---
slug: how-to-use-crush
type: guide
group: coding-agents
title: "How to Use Crush to Approve a Python Test Edit"
description: "Select a model in Crush and approve one Python test edit through its tool prompt."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://crush.charm.land/installation
  - https://crush.charm.land/getting-started
  - https://github.com/charmbracelet/crush/
faq:
  - q: "Do I have to use Hyper?"
    a: "No. Choose another supported provider in the model picker and check its billing terms."
---

Use Crush if you want a terminal agent that prompts before running tools by default. Skip it if your team cannot approve any of the supported providers.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Pick a model and keep per-call approvals

Install Node.js with npm for this installation method. Install Crush and start it from the lab directory.

```bash
npm install -g @charmland/crush
crush --version
crush
```

Choose a model in the first-run picker and authenticate with the provider. Use Ctrl+L to reopen the picker if you need to change models. Keep the default permission prompts enabled.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Review each request in the permission popup. Approve it once only if it is needed for the requested test. Do not approve a request for the whole session.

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

[Crush](https://github.com/charmbracelet/crush/) is available under FSL-1.1-MIT. The CLI does not require a Crush subscription. [Hyper](https://crush.charm.land/getting-started) has subscription and prepaid options. If you bring another provider, check its prices and limits.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| npm install | [Installation](https://crush.charm.land/installation) | Crush 1.1.0 | 2026-12-18 | Firsthand: version and help. Interactive setup: documented only. |
| Provider picker and approvals | [Getting started](https://crush.charm.land/getting-started) | Crush and Hyper | 2026-12-18 | Documented only. |
| License | [Project repository](https://github.com/charmbracelet/crush/) | FSL-1.1-MIT | 2026-12-18 | Documented only. |

{{faq}}
