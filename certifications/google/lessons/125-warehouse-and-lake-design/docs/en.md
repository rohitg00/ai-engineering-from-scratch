# Design a Warehouse and Governed Data Lake

> Preserve the grain and provenance of inference telemetry.

**Type:** Build
**Languages:** Python
**Prerequisites:** [124](../../124-data-storage-selection/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Define fact and dimension grain
- Detect a join that multiplies facts
- Design raw and curated layers
- Record discovery and governance metadata

## The Concept

A support assistant produces inference logs across model versions. Evaluators need daily token metrics by model family and must trace changes back to the deployed revision and source object. Land immutable logs, validate request IDs and types, and publish a curated evaluation tier with documented metrics. Raw prompts are more sensitive than aggregates; give each tier its own access policy.

### Choose a grain and enforce it

A fact table's grain is what one row means. The fixture models one inference request per row; evaluation may instead require one row per request and attempt, or per request and rubric dimension. Make the grain executable as a uniqueness assertion, using the complete grain key. Model dimensions can retain history when historic labels matter, but then the join has to select the version that served the request. If two dimension rows match one request, the join produces two fact rows and a summed measure is wrong. If no row matches, an inner join can silently drop the request. Use reconciliation by request count and token count after any operation that can alter the grain.

A normalized model can simplify governance and updates to shared dimensions. BigQuery can also use nested and repeated fields for some hierarchical data patterns, such as retrieved chunks read together as part of an inference request. Denormalization is not automatically faster for every workload, and unnesting arrays changes the grain. Measure the queries people actually use. Choose a partition key aligned with common time filters and a clustering arrangement that matches selective predicates. If a partition is too small or most queries cross many partitions, the design may not produce the expected savings. Check processed bytes and real elapsed time rather than extrapolating from table size alone.

### Make data discoverable without making it public

Cloud Storage is often the durable lake landing layer. BigLake supports governed access to compatible external data, while a native BigQuery table can make sense when performance or warehouse-native operations dominate. Compare freshness, query frequency, processing formats, IAM, storage access configuration, and costs. Document who owns ingest, who defines the data product, who administers policy, and which dashboards use it. Dataplex and its catalog capabilities can help discover, classify, profile, and trace assets. Discovery metadata is not equivalent to permission to read the underlying data.

For a federated design, set common rules for lineage, sensitivity, naming, and incident handling, while domain owners maintain and publish their own data products. Don't centralize all write access to achieve consistency. Register approved owners and contact paths so consumers can challenge a definition and know how long the asset is supported. Track the upstream snapshot version in the catalog and verify that a sample lineage path reaches the expected landing generation.

The fixture checks fact uniqueness, dimension cardinality, joined totals, and three metadata fields. It is not a SQL execution engine or policy scanner. A strong review explains both failure modes: duplicated dimensions inflate a result, while a lost dimension may hide facts. Checking only the final total can miss either if another error cancels the difference.

## Interactive Lab

```figure
google-125-warehouse-and-lake-design
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Duplicate the model-version dimension row without changing a request, then remove that dimension row. Compare the effects on joined token usage. Remove lineage separately and explain why correct counts still cannot justify promoting a model if the evaluation run cannot be reproduced.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/warehouse.json`](../outputs/warehouse.json) outside the lesson directory. The file contains the reference inference telemetry warehouse; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/125-warehouse-and-lake-design/code/main.py
python3 -m unittest discover -s certifications/google/lessons/125-warehouse-and-lake-design/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/bigquery/docs/biglake-intro)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
