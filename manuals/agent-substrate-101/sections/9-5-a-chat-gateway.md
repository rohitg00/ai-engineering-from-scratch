# A chat gateway

> All 16 recorded chat turns returned HTTP 200, yet four took more than a second.

A user waits for an answer. Your router reports success as soon as it can send the request to the actor. The actor still has to call the model and save the reply. Where would you put the timer?

When you finish this section, you can measure a turn at the gateway, replay a session and write an alert for late or failed turns.

## Set a deadline before you read the numbers

Use one second as an example. Start the clock when the gateway forwards a valid `POST /chat`. Stop it when the gateway finishes reading the reply from the actor. This includes a wait for a worker, a restore, the model call and the write to SQLite. It excludes the network between the user and the gateway.

Give each turn exactly one outcome.

| Outcome | Rule |
|---|---|
| `on_time` | HTTP 200 in one second or less |
| `late` | HTTP 200 after more than one second |
| `failed` | Any other status, a connection error or a timeout |

A 503 after five seconds counts once as a failure. A request to `/note` never enters the count. If you stream the answer, measure the time to the first token separately.

## Replay two sessions offline

Run these commands from the root of a course checkout. You need Python 3 and no cluster. The [gateway and its tests](manuals/agent-substrate-101/capture/demos/turn-gateway) use only the standard library.

```bash
cd manuals/agent-substrate-101/capture/demos/turn-gateway
runs=../../lab/N-demos/stateful-agent
python3 gateway.py --replay "$runs/session-memory.tsv"
python3 gateway.py --replay "$runs/session-volumes.tsv"
python3 -m unittest -v
```

**We measured** one session per fidelity on the second x86 server guest with 16 vCPU and 31 GB. These are the same turns as [A stateful agent actor](#s-a-stateful-agent-actor). The replay reads the time at the original client. It makes no requests and adds no gateway time.

| Session | On time | Late | Failed | On time as a share of all turns |
|---|---|---|---|---|
| Memory | 8 | 0 | 0 | 8 of 8 |
| Volumes | 4 | 4 | 0 | 4 of 8 |

Find the four late turns in the second recording. Print only the step, status and seconds. The fourth column contains conversation text.

```bash
awk -F '\t' '$1 ~ /^turn / && $2 == 200 && $3 > 1 {print $1, $2, $3}' \
  "$runs/session-volumes.tsv"
```

The first turn and all three turns after a suspend missed the deadline. All four warm turns met it. Time the startup path first. The model was a mock, so repeat the test with your model before setting a target for users.

```figure
id: fig-9-5
kind: comparison
title: eight turns with a one second deadline
claim: All four late turns came from starting the volumes actor, once at creation and three times after a suspend.
caption: Read each row as the same step in two sessions. Times are in seconds. Each label tells you whether that turn met the deadline. From capture/lab/summary/demos-x86.json.
```

## Put the gateway in front of one actor

The gateway accepts only `POST /chat` and `GET /metrics`. It forwards just the message to a fixed local proxy. A caller cannot choose an actor with a header. The gateway never retries a failed turn. A lost response can hide a write that already succeeded.

For this optional run, use a disposable kind cluster after the [stateful agent setup](manuals/agent-substrate-101/capture/demos/stateful-agent). Check that the `agent-memory` template is ready. From the gateway directory, create a fresh actor and give it the model rule. Stop if the name is in use.

```bash
kubectl ate create actor deadline-1 -a demo-agent --template agent-memory
kubectl ate create egress-policy deadline-1 -a demo-agent \
  -f ../stateful-agent/egress-policy.yaml
```

In the same terminal, start the gateway. It runs `kubectl-ate` v1.0.0 from your path and waits for the proxy to listen on port 8803 {{code}}. Leave that port free. The gateway listens on local port 8090 and has no authentication. Keep it off shared hosts.

```bash
python3 gateway.py --actor deadline-1 --atespace demo-agent
```

Another process can reuse port 8803. The gateway checks that its own proxy is still running before and after it connects. If that process exits, restart the gateway to use a new proxy.

From a second terminal, send a turn, suspend the actor and send another turn.

```bash
chat_turn() {
  curl -fsS -H 'Content-Type: application/json' \
    -d "$1" http://127.0.0.1:8090/chat
}
chat_turn '{"message":"My build is 42"}'
kubectl ate suspend actor deadline-1 -a demo-agent --mode sync
chat_turn '{"message":"Which build?"}'
curl -fsS http://127.0.0.1:8090/metrics
```

Check that the second answer includes the first message and that the three counters add up to two.

Find the proxy process ID in the gateway output. Confirm that it belongs to the proxy for `deadline-1`, then stop that process. Send one more turn. The gateway should return 502 and count one failure.

Stop the gateway with Ctrl+C. Suspend the actor before you delete it.

```bash
kubectl ate suspend actor deadline-1 -a demo-agent --mode sync
kubectl ate delete actor deadline-1 -a demo-agent
```

We tested the gateway on loopback with a test actor and replayed the saved sessions. We did not run this new gateway on the recording cluster.

## Keep the two directions separate

The gateway above handles the call from a user. The actor has a second client of its own, the one that calls the model. The two callers need different permissions.

| Direction | What you check |
|---|---|
| User to actor | Authenticate the user. Resolve the actor from your own records. Set `ate-target-actor` yourself on the request to the router. |
| Actor to model | Limit egress to the service that serves the model. Give that service the provider identity. Keep the credential out of the actor. |

For a model that accepts a service identity, run a separate model gateway with its own service account. On GKE, grant that account only the model access it needs through Workload Identity Federation. Configure the model and upstream address there. Reject requests for a different destination.

In the agent template, point `MODEL_URL` at your model gateway. Register a new template and actor. For an internal HTTP service called `inference` on port 80, the actor rule would be the following.

```yaml
rules:
  - http:
      hostnames: [inference.demo-agent.svc.cluster.local]
      ports:
        numbers: [80]
```

Use this rule only on a test network. For sensitive traffic, use TLS and authenticate the caller. The model gateway must ignore the placeholder authorization header from the demo agent. [Credential injection](#s-credential-injection) covers the other design, where the egress proxy replaces the header itself.

Test both paths from the actor. A call through the approved service should work. A direct call to the provider should fail. If both work, check the policy on the actor and try a fresh connection. [EgressPolicy and default deny](#s-egresspolicy-and-default-deny) shows the different errors for DNS and HTTP.

## Alert on the fraction of turns that arrive on time

The demo serves Prometheus counters at `/metrics`. A collector in the cluster cannot scrape your laptop through its own loopback address. Keep the demo local. In a deployed gateway, expose the same counters on a private port and allow only the collector to read them.

On GKE with managed collection enabled, this `PodMonitoring` example selects gateway pods in `demo-agent`. It requires a container port named `metrics`. Check the labels and the port against your Deployment.

```yaml
apiVersion: monitoring.googleapis.com/v1
kind: PodMonitoring
metadata:
  name: chat
  namespace: demo-agent
spec:
  selector:
    matchLabels:
      app: chat-gateway
  endpoints:
    - port: metrics
      path: /metrics
      interval: 30s
```

Use one counter per outcome. Never put the prompt, user or actor name on a metric. Select one cluster and namespace. Replace `my-cluster` below. For a store shared across projects or locations, select those too.

```promql
sum(rate(agent_turns_total{
  cluster="my-cluster", namespace="demo-agent", outcome="on_time"
}[10m]))
/
sum(rate(agent_turns_total{
  cluster="my-cluster", namespace="demo-agent"
}[10m]))
```

Suppose your objective is 99 percent on time. Try a warning when this fraction stays below `0.99` for five minutes and the window contains at least 100 turns. Pick the volume threshold from your traffic. A quiet service needs a separate check that sends a test request. With no turns the fraction is undefined. Check for missing scrapes separately.

When the warning fires, check [WorkerPool metrics](#s-workerpool-metrics) for waits, then follow [one trace](#s-actor-logs-and-traces). If the actor was already running, time the model call and the database write before you change the pool.

```takeaways
- Count one result per chat turn, including failed turns in the denominator.
- Separate the first request and the requests after a suspend from warm requests.
- Resolve the actor from the user identity and keep the model address under your control.
- Check traffic volume and missing scrapes before you interpret the on-time fraction.
```

Sources: capture/demos/turn-gateway/gateway.py, capture/demos/turn-gateway/test_gateway.py, capture/demos/stateful-agent/agent.py, capture/demos/stateful-agent/mock_llm.py, capture/demos/stateful-agent/run.sh, capture/demos/stateful-agent/template.yaml, capture/demos/stateful-agent/egress-policy.yaml, capture/lab/N-demos/stateful-agent/session-memory.tsv, capture/lab/N-demos/stateful-agent/session-volumes.tsv, capture/lab/summary/demos-x86.json; cmd/kubectl-ate/internal/cmd/proxy.go, docs/guides/network-egress.md and docs/guides/observability.md at v1.0.0; Workload Identity Federation for GKE, Managed Service for Prometheus managed collection and Prometheus query functions, checked 2026-12-18.
