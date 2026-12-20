# Actor logs and traces

> The worker log covers one part of a restore, and the node log tells you what happened before the worker could start.

The node spent more than a second on a restore. The two lifecycle lines on the worker are less than 300 ms apart. Which clock do you trust?

When you finish this section, you can join two logs by trace ID, locate the slow step and follow an actor across workers.

## Find the same request in two logs

You need a checkout of the course and `jq`. The recording comes from the object store run in [SuspendActor and ResumeActor](#s-suspendactor-and-resumeactor). The actor `lab-c/o500` held 500 MiB of random data.

```bash
cd manuals/agent-substrate-101/capture/lab/C-resume-vs-size
trace=$(jq -r 'select(.message == "Actor restored") | .trace_id' \
  lifecycle-o500.log | tail -1)
jq -c --arg id "$trace" 'select(.trace_id == $id)' lifecycle-o500.log
```

```listing
title: the last restore visible in the worker log
source: capture/lab/C-resume-vs-size/lifecycle-o500.log
lang: text
note: Two records split at field boundaries. The earlier restore and checkpoint are cut.
---
…
{"time":"2026-11-12T11:37:57.202548579Z","message":"Actor restoring",
 "span_id":"dfc0642078b24086","trace_flags":"00",
 "trace_id":"b336aa055af904c557a5c22d9c9f70f6"}
{"time":"2026-11-12T11:37:57.493207729Z","message":"Actor restored",
 "span_id":"dfc0642078b24086","trace_flags":"00",
 "trace_id":"b336aa055af904c557a5c22d9c9f70f6"}
```

Subtract the two times. You get 0.291 s. Keep the terminal open. Use the same `trace_id` to find the node record.

```bash
jq --arg id "$trace" '
  select(.trace_id == $id and .msg == "Restore timing breakdown") |
  {actor: .["ate.actor.name"], span: .span_id,
   download: .["ate.actor.restore.duration.download"],
   worker: .["ate.actor.restore.duration.worker_restore"],
   total: .["ate.actor.restore.duration.total"]}
' 33-atelet-upload-detach.log
```

```listing
title: the node record with the same trace ID
source: capture/lab/C-resume-vs-size/33-atelet-upload-detach.log
lang: text
note: One record split at field boundaries. The extra metadata and shorter phases are cut.
---
{"time":"2026-11-12T11:37:57.494358715Z",…
 "msg":"Restore timing breakdown",
 "ate.atespace":"lab-c","ate.actor.name":"o500",…
 "ate.actor.restore.duration.download":1.053020708,…
 "ate.actor.restore.duration.worker_restore":0.293386751,
 "ate.actor.restore.duration.total":1.352596806,
 "trace_id":"b336aa055af904c557a5c22d9c9f70f6",
 "span_id":"e0126250f0d6a090","trace_flags":"00"}
```

A trace follows the request. A span covers one operation within that request. If you had matched on `span_id`, you would have missed the node record.

```figure
id: fig-8-7
kind: structure
title: one restore as seen by atelet and the worker
claim: The download took 1.053 s before the worker reported its 0.291 s restore.
caption: Match the trace ID at the top. The node times the call to the worker. The worker records two events inside that call. From capture/lab/C-resume-vs-size/33-atelet-upload-detach.log and capture/lab/C-resume-vs-size/lifecycle-o500.log.
```

**We measured** one restore here on the x86 server guest with 24 vCPU and 47 GB. The download alone took about 78 percent of the 1.353 s at the node. The worker reported a shorter interval inside the 0.293 s call that `atelet` timed.

Start with the snapshot size and the path to storage. Even a worker that restored instantly would leave the download. Some phases run together, so use `total` as your denominator. That total still excludes the time the client waited for a worker.

Try the first trace in `lifecycle-o500.log` instead. The saved node log starts later. An empty match leaves the time of the download unknown.

## Follow your own actor

Use a suspended test actor from [Your first actor and the proxy](#s-your-first-actor-and-the-proxy). In one terminal, follow the lifecycle records. In a second terminal, request one traced resume.

```bash
kubectl ate logs actor my-counter-1 -a ate-demo-counter --source=lifecycle -f
```

```bash
kubectl ate --trace resume actor my-counter-1 -a ate-demo-counter
kubectl ate get actor my-counter-1 -a ate-demo-counter -o yaml
```

Record the actor UID, worker pod and trace ID. On kind, forward `svc/jaeger` in `otel-system` to view a sampled trace at `http://127.0.0.1:16686`.

```bash
kubectl -n otel-system port-forward svc/jaeger 16686:16686
```

A trace ID in a log does not guarantee stored spans. Our two records say `trace_flags="00"`. The sampled bit is off. If a traced request has no spans, check the trace exporter and collector {{docs}}.

## Inspect the actor from your own client

A gateway that needs the actor UID can read the same record through gRPC. Use the generated `Control` client from `go.ate.dev/substrate/api/ateapi/v1` at v1.0.0. Pass an authenticated connection from [Client authentication](#s-client-authentication). Give this caller permission to read actors in the target atespace.

```go
package inspect

import (
    "context"
    "time"

    ate "go.ate.dev/substrate/api/ateapi/v1"
    "google.golang.org/grpc"
)

func ActorUID(ctx context.Context, conn grpc.ClientConnInterface,
    space, name string) (string, error) {
    ctx, cancel := context.WithTimeout(ctx, 2*time.Second)
    defer cancel()
    actor, err := ate.NewControlClient(conn).GetActor(ctx, &ate.GetActorRequest{
        Actor: &ate.ObjectRef{Atespace: space, Name: name},
    })
    if err != nil {
        return "", err
    }
    return actor.GetMetadata().GetUid(), nil
}
```

Reuse the connection. Keep the deadline on each call. A timeout leaves the identity unknown. Never substitute the last UID you saw under that name. A delete and a create can put a different actor there.

## Recover the history after a move

A worker can change on each resume. The CLI can follow the actor as it moves, but the current worker cannot give you the entire history. Use the central log store. Scope the search to the project, cluster and time interval first.

On GKE, try this filter in Logs Explorer. Replace `my-cluster` and `ACTOR_UID` with your own values. Inspect one entry to check how your collector stores the fields.

```text
resource.type="k8s_container"
resource.labels.cluster_name="my-cluster"
(labels."ate.actor.uid"="ACTOR_UID" OR
 jsonPayload."ate.actor.uid"="ACTOR_UID")
```

Container logs can carry the UID as a label. Component records can carry it in the payload. To expand from one actor to all components of a request, replace the UID condition with `jsonPayload.trace_id="TRACE_ID"`. Keep the cluster and time filters.

| Question | Key to keep | Easy mistake |
|---|---|---|
| Which actor serves this user now? | Atespace and actor name | The same name exists in another atespace. |
| What happened since this actor was created? | Actor UID | A later actor can reuse a deleted name. |
| Which steps belong to this request? | Trace ID | Two requests can overlap on one worker. |
| Which operation produced this line? | Span ID within the trace | A second component usually has its own span. |

Keep actor IDs out of metric labels. Use the usage events with `ate.actor.uid` in the log store to investigate one actor. Aggregate those events by template or pool for a shared chart. Your application must write its own trace context if you want to find its lines by trace ID.

```takeaways
- Join the worker and node records by trace ID.
- Compare each restore phase with the total that the node reports.
- Search by actor UID across workers and by trace ID across components.
- Check sampling and export before you treat a missing trace as a missing request.
```

Sources: capture/lab/C-resume-vs-size/lifecycle-o500.log, capture/lab/C-resume-vs-size/33-atelet-upload-detach.log, capture/lab/C-resume-vs-size/32-object-store.tsv; docs/guides/observability.md, docs/metrics/registry/events.yaml, cmd/kubectl-ate/internal/cmd/actor.go, cmd/kubectl-ate/internal/cmd/actor_test.go, internal/ateclient/builder.go, api/ateapi/v1/ateapi.proto and api/ateapi/v1/ateapi_grpc.pb.go at v1.0.0; Cloud Logging query language, checked 2026-12-18.
