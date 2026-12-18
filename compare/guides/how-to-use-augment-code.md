---
slug: how-to-use-augment-code
type: guide
group: coding-agents
title: "How to Use Augment Code to Review an Auggie CLI Test Edit"
description: "Install Auggie, inspect tool permissions, and use an interactive session to add one Python test."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://docs.augmentcode.com/cli/setup-auggie/install-auggie-cli
  - https://registry.npmjs.org/@augmentcode%2Fauggie/1.3.0
  - https://docs.augmentcode.com/cli/overview
  - https://docs.augmentcode.com/cli/permissions
  - https://www.augmentcode.com/pricing
faq:
  - q: "Do the same tool rules apply in the editor extension?"
    a: "Do not assume so. Augment documents these rules for Auggie CLI and Cosmos cloud agents, not for the code extension."
---

Use Auggie if you want a terminal coding agent that indexes the project. Skip it if your policy does not allow Augment to index the repository.

## 1. Prepare the Python lesson

Install Git and Python 3.11 or later. Clone a disposable copy of AEFS and run the baseline tests.

```bash
git clone https://github.com/rohitg00/ai-engineering-from-scratch.git aiefs-tool-lab
cd aiefs-tool-lab
git switch -c coding-tool-lab
python3 -B -m unittest discover -s phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests -p test_main.py
```

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) drops a short final batch when `drop_last` is true. This test checks that it keeps a full final batch.

## 2. Sign in and inspect active tool rules

Install Node.js 22.19.0 or later with npm for Auggie 1.3.0. Check your Node.js version before installing Auggie. Start its interactive session from the lab directory.

```bash
node --version
npm install -g @augmentcode/auggie
auggie --version
auggie auth login
auggie
```

Open `/permissions` to inspect the effective rules. Configure `ask-user` for `edit`, `write`, and `bash` under your [tool permissions](https://docs.augmentcode.com/cli/permissions). Do not override an organization deny rule. Restart the session if you edit a settings file outside the CLI.

```text
In phases/00-setup-and-tooling/13-python-for-ai-engineering/code/tests/test_main.py, add test_drop_last_keeps_full_batch to BatchTests.
Assert that list(batches(range(4), 2, drop_last=True)) equals [[0, 1], [2, 3]].
Change only this test file. Do not add dependencies or modify the implementation.
```

Allow the edit only for the requested file. Run the tests yourself rather than granting permission for an unrelated command.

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

[Augment Standard](https://www.augmentcode.com/pricing) lists $20 per month for a team of up to 50 seats. It includes $20 in monthly usage. Model requests, context indexing and compute can draw from that allowance.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The reference edit increased the local suite from 31 tests to 32. This is not a recorded model response.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| npm install | [Install](https://docs.augmentcode.com/cli/setup-auggie/install-auggie-cli) | Auggie CLI | 2026-12-18 | Firsthand: npm install. Account setup: documented only. |
| Minimum Node.js version | [npm package metadata](https://registry.npmjs.org/@augmentcode%2Fauggie/1.3.0) | Auggie 1.3.0 | 2026-12-18 | Firsthand: version and help work on 22.19.0. Startup fails on 20.11.1. |
| Sign-in and project indexing | [Overview](https://docs.augmentcode.com/cli/overview) | Auggie CLI | 2026-12-18 | Documented only. |
| Interactive rules and tool aliases | [Permissions](https://docs.augmentcode.com/cli/permissions) | Auggie CLI | 2026-12-18 | Documented only. |
| Seats and included usage | [Pricing](https://www.augmentcode.com/pricing) | Standard | 2026-12-18 | Documented only. |

{{faq}}
