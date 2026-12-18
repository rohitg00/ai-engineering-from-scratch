---
slug: voyage-ai-vs-cohere-embed
type: comparison
group: concepts
title: "Voyage AI vs Cohere Embed for Text Retrieval"
description: "Choose a hosted text encoder for one document corpus while accounting for the cost of rebuilding vectors."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/04-embeddings
  - phases/11-llm-engineering/06-rag
sources:
  - https://docs.voyageai.com/docs/embeddings
  - https://docs.voyageai.com/reference/embeddings-api
  - https://docs.voyageai.com/docs/pricing
  - https://docs.cohere.com/reference/embed
  - https://cohere.com/blog/embed-5
faq:
  - q: "Can I keep Voyage vectors and use Cohere for queries?"
    a: "No. Use a matched query encoder and rebuild the document index before switching providers."
---

Choose Voyage AI if you want a text-only retrieval model and its token rate fits your ingest budget. Choose Cohere Embed if the same project expects to embed images as well as text. Switching probably is not worth it if your current encoder passes retrieval tests and rebuilding the index offers no clear gain.

## Do the same job: encode two help articles

Set `VOYAGE_API_KEY` and `COHERE_API_KEY`. Encode the same two texts as search documents. Choose 1,024 floating-point dimensions.

```bash
curl -fsS https://api.voyageai.com/v1/embeddings \
  -H "Authorization: Bearer $VOYAGE_API_KEY" -H 'Content-Type: application/json' \
  -d '{"model":"voyage-4-lite","input":["Reset your password","Update your billing address"],"input_type":"document","output_dimension":1024}' \
  | jq '[.data[].embedding | length]'
```

```bash
curl -fsS https://api.cohere.com/v2/embed \
  -H "Authorization: Bearer $COHERE_API_KEY" -H 'Content-Type: application/json' \
  -d '{"model":"embed-v5.0-fast","texts":["Reset your password","Update your billing address"],"input_type":"search_document","output_dimension":1024,"embedding_types":["float"]}' \
  | jq '[.embeddings.float[] | length]'
```

Expect `[1024, 1024]` from each service. These are documented-only requests. Matching shapes do not mean the vectors can share an index.

## What changes the decision?

| Decision | Voyage AI | Cohere |
| --- | --- | --- |
| Input mode | [Embedding API](https://docs.voyageai.com/reference/embeddings-api) uses `document` and `query`. | [Embed API](https://docs.cohere.com/reference/embed) uses `search_document` and `search_query`. |
| Selected model | [Voyage 4 Lite](https://docs.voyageai.com/docs/embeddings) encodes text. | [Embed 5 Fast](https://cohere.com/blog/embed-5) handles text and image inputs. |
| Output shape | Both can return 1,024-dimensional floating-point vectors. | Same shape. Use a separate index for each provider. |

## Price for the same workload

**30 days, one operator, same corpus and queries, assuming 10 million billed text tokens on each service.** Token counts can differ for identical texts. Use each service's billed count for a final budget.

At [Voyage's published rate](https://docs.voyageai.com/docs/pricing), the baseline is **$0.20** beyond the free allocation. If 10 million of the model's 200 million free tokens remain, the fixture costs **$0**. At [Cohere's listed rate](https://cohere.com/blog/embed-5), Embed 5 Fast costs **$0.80** before any credits. Both estimates exclude the vector database and tax.

## What switching involves

Keep the original documents, IDs and chunking rules. Re-embed documents and build a separate index. Reconnect query embedding and keep the query encoder paired with the new index. Compare retrieval against fixed relevance judgments. Roll back by switching both query encoder and index together.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Recheck token rates and model variants when planning an index rebuild.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Model input and output settings | [Voyage](https://docs.voyageai.com/reference/embeddings-api), [Cohere](https://docs.cohere.com/reference/embed) | Voyage 4 Lite, Embed 5 Fast | 2026-12-18 | Documented only |
| Token prices | [Voyage](https://docs.voyageai.com/docs/pricing), [Cohere](https://cohere.com/blog/embed-5) | API list rates | 2026-12-18 | Documented only |

{{faq}}
