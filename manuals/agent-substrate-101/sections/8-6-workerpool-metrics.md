# WorkerPool metrics

> A worker can have 999 actor slots free and still refuse your next actor because the first actor booked all its CPU.

You have two workers. Both report `partial`. A third actor waits five seconds and its caller gets a 503. Would you raise the actor limit, extend the wait or add a worker?

When you finish this section, you can tell which resource ran out and decide when an autoscaler could help.

## Read the bookings first

Try this without a cluster. In a checkout of the course, read the two worker rows from the [parking run](#s-request-parking). Predict whether another actor that requests one CPU fits.

```bash
cd manuals/agent-substrate-101
cd capture/lab/I-capacity
awk '$2 == "parking" {print $4, $5, $6}' 14-workers-full.txt
cat 13-parking-trace.tsv
```

```listing
title: two workers in the parking pool
source: capture/lab/I-capacity/14-workers-full.txt
lang: text
note: Only the columns for actor slots, CPU in millicores and memory. The actor table below the workers is cut.
---
… ACTORS   CPU(MILLICORES)   MEMORY …
… 1/1000   1000/1000         512Mi/960Mi …
… 1/1000   1000/1000         512Mi/960Mi …
```

Each row has room for 999 more actors by count. Each also has zero millicores left. For another actor of the same size, even the 448 MiB left on each worker falls short of 512 MiB.

**We measured** two attempts to reach `p3` on the x86 server guest with 24 vCPU and 47 GB. The first failed after 5.06 s. During the second, we suspended `p1`. That request finished in 2.65 s. Increasing the actor limit would have changed neither result.

```figure
id: fig-8-6
kind: decision
title: when a request for p3 can run
claim: Suspending p1 releases a whole CPU on one worker, enough for the parked request for p3 to finish.
caption: Read each row across. Both attempts start with the same two workers. The booking changes only in the second row. From capture/lab/I-capacity/14-workers-full.txt and capture/lab/summary/parking-x86.json.
```

## Count workers once

On the kind install from [Part 2](#s-install-with-ate-setup), leave this command running. Open `http://127.0.0.1:9090` and enter the following PromQL expressions one at a time.

```bash
kubectl -n otel-system port-forward svc/prometheus 9090:9090
```

Start with `up{app="ate-api-server"}`. Check for a value of one per expected target. An empty result means you need to check discovery and labels before you draw a conclusion about capacity.

```promql
avg by (ate_workerpool_namespace, ate_workerpool_name,
        ate_sandbox_class, ate_worker_state) (
  ate_workerpool_workers
)
```

Every API replica observes the whole pool {{code}}. Suppose one reports two idle workers. The other has already seen one of them take an actor. It reports one idle and one partial.

A sum gives you four workers. Taking the maximum for each state gives you three. The average gives you 1.5 idle and 0.5 partial. The fractions tell you the replicas disagree. Both saw two workers.

Keep the namespace with the pool name. The `namespace` of the pod you scrape can be `ate-system` even when the pool belongs to `ate-demo-counter`.

| State | What you can conclude |
|---|---|
| `idle` | The worker holds no actors. Check whether its limits fit the next actor. |
| `partial` | It has a free actor slot. Check CPU and memory separately. |
| `at_capacity` | It has no free actor slots. |
| `unschedulable` | The scheduler cannot place an actor there. Check registration and worker state. |

These expressions assume one kind cluster. In a shared store, select one project, location and cluster first. On GKE, inspect the metric names in Cloud Monitoring. A collector that keeps dots can expose `{"ate.workerpool.workers"}` with a label called `ate.worker.state`. Use the names in that store {{docs}}.

## Count requests separately

Send requests to a running counter and then to the same counter after a suspend. Wait for two or more scrapes. Use this query for the rate of incoming routing attempts per second.

```promql
sum by (ate_router_outcome, ate_router_resume) (
  rate(atenet_router_route_duration_seconds_count{
    app="atenet-router"
  }[5m])
)
```

`triggered` means the request started a successful activation. A request marked `joined` waited for the same activation. With `none` the actor was running already. With `unknown` the resume did not complete. Check the outcome, especially `no_capacity`. Your application can still fail after a successful route.

To find the 95th percentile in seconds for resume operations, combine the histogram buckets before you compute the percentile. Keep `le`, the upper bound of each bucket. This query includes failed attempts. Check failures before you interpret a fall in latency.

```promql
histogram_quantile(0.95,
  sum by (le) (
    rate(ate_actor_lifecycle_operation_duration_seconds_bucket{
      ate_actor_operation_name="resume"
    }[5m])
  )
)
```

This histogram excludes a request that finds the actor running {{code}}. A quiet interval can give you no percentile. For one slow request, use [Actor logs and traces](#s-actor-logs-and-traces).

## Decide whether to scale

`atenet_router_parking_active` counts waiting requests across the router. It has no pool label {{code}}. Ten requests for one suspended actor can share one resume. Ten requests for ten actors can need ten places. An autoscaler that adds ten workers in both cases wastes capacity.

For a pool with one actor size, keep a set of distinct actors that need a place. Include running actors and those waiting for their first assignment. Count an actor once even when a retry arrives. Use the capacity per worker from [Sizing a pool](#s-sizing-a-pool).

```python
from math import ceil

running = {"p1", "p2"}
waiting = ["p3", "p3", "p3", "p4"]
places_per_worker = 1
demand = len(running.union(waiting))
print(ceil(demand / places_per_worker))
```

The example asks for four workers. Change all four waiting names to `p3`. You now need three. Keep the names inside the application. Export just the number, once per pool.

The WorkerPool has a Kubernetes `scale` subresource {{code}}. Check it and the existing source of external metrics before you give any controller permission to change the pool.

```bash
kubectl get crd workerpools.ate.dev -o jsonpath='{.spec.versions[*].subresources.scale}'
kubectl get apiservice v1beta1.external.metrics.k8s.io
kubectl get hpa -A
```

A HorizontalPodAutoscaler can read the result from a metrics adapter. This example assumes the adapter returns exactly one series for the pool in the namespace of the autoscaler. The application must produce `required_workers`. Substrate does not supply it. Use an existing adapter if one is installed.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: parking
  namespace: ate-demo-parking
spec:
  scaleTargetRef:
    apiVersion: ate.dev/v1
    kind: WorkerPool
    name: parking
  minReplicas: 2
  maxReplicas: 6
  behavior:
    scaleDown:
      selectPolicy: Disabled
  metrics:
    - type: External
      external:
        metric:
          name: required_workers
          selector:
            matchLabels:
              pool: parking
        target:
          type: AverageValue
          averageValue: "1"
```

With `AverageValue` set to one, four units of total demand ask for four replicas, subject to the controller limits and tolerance. Scaling down is off for the exercise. Before you enable it, test what happens to a running actor when a worker leaves. [A failure drill](#s-a-failure-drill) gives you a test.

| Observation | Next action |
|---|---|
| `spec.replicas` exceeds `status.readyReplicas` for several minutes | Check pod events, node capacity and quota before asking for more workers. |
| Ready workers exceed the workers registered with the API | Check worker registration and the sandbox class. |
| The pool grows after callers have already timed out | Keep more workers ready before the next burst or queue work at the client. |

The kind Prometheus setup omits the controller metrics for desired and ready workers {{docs}}. Read the WorkerPool directly with `kubectl get workerpools.ate.dev -A -o yaml`. On a backend that receives the controller metrics, compare `ate.workerpool.desired_workers` with `ate.workerpool.ready_workers`.

We tested the arithmetic and the queries with sample inputs. We did not run an autoscaler. Measure the interval from a change in demand to a registered worker before you rely on it for a five second wait.

```takeaways
- Check CPU, memory and actor slots on each worker.
- Average the API replicas for each pool, state and sandbox class before adding counts.
- Count distinct actors waiting for a place in each pool.
- Compare the time to add a worker with the time your caller will wait.
```

Sources: capture/lab/I-capacity/12-pool-spec.yaml, capture/lab/I-capacity/13-parking-trace.tsv, capture/lab/I-capacity/14-workers-full.txt, capture/lab/summary/parking-x86.json; docs/guides/observability.md, docs/metrics/registry/metrics.yaml, cmd/ateapi/internal/controlapi/metrics.go, cmd/atenet/internal/router/ingress/metrics.go, internal/e2e/collector_metrics_test.go, manifests/ate-install/kind/prometheus.yaml, manifests/ate-install/atenet-router.yaml and manifests/ate-install/generated/ate.dev_workerpools.yaml at v1.0.0; Kubernetes Horizontal Pod Autoscaling, Google Cloud PromQL for Cloud Monitoring, checked 2026-12-18.
