---
slug: feast-vs-hopsworks
type: comparison
group: concepts
title: "Feast vs Hopsworks for Training Feature Joins"
description: "Compare a local feature lookup with a Hopsworks feature view that joins history to labeled events."
updated: 2026-12-18
lessons:
  - phases/02-ml-fundamentals/21-feature-stores-and-training-serving-skew
sources:
  - https://docs.feast.dev/getting-started/quickstart
  - https://docs.feast.dev/getting-started/concepts/feature-retrieval
  - https://github.com/feast-dev/feast/releases
  - https://docs.hopsworks.ai/latest/user_guides/fs/feature_view/training-data/
  - https://docs.hopsworks.ai/latest/user_guides/fs/feature_view/query/
  - https://docs.hopsworks.ai/latest/user_guides/fs/feature_group/create/
  - https://docs.hopsworks.ai/latest/python-api/hsfs/feature_store/
  - https://www.hopsworks.ai/pricing
  - https://github.com/logicalclocks/hopsworks/releases
faq:
  - q: "Can I move an existing training dataset between stores?"
    a: "Yes as data if you have an export. Rebuild the feature definitions and verify regeneration against the exported dataset."
---

Choose Feast if your team wants a repository and an offline store it manages. Choose Hopsworks if your team wants feature groups and training dataset management in one project. Switching probably is not worth it if your existing store can reproduce training rows at the required timestamps.

## Do the same job: prevent future data in a training row

Use user `42` with counts `3` at 09:00 and `9` at 11:00 UTC on January 5, 2026. The label event is `1` at 10:00. The training row must use count `3`, not `9`.

**Feast:** Initialize a local repository with `feast init pilot -t local`. Enter `pilot/feature_repo` and replace its example definitions with this file. Place `activity.parquet` there with the two feature rows. Use integer `user_id` and `count` columns and UTC `event_timestamp` values.

```python
from datetime import timedelta

from feast import Entity, FeatureView, Field, FileSource, ValueType
from feast.types import Int64

user = Entity(name="user", join_keys=["user_id"], value_type=ValueType.INT64)
activity = FeatureView(
    name="activity", entities=[user], ttl=timedelta(days=1),
    schema=[Field(name="count", dtype=Int64)],
    source=FileSource(path="activity.parquet", timestamp_field="event_timestamp"),
)
```

Run `feast apply` in the repository. Query the label event using pandas.

```python
import pandas as pd
from feast import FeatureStore

events = pd.DataFrame({
    "user_id": [42], "label": [1],
    "event_timestamp": pd.to_datetime(["2026-01-05T10:00:00Z"]),
})
frame = FeatureStore(repo_path=".").get_historical_features(
    entity_df=events, features=["activity:count"]
).to_df()
assert frame["count"].tolist() == [3]
print(frame[["label", "count"]])
```

**Hopsworks:** In an authenticated project, create an `activity` feature group with primary key `user_id` and event time `event_timestamp`. Insert the same two feature rows. Create a `labels` feature group with the same key and event time settings. Insert the 10:00 label row. Keep the two feature group objects as `activity` and `labels`. Wait until both writes complete. Use your project's feature store object as `fs`.

```python
view = fs.create_feature_view(
    name="activity_pilot", labels=["label"],
    query=labels.select_all().join(activity.select(["count"]), on=["user_id"]),
)
features, target = view.training_data()
assert features["count"].tolist() == [3]
assert target["label"].tolist() == [1]
print(features[["count"]])
```

Each call [creates a new view version](https://docs.hopsworks.ai/latest/python-api/hsfs/feature_store/) from the supplied groups. The label group is the root of the join. The later value must not leak into its training row. The Hopsworks walkthrough is documented only.

## What changes the decision?

| Decision | Feast | Hopsworks |
| --- | --- | --- |
| Label rows | [Feast retrieval](https://docs.feast.dev/getting-started/concepts/feature-retrieval) takes a dataframe of label events. | The [Hopsworks query](https://docs.hopsworks.ai/latest/user_guides/fs/feature_view/query/) starts from a group with label events. |
| Dataset handling | The caller owns the resulting dataframe. | [Training data](https://docs.hopsworks.ai/latest/user_guides/fs/feature_view/training-data/) can be returned in memory or saved as a versioned dataset. |
| Entry plan | This local setup uses infrastructure you provide. | The [Free plan](https://www.hopsworks.ai/pricing) includes one project and community support. |

## Price for the same workload

**30 days, one operator, one project and 100 small training joins.**

Assume Feast fits on an existing machine and consumes $10 of allocated compute and $2 of storage. Budget **$12** for Feast. Budget **$0 in Hopsworks platform fees** only if the workload fits the Free project. Confirm usage limits before relying on that estimate. Paid SaaS is usage-based. Exclude the notebook client, egress and support on both sides.

## What switching involves

Export feature history and labels with keys and timestamps. Rebuild feature groups or views and reconnect the batch job. Compare historical values, missing rows and column types. Save a known training dataset and keep the old join available for rollback.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Repeat the test after changing the SDK, store or event-time settings.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Local historical retrieval | [Feast](https://docs.feast.dev/getting-started/quickstart) | Feast 0.69.0 | 2026-12-18 | Firsthand fixture |
| Joined feature views and training datasets | [Hopsworks](https://docs.hopsworks.ai/latest/user_guides/fs/feature_view/training-data/) | Feature View API | 2026-12-18 | Documented only |
| One-project plan | [Hopsworks pricing](https://www.hopsworks.ai/pricing) | Free | 2026-12-18 | Documented only |

{{faq}}
