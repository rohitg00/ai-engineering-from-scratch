---
slug: how-to-use-goose
type: guide
group: coding-agents
title: "How to Use goose to Run a Python Test Lab in Approval Mode"
description: "Configure a goose model provider, select Manual Approval, and verify a single edit from the CLI."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://goose-docs.ai/docs/quickstart/
  - https://goose-docs.ai/docs/guides/goose-permissions/
  - https://github.com/aaif-goose/goose
faq:
  - q: "Does approval mode prompt for every read?"
    a: "Do not rely on that. The documentation describes best-effort tool classification and prompts for writes."
---

Use goose if you want to choose your model provider and review tool actions in a terminal. Skip it if you cannot configure a tool-capable model.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Configure a provider and change the approval mode

Install the CLI from the [goose quickstart](https://goose-docs.ai/docs/quickstart/). Run these commands from the lab directory.

```bash
goose --version
goose configure
goose session
```

In `goose configure`, select **Configure Providers** and pick an approved provider and model. If setup already ran during installation, reuse that configuration.

In the session, enter `/mode approve` before sending the task. Autonomous mode is the default for new installations.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Check each write request. Approval mode can allow actions classified as reads. Use the disposable clone and leave unrelated extensions disabled.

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

The [goose CLI](https://github.com/aaif-goose/goose) uses the Apache 2.0 license and has no required subscription. A hosted model provider can charge for usage. A local model uses your hardware instead.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| CLI setup and provider selection | [Quickstart](https://goose-docs.ai/docs/quickstart/) | goose 1.64.0 | 2026-12-18 | Firsthand: version and help. Provider setup: documented only. |
| Approval mode and read/write classification | [Permissions](https://goose-docs.ai/docs/guides/goose-permissions/) | goose CLI | 2026-12-18 | Documented only. |
| License | [goose repository](https://github.com/aaif-goose/goose) | Apache 2.0 | 2026-12-18 | Documented only. |

{{faq}}
