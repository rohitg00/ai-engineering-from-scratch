# Serve and Share Analytics Safely

> Diagnose dashboard scans before adding capacity before you approve a data workload.

**Type:** Build
**Languages:** Python
**Prerequisites:** [125](../../125-warehouse-and-lake-design/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Diagnose dashboard scans before adding capacity
- Choose acceleration without changing a metric definition
- Limit consumer rows and columns
- Verify sharing with the consumer identity

## The Concept

An operations dashboard runs every few minutes for several partners. It needs daily revenue for each partner's own market, not names or contact details. A report that accidentally scans an entire transaction history can cost much more than its design budget. Start by recording output grain, freshness, the query pattern, the people who can see each column, and the partner that owns each row. A faster dashboard that shares records outside the contract is still a failed release.

### Tune from observed query behavior

Check bytes processed, elapsed time, stage parallelism, skew, and queue time separately. A filter on a useful partition column can prune data; a query that obscures the predicate or selects all columns may do more work than necessary. BigQuery clustering can reduce work for some selective reads. Query only columns the report needs and avoid unintentional many-to-many joins. Look at BigQuery's query plan and validate fixes on representative periods. A dry run estimates bytes in supported cases but is not a benchmark of live elapsed time or a substitute for examining exact billing and capacity options.

If repeated reports compute the same aggregates, use a scheduled derived table or consider a materialized view where supported. A scheduled table offers explicit update timing and complex transforms at the cost of managing refresh. Check whether the materialized view fits eligible SQL and how updates affect freshness. BI Engine can accelerate suitable interactive queries but does not repair incorrect grain or guarantee all queries benefit. Record freshness targets, plan for upstream schema changes, and validate that the optimization keeps the business metric defined the same way.

### Publish the minimum interface

Authorized views can expose intended results without granting consumers raw source permissions. Row policies restrict eligible records; masking and column controls restrict sensitive values. Sensitive Data Protection can help discover or classify sensitive fields, but finding personal data is not the same as removing access to it. Try both approved and unapproved queries using the actual consumer identity, not the engineer who owns the table. If that consumer can obtain a raw grant through group membership, hiding names in the view is insufficient. Record which output fields are explicitly approved, including join keys that might expose identities when combined with other sources.

BigQuery sharing (Analytics Hub) is a mechanism for publishing controlled listings and granting subscribers access through linked datasets in supported scenarios. Publishing a listing is distinct from granting broad access to underlying sources. Check location and organization restrictions, and decide how a listing will be revoked or replaced when a contract changes. A report export is a separate boundary: access controls on a live source do not automatically follow downloaded files.

The lab shows filtering and projection in ordinary Python, not an enforcement mechanism for BigQuery. It tests the consumer scope, absence of direct raw access, and a scan budget. A global revenue total may be fine to publish from a reviewed aggregate but does not justify access to global row-level sales. Release evidence should contain actual allowed and denied queries and representative query costs.

## Interactive Lab

```figure
google-126-analytics-and-data-sharing
```

Move the stage slider one step at a time. For each stage, name one observation that would convince you to advance and identify the person who could stop the rollout. Explain why the stage would be unsafe to skip. Compare your evidence with the checks in the lab rather than treating a diagram label as proof.

## Practice Lab

Add email to the projected columns and test; repeat with an extra market. Clear both changes, then enable direct raw access. Compare the three access failures with a run that only raises the observed bytes above budget.

For each attempt, write your prediction before running the check. Preserve the input, expected outcome, and actual output so that a reviewer can reproduce each decision. If an outcome surprises you, trace it to the contract or an explicit simplification in the model instead of silently updating the expected value.

## Shipped Artifact

Copy [`outputs/serving.json`](../outputs/serving.json) outside the lesson directory. The file contains one reference scenario; annotate your copy with a separate list of production observations that would be necessary to approve the plan. Keep the unmodified fixture as a control for the experiment.

## Verify It

From the repository root:

```bash
python3 certifications/google/lessons/126-analytics-and-data-sharing/code/main.py
python3 -m unittest discover -s certifications/google/lessons/126-analytics-and-data-sharing/code/tests -v
```

Run the first command with your JSON path to check your own scenario. A failed gate exits nonzero with a list of issues. These local simulations do not contact Google Cloud, provision resources, or need credentials or teardown.

## Capstone Connection

Carry the corrected result and at least one deliberate failure to the [data platform release](../../139-data-platform-capstone/docs/en.md). Name the point in the release at which the operator would use this evidence. Mark modeled observations as synthetic and distinguish them from real measurements.

## Official Sources

- [Professional Data Engineer standard exam guide v4.2](https://services.google.com/fh/files/misc/professional_data_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/bigquery/docs/authorized-views)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
