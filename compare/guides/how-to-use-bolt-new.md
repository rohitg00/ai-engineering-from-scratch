---
slug: how-to-use-bolt-new
type: guide
group: coding-agents
title: "How to Use Bolt.new to Plan and Preview a Batch Explorer"
description: "Use Bolt Plan Mode and Preview to check a small browser app that groups example records."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://support.bolt.new/building/start-project
  - https://support.bolt.new/prompting/plan-mode
  - https://support.bolt.new/building/using-bolt
  - https://bolt.new/pricing
  - https://support.bolt.new/account/tokens
faq:
  - q: "Do I have to connect GitHub for this lab?"
    a: "No. Start from a blank prompt and test in Bolt Preview without connecting a repository."
---

Use Bolt.new if you want to plan and preview a browser app without a local checkout. Skip it if your real task needs the AEFS Python runtime.

## 1. Start with a batching example

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) groups consecutive records into batches. The optional `drop_last` flag removes an incomplete final batch. Use the same rule in a browser preview. Do not upload the repository or use private data.

## 2. Plan the page in Bolt

Sign in at [Bolt](https://bolt.new/). Start a project from a blank prompt. Discuss the request below in [Plan Mode](https://support.bolt.new/prompting/plan-mode). Check the inputs and expected output before building.

```text
Build a single page called Batch Explorer. Use client-side code only.
Provide a comma-separated integer input, a positive whole-number batch size, and a Drop last checkbox.
Default to 0, 1, 2, 3, 4 with size 2 and Drop last unchecked.
On Group records, show the batches as JSON arrays in their original order.
When Drop last is checked, remove the final batch only if it is shorter than the batch size.
Reject invalid input with a visible message. Do not add a backend, external API, or sign-in.
```

Review the plan for a local-only implementation. Switch out of Plan Mode and send the build request. Use **Code view** to look for network requests or unnecessary services.

## 3. Test the preview before sharing

Open the preview and test the following cases. If a case fails, send only that input and the expected result as your next prompt.

| Input | Batch size | Drop last | Expected output |
| --- | --- | --- | --- |
| `0,1,2,3,4` | 2 | Off | `[[0,1],[2,3],[4]]` |
| `0,1,2,3,4` | 2 | On | `[[0,1],[2,3]]` |
| `0,1,2,3` | 2 | On | `[[0,1],[2,3]]` |
| `0,1` | 0 | Off | A validation message and no new output. |

Keep the project unpublished. A working preview does not verify deployment or production access controls.

## Pricing and limits

[Bolt Free](https://bolt.new/pricing) lists one million tokens per month and a 300,000-token daily limit. Unused Free tokens do not roll over. Planning and builds can consume tokens.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The test cases derive from the Python batching lesson. The browser workflow and generated app were not tested firsthand.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Blank project | [Start a project](https://support.bolt.new/building/start-project) | Bolt web | 2026-12-18 | Documented only. |
| Plan Mode | [Planning](https://support.bolt.new/prompting/plan-mode) | Bolt web | 2026-12-18 | Documented only. |
| Code and preview review | [Build guide](https://support.bolt.new/building/using-bolt) | Bolt web | 2026-12-18 | Documented only. |
| Free quota and rollover | [Pricing](https://bolt.new/pricing) | Free | 2026-12-18 | Documented only. |
| Token consumption and resets | [Tokens](https://support.bolt.new/account/tokens) | Free | 2026-12-18 | Documented only. |

{{faq}}
