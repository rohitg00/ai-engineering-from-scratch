---
slug: dvc-vs-lakefs
type: comparison
group: concepts
title: "DVC vs lakeFS for Dataset Versioning"
description: "Compare recovering the same dataset bytes from a DVC pointer and a lakeFS commit."
updated: 2026-12-18
lessons:
  - phases/10-llms-from-scratch/03-data-pipelines
sources:
  - https://doc.dvc.org/user-guide/data-management/remote-storage
  - https://docs.lakefs.io/quickstart/launch/
  - https://docs.lakefs.io/reference/cli/oss/
  - https://github.com/treeverse/lakeFS/releases
  - https://github.com/treeverse/dvc/releases
faq:
  - q: "Does a DVC pointer contain my dataset?"
    a: "No. Keep the referenced data in the cache or a remote and commit the pointer to Git for collaborators."
---

Choose DVC if a Git commit should identify the files used by the training code. Choose lakeFS if multiple clients need a versioned object store and branch-level data changes. Keep your current store if it already reproduces training inputs and handles writer concurrency.

## Do the same job: recover a version of a CSV

Recover a CSV with header `id,label` and row `42,1`. Use fresh local state for each path. After changing the working version to label 9, read version 1 again.

**DVC:** Install Git and DVC. Run inside a new empty directory. The DVC pointer stays on the first version while the working file changes.

```bash
git init -b main
dvc init
dvc remote add -d pilot "$PWD/remote"
printf 'id,label\n42,1\n' > labels.csv
dvc add labels.csv
dvc push
dvc cache dir --local "$PWD/recovery-cache"
printf 'id,label\n42,9\n' > labels.csv
dvc pull --force labels.csv.dvc
tail -n 1 labels.csv
```

**lakeFS:** Start a fresh local quickstart and configure `lakectl` with its endpoint and credentials. Run these commands from a scratch directory. Use its sample `quickstart` repository.

```bash
branch=lakefs://quickstart/dataset-pilot
lakectl branch create "$branch" --source lakefs://quickstart/main
printf 'id,label\n42,1\n' > labels.csv
lakectl fs upload --source labels.csv "$branch/pilot-labels.csv"
lakectl commit "$branch" -m "Save label 1"
printf 'id,label\n42,9\n' > labels.csv
lakectl fs upload --source labels.csv "$branch/pilot-labels.csv"
lakectl fs cat 'lakefs://quickstart/dataset-pilot@/pilot-labels.csv' | tail -n 1
```

Expect `42,1` from both. DVC uses a fresh cache for the recovery read. The lakeFS `@` suffix reads the branch head without uncommitted edits. Stop the local quickstart when done. Do not point the script at shared repositories. The lakeFS path is documented only.

## What changes the decision?

| Decision | DVC | lakeFS |
| --- | --- | --- |
| Version reference | A small DVC pointer identifies bytes in storage. | A commit identifies a snapshot of repository objects. |
| Write path | Track workspace files, then push data to a remote. | Upload to a branch, then commit pending changes. |
| Recovery | Pull the bytes referenced by the pointer from the [remote](https://doc.dvc.org/user-guide/data-management/remote-storage). | Read the object at a committed ref with [lakectl](https://docs.lakefs.io/reference/cli/oss/). |

## Price for the same workload

**One operator, 30 days and 100 GB of stored snapshots.** Assume $3 for storage and $10 of allocated local compute for either pilot. Budget **$13 each** if both fit that allocation. Exclude replicas, egress and managed subscriptions.

## What switching involves

Export the snapshots and record hashes before moving. Map pointer revisions to commit IDs or the reverse. Reconnect training reads and writer credentials. Verify full snapshot checksums and concurrent writer behavior. Keep old refs available for rollback.

## Research and verification

Prepared by the AI Engineering from Scratch team. Checked December 18, 2026. Retest the fixture after upgrading the SDK or server.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Local DVC remotes | [DVC docs](https://doc.dvc.org/user-guide/data-management/remote-storage) | DVC 3.67.1 | 2026-12-18 | Tested locally |
| Local lakeFS setup | [Official source](https://docs.lakefs.io/quickstart/launch/) | lakeFS quickstart | 2026-12-18 | Documented only |
| Object and commit commands | [Official source](https://docs.lakefs.io/reference/cli/oss/) | lakectl | 2026-12-18 | Documented only |
| Release history | [Official source](https://github.com/treeverse/lakeFS/releases) | lakeFS | 2026-12-18 | Documented only |
| Release history | [Official source](https://github.com/treeverse/dvc/releases) | DVC | 2026-12-18 | Documented only |

{{faq}}
