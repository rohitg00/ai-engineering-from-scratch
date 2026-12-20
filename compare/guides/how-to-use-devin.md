---
slug: how-to-use-devin
type: guide
group: coding-agents
title: "How to Use Devin Cloud for a Small GitHub Pull Request"
description: "Connect a disposable AEFS fork, give Devin Cloud a one-test task, and verify the draft pull request locally."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
  - phases/00-setup-and-tooling/02-git-and-collaboration
sources:
  - https://docs.devin.ai/get-started/devin-intro
  - https://docs.devin.ai/integrations/gh
  - https://devin.ai/pricing
faq:
  - q: "Should I give Devin access to every repository?"
    a: "No. Select only the disposable fork for this exercise. Keep repository permissions as narrow as the task allows."
---

Use Devin Cloud if you want an agent to work in a remote VM and return a pull request. Skip it if you cannot grant repository access or only need a local edit.

## 1. Prepare a fork you can review

Fork AEFS into a GitHub organization you control. Clone that fork and run the lesson tests. Replace `YOUR_ORG` with the organization name.

```bash
git clone https://github.com/YOUR_ORG/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) tests dropping a short last batch. This task checks that dropping a short batch does not remove a full one.

## 2. Delegate one test in Devin Cloud

Connect the fork in [Devin's GitHub settings](https://docs.devin.ai/integrations/gh). Grant access only to the practice repository. Open the Devin web app and start a Cloud session. Mention the fork in the prompt.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
Run the test suite and report the command and result.
Open a draft pull request against my fork only. Do not open a request upstream or merge.
```

Ask Devin for the draft link and test output. Confirm the base repository is your fork before using GitHub's checkout instructions.

## 3. Verify the proposed pull request locally

Check out the draft branch in your fork clone. Run the same Python suite and compare the branch with the default branch.

```bash
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
git diff origin/main...HEAD --stat
git diff origin/main...HEAD -- phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py
```

Expect one additional test and an `OK` result. Check that the test asserts both batches.

```python
self.assertEqual(list(batches(range(4), 2, drop_last=True)), [[0, 1], [2, 3]])
```

Close the draft when you finish. Do not merge the practice change into the curriculum.

## Pricing and limits

[Devin pricing](https://devin.ai/pricing) lists Pro at $20 USD per month with daily and weekly allowances. Once those run out, extra use draws from purchased credits. A draft pull request does not have a fixed per-task price.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The local suite passed 32 tests with the reference assertion, up from 31. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Cloud sessions, scoped GitHub access and pull requests | [Cloud overview](https://docs.devin.ai/get-started/devin-intro), [GitHub integration](https://docs.devin.ai/integrations/gh) | Devin Cloud | 2026-12-18 | Documented only. No live session or draft was opened for this exercise. |
| Monthly price and included usage | [Pricing](https://devin.ai/pricing) | Devin Pro | 2026-12-18 | Documented only. |

{{faq}}
