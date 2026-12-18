---
slug: how-to-use-jetbrains-junie
type: guide
group: coding-agents
title: "How to Use JetBrains Junie to Plan a Python Test Edit"
description: "Use Junie CLI Plan mode to check the intended change before adding one Python test."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://junie.jetbrains.com/docs/junie-cli.html
  - https://junie.jetbrains.com/docs/slash-commands.html
  - https://junie.jetbrains.com/docs/action-allowlist-junie-cli.html
  - https://junie.jetbrains.com/docs/junie-lite.html
faq:
  - q: "Do I need a JetBrains IDE for this lab?"
    a: "No. Junie CLI runs in a terminal on a supported operating system."
---

Use Junie CLI if you want to review a plan before asking a JetBrains agent to edit local code. Skip it if you cannot use an approved account or model provider.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Review a plan before changing the test

Install Junie from the [CLI quickstart](https://junie.jetbrains.com/docs/junie-cli.html). Start it from the lab directory.

```bash
junie --version
junie
```

Choose JetBrains Account on the welcome screen and sign in. Select Junie Lite if it is available. Keep Brave mode **Off**.

Enter `/plan` and ask where to add a test for an exact final batch. Review the plan. Exit Plan mode before sending the edit request.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Keep command approvals enabled. Check the file diff even if Junie did not ask before editing inside the workspace.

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

[Junie Lite](https://junie.jetbrains.com/docs/junie-lite.html) is free when you sign in with a JetBrains account. JetBrains does not publish a numeric quota. Junie API key sign-in does not include Lite.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Install and sign-in | [CLI](https://junie.jetbrains.com/docs/junie-cli.html) | Junie 26.12.2 | 2026-12-18 | Firsthand: version and help. Sign-in: documented only. |
| Plan and Brave modes | [Slash commands](https://junie.jetbrains.com/docs/slash-commands.html) | Junie CLI | 2026-12-18 | Documented only. |
| Approval scope | [Allowlist](https://junie.jetbrains.com/docs/action-allowlist-junie-cli.html) | Junie CLI | 2026-12-18 | Documented only. |
| Free access and quota | [Junie Lite](https://junie.jetbrains.com/docs/junie-lite.html) | JetBrains Account | 2026-12-18 | Documented only. |

{{faq}}
