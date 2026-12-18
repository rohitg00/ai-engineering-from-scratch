# Agent Substrate 101

Agent Substrate v1.0.0 on Kubernetes, from the first actor to a cluster that you can size, upgrade, and debug. Each decision has a measured answer. The documentation tells you what each object and flag does. This manual tells you what happened when we ran it, broke it, and recovered it. The web edition is at [aiengineeringfromscratch.com/manual-agent-substrate-101.html](https://aiengineeringfromscratch.com/manual-agent-substrate-101.html), and each release of the course attaches the PDF as `aiefs-manual-agent-substrate-101.pdf`.

## What is in it

- 43 sections in 9 parts, then ten reference sections. Part 1 puts the whole system on one page. Parts 2 to 6 cover the install, actors, workers and capacity, identity and access, and the network. Part 7 connects kagent 1.0, agentgateway v1.7.0, and Agent Executor. Part 8 covers failures, upgrades, capacity metrics and traces. Part 9 builds five programs that you can run.
- Each measured number names its machine and the number of runs. Pages that this edition does not measure yet say so, and section 8.5 lists the runs that come in the next edition.
- 78 figures and a cover plate, drawn with the figure kit. The charts read the summary files, and most show each run, not only a median.
- 180 listings. Each one is cut from a recorded file or from the source at the pinned tag, and the audit checks it line for line.
- Section 1.1 sets each headline claim of the project site beside the result that we measured.

## Files

| Path | Holds |
|---|---|
| `manual.json` | the manifest: the pin, the parts, the palette, the sources, the cover plate |
| `front.md`, `sections/` | the text, one file per section |
| `figures/src/` | the figure sources, built to `figures/*.svg` |
| `capture/lab/` | 24 recorded experiments, `A-quickstart` to `Z-bursts`. Each holds its scripts, its raw output, and a README that names the rows not to use |
| `capture/lab/summary/` | 38 summary files that the tables and charts read |
| `capture/lab/REDACTIONS.txt` | each file that was cut, shortened, or scrubbed before it was committed, and why |
| `capture/run.py` | rebuilds the summaries from the recordings and checks them, with no network |
| `capture/demos/` | four recorded cluster demos and a chat gateway that can replay both recorded agent sessions |
| `research/brief.md` | the research brief that the manual was written from |

## The pin

| Item | Value |
|---|---|
| Agent Substrate | v1.0.0, commit `b34fbee742906494b5eb4f1f36987176bf8770a4`, released 2026-11-05 |
| kagent | v1.0.0 |
| agentgateway | v1.7.0 |
| Agent Executor | commit `a72b8ca4`, and release v0.3.1 for one comparison |
| Cluster recordings | 2026-11-12 to 2026-11-13 |
| Deployment and monitoring examples | Checked on 2026-12-18 against the pinned source. No live GKE or autoscaler run. |

## The recording hosts

| Name in the manual | Machine |
|---|---|
| the x86 server guest | a KVM guest with 24 vCPU and 47 GB, with nested KVM |
| a second x86 server guest | a KVM guest with 16 vCPU and 23 GB, or one with 16 vCPU and 31 GB. The manual names each by its memory |
| the Mac | an Apple silicon laptop under Docker Desktop, with the arm64 release images |

The clusters are kind clusters with one to three nodes. The kagent and Agent Executor runs used a small open model on CPU, 1 to 2 GB, at 7 to 14 tokens per second. No GPU was used. `capture/README.md` maps each experiment to its machine. Do not compare a number from one machine with a number from another.

## How to read it

Start with the front matter, "How to read this manual". It installs Agent Substrate from the release images and wakes one actor. Read Part 1 once and completely. After that, go to the page that answers your question. When something breaks, start at the symptom table in section 8.3.

## Try it without a cluster

Read the [worker bookings](sections/8-6-workerpool-metrics.md) or [match the two restore logs](sections/8-7-actor-logs-and-traces.md). The [chat gateway](sections/9-5-a-chat-gateway.md) replays the same turns under two snapshot settings. Run from the repository root.

```bash
capture=manuals/agent-substrate-101/capture
gateway="$capture/demos/turn-gateway"
python3 "$gateway/gateway.py" --replay "$capture/lab/N-demos/stateful-agent/session-memory.tsv"
python3 "$gateway/gateway.py" --replay "$capture/lab/N-demos/stateful-agent/session-volumes.tsv"
python3 -m unittest discover -s "$gateway" -v
```

The tests use a local HTTP server. All eight memory turns met the one second deadline. Four of eight volumes turns did.

## Run the recordings again

The recordings need a Kubernetes cluster, so they cannot run in CI. The scripts of each experiment are in its folder under `capture/lab/`, and `capture/README.md` lists the machines, the versions, and the method. The four cluster demos in `capture/demos/` each have a README and a `run.sh`.

Rebuild the summaries offline from the repository root.

```bash
python3 manuals/agent-substrate-101/capture/run.py --check
```

The check rebuilds every summary in a temporary folder and compares it with the committed file. It prints one `skipped:` line for the recordings, because it does not start a cluster.

## Build and check

From the repository root:

```bash
node manuals/_shared/figkit.js build manuals/agent-substrate-101
node site/build-manuals.js
node scripts/audit_manuals.js --manual agent-substrate-101
```

The audit must report `TOTAL 0`. See [manuals/AUTHORING.md](../AUTHORING.md) for the contract.
