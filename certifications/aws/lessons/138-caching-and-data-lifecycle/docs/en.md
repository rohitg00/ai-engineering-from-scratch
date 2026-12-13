# Cache Reads and Expire Data on Purpose

> A cache and a lifecycle rule both trade freshness or retention for cost; say which one you chose.

**Type:** Build
**Languages:** Python
**Prerequisites:** 137 Choose Data Stores and Query DynamoDB by Its Keys
**Time:** ~40 minutes

## Learning Objectives

- Implement cache-aside reads with a TTL and count hits and misses
- Choose DAX, ElastiCache, or CloudFront for a data store and audience
- Filter DynamoDB items whose TTL has passed but are not yet deleted
- Apply S3 Lifecycle rules for transitions and expiration

## Build the Decision

A RAG assistant answers the same popular question, "How do I reset my password?", thousands of times a day, and each answer costs a retrieval and a model call. Its conversation memory table grows forever, even though the privacy policy keeps turns for 30 days. Its S3 bucket of prompt and response logs keeps every object in the Standard storage class. Each is a data lifecycle decision: how long data stays hot, when it moves to cheaper storage, and when it is deleted.

### Cache-aside with a TTL

In cache-aside (lazy loading), the application checks the cache first. On a miss it runs the expensive path, here retrieval plus a model call, stores the result with a time to live, and returns it. Stale data is bounded by the TTL. For an answer cache, the key should include everything that changes the answer: a hash of the normalized question, the prompt version, the model ID, and the index version, so a re-indexed manual or a new prompt does not serve old answers. Never share cached answers across tenants or users whose documents differ. Write-through updates the cache whenever the database is written, which keeps the cache fresh but writes data that may never be read. The demo implements cache-aside with an explicit clock so tests can step past the TTL.

### Pick the cache for the store

| Situation | Cache |
|---|---|
| DynamoDB reads need microsecond latency with minimal code change | DynamoDB Accelerator (DAX) |
| Generated answers, embeddings of frequent queries, or shared sessions | Amazon ElastiCache (Valkey, Redis OSS, or Memcached) |
| Static assets, such as the chat widget, or cacheable API responses for users worldwide | Amazon CloudFront |

DAX is API-compatible with DynamoDB for reads, so it fits when the store is already DynamoDB. ElastiCache works with any backend, but your code manages keys and invalidation. CloudFront caches at edge locations by URL and headers you choose, and it can restrict S3 content with CloudFront signed URLs; lesson 139 covers the related S3 presigned URLs.

### DynamoDB TTL

DynamoDB TTL deletes an item after the epoch-seconds timestamp in a chosen attribute has passed. Deletion is a background process and can take some time after expiry, so an expired item can still appear in reads. The [DynamoDB TTL documentation](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html) recommends filtering out items whose TTL is in the past when correctness matters. TTL deletions do not consume write capacity.

### S3 Lifecycle

An S3 Lifecycle configuration transitions objects between storage classes and expires them by age. A typical prompt and response log bucket moves objects to S3 Standard-IA after 30 days, when the evaluation team stops reading them daily, to S3 Glacier Flexible Retrieval after 90 days, and deletes them after 365. S3 requires objects to stay at least 30 days in Standard before a transition to Standard-IA. Read the [S3 Lifecycle guide](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html) for the full transition rules and minimum storage durations, because early deletion of some classes is still billed for the minimum period.

### Limits of the model

The fixture's cache is a dictionary, its clock is an integer, and its lifecycle rules match by age only. It does not model eviction, prefix or tag filters, versioned objects, or replication.

## Interactive Lab

```figure
aws-138-caching-and-data-lifecycle
```

Predict each outcome before you read it. For the expired conversation turn, name the read-side check that keeps it out of the model's context.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo asks the same question three times across an answer cache TTL boundary, filters expired conversation turns, and applies the prompt log lifecycle to four ages. Change the TTL to 5 seconds and count the misses, which are the model calls you pay for. Then add a rule that expires objects at 180 days and rerun the lifecycle.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [data lifecycle plan template](../outputs/data-lifecycle-plan.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Each dataset, its freshness need, and its retention requirement
- The cache chosen, its TTL, and how writes invalidate it
- TTL attributes and the read filter for expired items
- Lifecycle transitions and expiration days with the minimum durations you checked

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints miss, hit, miss for the three reads, removes the expired conversation turn, and maps ages 10, 45, 120, and 400 to Standard, Standard-IA, Glacier Flexible Retrieval, and expired. The tests also reject a Standard-IA transition before 30 days.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone caches answers by a hash of the normalized question, prompt version, model ID, and index version. Record the TTL, why a stale answer is acceptable for that long, and the TTL attribute on stored conversation turns.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.3.1: manage data lifecycles with S3 Lifecycle policies, TTL, and retention periods
- Skill 1.3.3: determine the appropriate caching solution based on data store selection
- Skill 4.3.4: implement caching with ElastiCache, DAX, and CloudFront

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
