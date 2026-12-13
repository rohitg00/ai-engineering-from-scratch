# Choose Data Stores and Query DynamoDB by Its Keys

> In DynamoDB the key you chose decides which questions are cheap to ask.

**Type:** Build
**Languages:** Python
**Prerequisites:** 130 Map the DVA-C03 Developer Blueprint
**Time:** ~45 minutes

## Learning Objectives

- Match an access pattern to DynamoDB, RDS or Aurora, S3, or ElastiCache
- Choose GetItem, Query, a secondary index, or Scan for a request
- Explain strongly and eventually consistent reads and their capacity cost
- Prevent lost updates with a conditional write

## Build the Decision

A RAG assistant stores its conversation history and needs three lookups: one turn by conversation and timestamp, the last turns of a conversation to rebuild the model's context window, and every answer users rated `DOWN` for the evaluation team. It also keeps source documents, billing reports, and cached answers. Before writing code, ask which data store fits each access pattern, and then which DynamoDB operation can answer it without reading the whole table.

### Pick the store by the access pattern

| Access pattern | Store |
|---|---|
| Conversation turns and prompt metadata by key or key range, predictable latency | Amazon DynamoDB |
| Token billing reports with joins and ad hoc SQL | Amazon RDS or Amazon Aurora |
| Source PDFs, chunk files, and evaluation datasets | Amazon S3 |
| Sub-millisecond reads of cached answers and session state | Amazon ElastiCache |

The guide excludes designing database schemas, but choosing a store for a stated access pattern and configuring a table for it are in scope. Storing embeddings for similarity search is a separate decision covered by vector-capable stores; this lesson keeps to the key-based lookups an AI application also needs.

### Keys and operations

A DynamoDB table has a partition key and, optionally, a sort key. `GetItem` needs the full primary key and returns one item. `Query` needs an equality condition on the partition key and can add a condition on the sort key, such as a date range. `Scan` reads every item and filters afterward, so it consumes capacity for data you throw away. A global secondary index (GSI) has its own partition and sort keys and lets you query by another attribute, such as `feedback`. A local secondary index (LSI) shares the table's partition key with a different sort key and must be created with the table.

High-cardinality partition keys, such as conversation IDs, spread traffic across partitions. A key with few values, such as `feedback` with `UP` and `DOWN`, concentrates traffic. Read the [partition key design guidance](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html) before you put a low-cardinality attribute in a GSI partition key for heavy traffic.

### Consistency and capacity

Reads are eventually consistent by default. A strongly consistent read returns the latest committed write, but GSIs do not support strongly consistent reads. In provisioned capacity, one read capacity unit covers one strongly consistent read per second, or two eventually consistent reads per second, for an item up to 4 KB. Larger items consume more units in 4 KB steps, so storing a full retrieved context or a long model answer in every turn raises the cost of each read.

### Conditional writes

Two prompt engineers load the same prompt template record at version 3; one approves it for production and the other retires it. Without a condition the second write silently overwrites the first, and the assistant may serve a prompt nobody approved. A condition expression such as `version = :expected` makes the second write fail with `ConditionalCheckFailedException`, and the client reloads before trying again. This is optimistic locking.

### Limits of the model

The fixture plans reads from attribute names alone. It does not model filter expressions, pagination, transactions, item size limits, or on-demand capacity pricing.

## Interactive Lab

```figure
aws-137-dynamodb-keys-and-access-patterns
```

For each lookup, choose the operation before reading the plan. Then explain what a Scan would cost for the same lookup on a table of a million items.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo picks data stores for four access patterns, plans three reads against a synthetic conversation table, computes capacity for 6 KB turns, and shows a conditional write rejecting a stale prompt template version. Add an LSI on `conversationId` and `tokenCount` and plan a strongly consistent query by token count.

Keep every experiment local. Before you change an input, write down the input, the result you expect, and the reason you expect it. Run the demo, compare the observed result with your note, and decide whether the difference is a gap in your reasoning or a case the simplified model does not represent. The fixture is deterministic, so a second run with the same input must print the same result.

## Shipped Artifact

Copy the [access pattern table template](../outputs/access-pattern-table.md) into `learning-artifacts/aws/dva/` and fill it out for a second synthetic scenario, not the demo's default case. Include these fields:

- Each access pattern in one sentence and the store it uses
- The operation and index for each DynamoDB pattern
- The consistency required and the capacity it implies
- The condition expression that protects each update

Hand the filled file to a teammate without explaining your setup aloud. Ask them to reproduce one result from the written inputs and to name any assumption they had to guess. Add that assumption to the file. Do not include account identifiers, credentials, customer data, or anything copied from a real exam.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The default run prints DynamoDB, Aurora, S3, and ElastiCache for the four patterns; GetItem, Query, and a GSI query for the three reads; 4 RCUs for two strongly consistent 6 KB reads; and a rejected stale write. The tests check the consistency rule on GSIs and the Scan fallback.

If a result differs, restore the original fixture and change one field at a time until you find the input that moved the outcome. Then complete the lesson quiz and save one sentence about the most tempting wrong answer next to your artifact.

## Capstone Connection

The capstone stores conversation turns by `conversationId` and `turnAt`. Record the access patterns your API needs and confirm none of them requires a Scan.

The local model is evidence of your reasoning, not proof that a cloud deployment behaves the same way. If you later try an optional live exercise, confirm the current AWS documentation, get separate approval, set a spending ceiling, and plan teardown before you create anything.

## Exam Mapping

Public DVA-C03 skills this lesson practices, from the [official exam guide](https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html):

- Skill 1.3.2: choose AWS data stores based on access patterns
- Skill 1.3.4: configure DynamoDB keys, consistency, query and scan operations, and indexes

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
