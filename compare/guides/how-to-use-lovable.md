---
slug: how-to-use-lovable
type: guide
group: coding-agents
title: "How to Use Lovable to Test a Browser-Only Batch Explorer"
description: "Use Lovable Build mode to create a small browser app and test it in desktop and mobile previews."
updated: 2026-12-18
lessons:
  - phases/00-setup-and-tooling/13-python-for-ai-engineering
sources:
  - https://docs.lovable.dev/introduction/getting-started
  - https://docs.lovable.dev/integrations/github
  - https://docs.lovable.dev/introduction/subscription-plans
faq:
  - q: "Can I start by importing an existing GitHub repository?"
    a: "No. Start a new Lovable project. The GitHub integration can export and sync a Lovable project."
---

Use Lovable if you want to prototype a small browser app and refine it with prompts. Skip it if you must import an existing GitHub repository. This exercise starts from a blank project.

## 1. Start with a batching example

The [Python for AI Engineering lesson](/learn/setup-and-tooling/python-for-ai-engineering) groups consecutive records into batches. The optional `drop_last` flag removes an incomplete final batch. Use the same rule in a browser preview. Do not upload the repository or use private data.

## 2. Build a new project without a backend

Sign in at [Lovable](https://lovable.dev/). Select **Build** in the mode picker and send the build request.

```text
Build a single page called Batch Explorer. Use client-side code only.
Provide a comma-separated integer input, a positive whole-number batch size, and a Drop last checkbox.
Default to 0, 1, 2, 3, 4 with size 2 and Drop last unchecked.
On Group records, show the batches as JSON arrays in their original order.
When Drop last is checked, remove the final batch only if it is shorter than the batch size.
Reject invalid input with a visible message. Do not add a backend, external API, or sign-in.
```

Do not connect Lovable Cloud, a database, or GitHub for this lab. If a service is proposed, ask for a browser-only version instead.

## 3. Test the preview before sharing

Try these cases in the preview. Switch to mobile preview and check that you can still reach the controls and read the output.

| Input | Batch size | Drop last | Expected output |
| --- | --- | --- | --- |
| `0,1,2,3,4` | 2 | Off | `[[0,1],[2,3],[4]]` |
| `0,1,2,3,4` | 2 | On | `[[0,1],[2,3]]` |
| `0,1,2,3` | 2 | On | `[[0,1],[2,3]]` |
| `0,1` | 0 | Off | A validation message and no new output. |

Keep the project unpublished. A working preview does not verify deployment or production access controls.

## Pricing and limits

[Lovable Free](https://docs.lovable.dev/introduction/subscription-plans) lists five daily build credits, up to 30 monthly. Free does not include editing or downloading code through the Lovable editor. The preview is enough for this exercise.

## Research and verification

Prepared by the AI Engineering from Scratch contributors. The test cases derive from the Python batching lesson. The browser workflow and generated app were not tested firsthand.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Build mode and mobile preview | [Getting started](https://docs.lovable.dev/introduction/getting-started) | Lovable web | 2026-12-18 | Documented only. |
| Existing GitHub repo limits | [GitHub integration](https://docs.lovable.dev/integrations/github) | Lovable web | 2026-12-18 | Documented only. |
| Credits and code access | [Subscription plans](https://docs.lovable.dev/introduction/subscription-plans) | Free | 2026-12-18 | Documented only. |

{{faq}}
