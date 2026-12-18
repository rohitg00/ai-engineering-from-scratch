---
slug: aiefs-vs-microsoft-generative-ai-for-beginners
type: comparison
group: courses
title: "Generative AI for Beginners vs AI Engineering from Scratch"
description: "Choose between an offline search prototype and Microsoft's Generative AI for Beginners with an Azure-hosted embeddings workflow."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://microsoft.github.io/generative-ai-for-beginners/
  - https://learn.microsoft.com/en-us/shows/generative-ai-for-beginners/building-search-apps-vector-databases-generative-ai-for-beginners
  - "https://github.com/microsoft/generative-ai-for-beginners/blob/main/08-building-search-applications/README.md"
  - https://azure.microsoft.com/pricing/details/cognitive-services/openai-service/
  - "https://prices.azure.com/api/retail/prices?$filter=armRegionName%20eq%20%27eastus2%27%20and%20meterName%20eq%20%27text-embedding-3-small-regional%20Tokens%27"
faq:
  - q: "Do I need Azure to compare the search workflows?"
    a: "No for the local search example. The official Microsoft lesson 8 solution uses Azure OpenAI. Its cosine-ranking step can also be exercised offline with fixed vectors."
---

Choose AI Engineering from Scratch if you need to inspect a ranking failure locally without sending documents to a provider. Choose Microsoft’s Generative AI for Beginners if your team already uses Azure OpenAI and you need a worked application that turns a search result into a timestamped video link. If you already have a working Azure deployment, keep it and add the local regression test; switching providers is not necessary to learn how cosine ranking works.

## Do the same job: rank transcript segments and return a link

**Input:** Two transcript snippets: `reset password sign in` at 15 seconds in video `demo-auth`, and `change billing address` at 40 seconds in video `demo-billing`. Query `reset password`. Use these same snippets, IDs and offsets on both paths. The IDs are placeholders, not real videos.

1. **AI Engineering from Scratch:** In [the embeddings lesson](/learn/llm-engineering/embeddings), open Python from `phases/11-llm-engineering/04-embeddings/code` in [the curriculum repository](https://github.com/rohitg00/ai-engineering-from-scratch), with NumPy installed. Pass the two snippets and the two video IDs to `SemanticSearchEngine.index_documents`, then run `engine.search("reset password", top_k=1)`. Join the returned source ID to the saved timestamp. The local fixture returns `demo-auth` at 15 seconds. The example uses local word counts and can miss a paraphrase with no matching words.
2. **Microsoft:** Follow [lesson 8’s Azure assignment](https://github.com/microsoft/generative-ai-for-beginners/blob/main/08-building-search-applications/README.md#assignment---building-a-search-application-to-enable-students) and open its solution notebook. Configure your endpoint, API key and embedding deployment. Replace the bundled transcript rows with the two snippets. Set each row’s `videoId` and `seconds` from the fixture, use the video ID as `title`, use the snippet as `summary`, and set `speaker` to `Demo`. Embed both snippets and the query using the **same deployment**, and put the document vectors in the notebook’s `ada_v2` column. Set the result size to one and omit the score cutoff for this fixture. The notebook sorts by cosine score and formats the result as a YouTube link with the timestamp. The pilot acceptance check is that the top result is `demo-auth` at 15 seconds; hosted output was not run for this comparison.

Don't combine the bundled index and new query vectors unless they come from the same model and embedding configuration. Matching dimensions alone don't establish that their coordinates are comparable.

## What changes the decision?

| Decision | AI Engineering from Scratch | Microsoft: Generative AI for Beginners |
| --- | --- | --- |
| Where do the snippets go? | The [local embeddings lesson](/learn/llm-engineering/embeddings) can rank with NumPy; no API credentials or document upload for that path. | [Lesson 8](https://learn.microsoft.com/en-us/shows/generative-ai-for-beginners/building-search-apps-vector-databases-generative-ai-for-beginners) calls Azure OpenAI to embed the query; rebuilding the index also sends snippets to the embedding deployment. |
| What is the sample index? | The [local lesson](/learn/llm-engineering/embeddings) builds an in-memory index and returns text, scores and metadata. Persistence and UI are yours to add. | [Lesson 8](https://learn.microsoft.com/en-us/shows/generative-ai-for-beginners/building-search-apps-vector-databases-generative-ai-for-beginners) loads a transcript index and shows how to present timestamped results. |
| What platform access do I need? | No cloud account for the [local lesson](/learn/llm-engineering/embeddings). | For the documented Azure assignment, access to an Azure subscription, an embedding deployment and permission to use its credentials. The [course](https://microsoft.github.io/generative-ai-for-beginners/) lists other provider options for other samples. |
| Is the ranking step different? | The [local lesson](/learn/llm-engineering/embeddings) can sort by cosine similarity. | Same scoring rule in [lesson 8](https://learn.microsoft.com/en-us/shows/generative-ai-for-beginners/building-search-apps-vector-databases-generative-ai-for-beginners); the vectors and sample output differ. |

## Price for the same four-week study block

One learner indexes one batch of transcripts and makes 100 searches; assume **100,000 total embedding input tokens** across indexing and queries. Both courses publish the material without a course fee ([AI Engineering from Scratch](/about), [Microsoft](https://microsoft.github.io/generative-ai-for-beginners/)). With no hosted app or paid storage:

- **AI Engineering from Scratch local run: $0** in course or API charges on an existing computer.
- **Microsoft course, Azure notebook: $0.0022 USD in metered usage before tax** (100,000 ÷ 1,000 × [$0.000022 for regional text-embedding-3-small in East US 2](https://prices.azure.com/api/retail/prices?$filter=armRegionName%20eq%20%27eastus2%27%20and%20meterName%20eq%20%27text-embedding-3-small-regional%20Tokens%27)). An Azure subscription is required, but this [Standard on-demand SKU](https://azure.microsoft.com/pricing/details/cognitive-services/openai-service/) uses token billing rather than a provisioned-capacity reservation. Extra indexing and searches add token usage; this estimate assumes no additional Azure resources or paid storage. Check the rate for your region and agreement before running it.

## What switching involves

Keep the original transcript text, video IDs, timestamps and labeled queries. Re-embed the transcripts when changing model or encoder settings, rebuild the index, and reconnect the endpoint and credentials if moving to a hosted service. Run queries with exact terms and paraphrases, verify returned timestamps, and confirm which text is permitted to leave your environment. Keep the old index until the new one passes those checks. Neither lesson moves an existing production index for you.

## Research and verification

Prepared by the AI Engineering from Scratch site team, which publishes one of the courses. Facts checked **December 18, 2026**. Recheck model requirements and pricing if the Microsoft notebook or provider terms change, and rerun the local and hosted checks before claiming equal search quality.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Local cosine ranking returns the expected transcript ID | [Embeddings lesson](/learn/llm-engineering/embeddings) | Curriculum snapshot `ef9a9968a` | 2026-12-18 | Firsthand, two-snippet local fixture |
| Hosted query, transcript index and timestamp output | [Course overview](https://microsoft.github.io/generative-ai-for-beginners/), [lesson 8 Azure assignment](https://github.com/microsoft/generative-ai-for-beginners/blob/main/08-building-search-applications/README.md) | Version 3 course; Azure lesson 8 solution | 2026-12-18 | Source reviewed; no Azure deployment used |
| Token rate and on-demand billing | [Azure Retail Prices API](https://prices.azure.com/api/retail/prices?$filter=armRegionName%20eq%20%27eastus2%27%20and%20meterName%20eq%20%27text-embedding-3-small-regional%20Tokens%27), [Azure pricing](https://azure.microsoft.com/pricing/details/cognitive-services/openai-service/) | Regional Standard; East US 2; USD per 1,000 tokens | 2026-12-18 | Public list price; no live billing |

{{faq}}
