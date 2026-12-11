# Coding Agents on Google Cloud: Antigravity, Claude Code, and Sandboxes

> Isolate execution in a sandbox before granting a coding agent write access to source code or tools.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Enterprise Data and Workflow Integrations on Google Cloud](../22-enterprise-data-and-workflow-integrations/)
**Time:** ~120 minutes

## Learning Objectives

- Configure coding agents such as Antigravity (CLI, SDK, App) and Claude Code on Google Cloud with scoped MCP servers and skills
- Isolate coding-agent execution inside secure sandboxes using Cloud Workstations, GKE, or Antigravity sandboxes
- Apply coding agents to source-code refactoring, runtime optimization, and application-layer vulnerability patching
- Enforce verification gates (tests, static checks, diff review) before merging agent-authored patches
- Validate a coding-agent sandbox and tool policy for network egress, credential isolation, and blast radius

## The Problem

An engineering team adopts Antigravity and Claude Code on Google Cloud to accelerate legacy Python and Go service migrations. Developers run the coding agent directly on shared jump hosts with standing `gcloud` owner credentials, unrestricted internet egress, and direct write access to production CI branches.

During a dependency upgrade task, a coding agent runs a third-party install script that attempts to read `~/.config/gcloud` credentials and modifies a production Terraform module outside the target service directory. Elsewhere, an automated vulnerability patch silences a linter warning by disabling input validation instead of fixing the injection flaw.

Coding agents amplify engineering throughput only when their execution environment is **sandboxed**, their tool scope is **minimal**, and every patch passes **independent automated verification**.

## The Concept

### Configure Coding Agents With Scoped Tools and Sandboxes

Section 2.1 of the Professional Agentic Architect exam guide evaluates how architects deploy and operate coding agents such as **Antigravity (CLI, SDK, App)** and **Claude Code on Google Cloud** safely across enterprise repositories.

```mermaid
flowchart LR
    D["Developer / CI Trigger"] --> A["Coding Agent<br/>(Antigravity / Claude Code)"]
    A --> M["Scoped MCP Servers<br/>+ Custom Skills"]
    A --> S["Isolated Sandbox<br/>(Cloud Workstations / GKE / Antigravity)"]
    S --> T["Unit Tests + SAST +<br/>Runtime Benchmarks"]
    T --> R["Human / Independent<br/>PR Review Gate"]
    R --> G["Protected Main Branch"]
```

Three layers bound a coding agent's blast radius:

1. **Execution sandbox**: Run untrusted builds, package installs, and generated tests inside an ephemeral, isolated environment rather than a developer laptop or privileged host:
   - **Cloud Workstations**: Managed, VPC-native developer environments with IAM controls, private ingress, and zero local source persistence for interactive coding-agent sessions.
   - **Google Kubernetes Engine (GKE)**: Ephemeral pod-level sandboxes (for example, GKE Sandbox / gVisor) for headless CI coding agents running parallel refactor or patch jobs at scale.
   - **Antigravity sandbox**: Built-in workspace isolation for controlled command execution, file access boundaries, and approval checkpoints.
2. **Scoped MCP servers and custom skills**: Connect only the MCP servers needed for the task (for example, issue tracker read, documentation search, staging telemetry read) rather than exposing production deployment or billing admin tools.
3. **Egress and credential isolation**: Block arbitrary internet egress outside approved package registries, never mount standing production IAM keys inside the sandbox, and issue short-lived, least-privilege tokens only when required.

### High-Value Coding-Agent Workflows on Google Cloud

The exam tests three concrete engineering uses of coding agents:

- **Source-code refactoring**: Migrating deprecated SDKs (for example, updating legacy Vertex AI client imports to Gemini Enterprise Agent Platform equivalents), decomposing monolithic handlers, and enforcing consistent typing across a repo.
- **Execution runtime optimization**: Profiling hot loops, reducing Cloud Run cold-start import overhead, tuning connection pooling for Cloud SQL, and verifying latency or memory improvements against repeatable benchmarks before and after the change.
- **Patching application-layer vulnerabilities**: Fixing SQL injection, SSRF, unsafe deserialization, or broken authorization checks, paired with a regression test that reproduces the exploit path before the fix and proves it fails closed afterward.

### Verify Behavior, Not Just Syntax

Never accept a coding-agent patch solely because the diff looks clean or the agent claims tests pass. Require deterministic verification inside the sandbox:

- Reproduction test or benchmark captured before and after the edit.
- Path allowlist check ensuring the agent only modified files inside the declared task scope.
- Static analysis and dependency audit confirming no new banned packages or disabled security rules were introduced.

## Interactive Lab

```figure
google-23-coding-sandbox
```

Move the untrusted code exposure and credential sensitivity sliders in the lab above to see when a local workspace crosses into requiring Cloud Workstations, GKE ephemeral sandboxes, or full egress denial.

## Practice Lab

Define a coding-agent sandbox policy for an automated vulnerability-patching job running Claude Code on Google Cloud and Antigravity SDK inside GKE. Enforce ephemeral workspace isolation, egress allowlisting, no production credentials, scoped MCP servers, path boundaries, and mandatory regression tests.

## Shipped Artifact

The completed [`outputs/coding-sandbox-policy.json`](../outputs/coding-sandbox-policy.json) declares a concrete GKE sandbox configuration for automated security patching with network egress rules, MCP tool scopes, protected paths, and required verification gates.

## Verify It

Run the sandbox policy checker and tests locally:

```bash
cd certifications/google/lessons/23-coding-agents-on-google-cloud
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Allow unrestricted internet egress or mount a production service account key in a test copy and confirm the validator blocks execution.

## Capstone Connection

During the Lesson 38 capstone build, you apply these same sandbox and verification rules when using a coding agent to scaffold and test your ADK + MCP service before deployment.

## Exam Decision Patterns

- Choose **Cloud Workstations** for interactive developer sessions with coding agents inside a VPC perimeter, and **GKE ephemeral sandboxes** for headless parallel CI/CD coding-agent jobs.
- Attach **scoped MCP servers and custom skills** to Antigravity or Claude Code on Google Cloud instead of handing over raw shell access to production clusters.
- For **vulnerability patching**, require a failing reproduction test first, then a minimal fix, then SAST and regression verification in the sandbox.
- For **runtime optimization**, require baseline and post-change benchmark evidence rather than speculative rewrites.

## Common Traps

### Running Coding Agents With Standing Admin Credentials

Even a well-behaved agent can execute a malicious `postinstall` hook from a dependency if credentials sit in the same environment.

### Accepting Test-Skipping Patches

A coding agent optimizing for green CI may weaken assertions or disable a linter check unless diff review and test-coverage gates catch it.

### Unrestricted Sandbox Egress

Allowing arbitrary outbound HTTP calls from a sandbox enables data exfiltration of proprietary source code during prompt injection.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Antigravity | Google coding agent | Google's agentic development platform (CLI, SDK, App) supporting skills, hooks, rules, subagents, and sandboxes |
| Claude Code on Google Cloud | Anthropic CLI on GCP | Coding agent integrated with Google Cloud authentication, Gemini Enterprise Agent Platform, and enterprise MCP tools |
| Cloud Workstations | Cloud IDE | Managed, VPC-isolated development environments with IAM and network controls |
| GKE Sandbox | Container isolation | Kernel-isolated pod runtime (gVisor) for running untrusted coding-agent builds and tests safely |
| Regression exploit test | Security test | Automated test that proves a vulnerability existed before a patch and is blocked after |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Section 2.1: Using coding agents effectively)
- Optional deep dive: `certifications/claude/lessons/15-claude-code-for-development-teams`
