# Repository Instructions, Skills, Hooks, and Agents CLI

> Package repeatable engineering judgment into versioned rules, skills, and hooks instead of re-prompting every session.

**Type:** Build
**Languages:** Python
**Prerequisites:** [Coding Agents on Google Cloud: Antigravity, Claude Code, and Sandboxes](../23-coding-agents-on-google-cloud/)
**Time:** ~115 minutes

## Learning Objectives

- Structure repository rules, reusable skills, plugins, extension hooks, and subagents in Antigravity
- Separate always-on repository rules from on-demand skills and deterministic pre/post-tool hooks
- Use Agents CLI in Agent Platform to configure plugins, switch between agent mode and human mode, and manage deployed agents
- Govern shared team skills through Skill Registry with versioning, review, and least-privilege tool bounds
- Validate a workspace customization bundle for rule precedence, hook enforcement, and skill contract completeness

## The Problem

A 60-engineer platform organization uses Antigravity across twelve microservices. Every developer copies a different 900-line prompt into chat to remind the agent about Terraform naming rules, BigQuery partition requirements, and Cloud Run deployment flags. Because the instructions live in personal notes, half the team still uses deprecated Vertex AI names, a junior developer's agent commits secrets to a test fixture, and nobody loads the team's incident-triage runbook consistently.

When the platform team puts every single guideline into one global always-on rules file, context windows overflow and the agent ignores critical security instructions buried on line 700.

Enterprise customization succeeds when you separate **concise always-on rules**, **on-demand skills**, **deterministic hooks**, and **governed Skill Registry distribution**.

## The Concept

### Four Customization Primitives in Antigravity

Section 2.2 of the Professional Agentic Architect exam guide tests how architects customize coding agents for enterprise workflows using **Antigravity** and **Agents CLI in Agent Platform**:

```mermaid
flowchart TD
    R["Repository Rules<br/>(always-on, concise invariants)"] --> C["Coding Agent Session<br/>(Antigravity)"]
    K["Reusable Skills & Plugins<br/>(loaded on demand via Skill Registry)"] --> C
    S["Bounded Subagents<br/>(isolated context + scoped tools)"] --> C
    C --> H["Extension Hooks<br/>(deterministic pre-tool / post-tool checks)"]
    H --> CLI["Agents CLI<br/>(agent mode / human mode lifecycle)"]
```

Choose the right customization mechanism for each job:

1. **Rules**: Short, always-on invariants scoped to the repository or subdirectory (build commands, forbidden patterns, naming conventions, security boundaries). Keep rules brief so they never crowd out task evidence.
2. **Skills and Plugins**: Self-contained task playbooks (`SKILL.md` plus supporting scripts or templates) loaded **on demand** only when a matching task arrives (for example, migrating a service to Agent Runtime or running a BigQuery cost audit). Plugins bundle related skills, hooks, and MCP configs for consistent org-wide installation.
3. **Extension hooks**: Deterministic scripts executed automatically at lifecycle checkpoints (`pre-tool`, `post-tool`, `pre-commit`, `stop`). Hooks enforce hard gates that prompts cannot guarantee, such as blocking edits to protected directories, scanning diffs for secrets, or running a schema validator after every edit.
4. **Subagents**: Isolated reasoning workers invoked for bounded reviews, parallel file audits, or specialized diagnostics without polluting the main session context.

### Augmenting Antigravity With Agents CLI and Skill Registry

Sections 2.2 and 3.1 highlight two Google Cloud platform tools for operating skills and agents at scale:

- **Agents CLI in Agent Platform**: Command-line workflow for initializing, configuring plugins, testing, scaling, governing, and optimizing deployed agents. Crucially, Agents CLI distinguishes **human mode** (interactive explanations, confirmations, readable summaries for engineers) from **agent mode** (machine-readable structured output, non-interactive flags, deterministic exit codes so coding agents like Antigravity can invoke Agents CLI reliably inside automated workflows).
- **Skill Registry**: Centralized enterprise catalog for publishing, versioning, reviewing, and distributing approved skills across developer workstations and CI coding agents. Pinning skill versions prevents silent behavioral drift across teams.

### Rule Precedence and Drift Control

When global defaults, repository rules, loaded skills, and live user requests overlap, define an explicit precedence ladder:

1. Hard security hooks and sandbox policies (cannot be overridden by prompts)
2. Explicit current-task instructions within authorized scope
3. Closest directory or repository rules
4. Loaded task skill from Skill Registry
5. Global user defaults

## Interactive Lab

```figure
google-24-skills-precedence
```

Step through the customization precedence rail above to verify which layer wins when a global preference, a versioned skill, a repository rule, and a deterministic pre-tool hook interact.

## Practice Lab

Build a customization manifest for an enterprise repository using Antigravity, Agents CLI, and Skill Registry. Separate concise always-on rules from on-demand skills, bind a deterministic secret-scanning pre-tool hook, and configure Agents CLI agent mode for CI automation.

## Shipped Artifact

The filled [`outputs/customization-bundle.json`](../outputs/customization-bundle.json) defines a governed Antigravity + Agents CLI bundle with pinned Skill Registry entries, concise rule budgets, pre-tool security hooks, and explicit `agent` vs. `human` CLI mode settings.

## Verify It

Run the customization bundle validator and unit test suite locally:

```bash
cd certifications/google/lessons/24-repository-instructions-and-reusable-skills
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Remove the `pre-tool` hook or unpin a Skill Registry version and verify the validator flags the governance gap.

## Capstone Connection

In Lesson 38, you pair your ADK + MCP capstone with a concise repository rule set and an Agents CLI deployment workflow so both human engineers and coding agents verify the same build and eval gates.

## Exam Decision Patterns

- Use **rules** for short, always-on repository invariants; move multi-step specialized workflows into **on-demand skills** to avoid context bloat.
- Use **extension hooks** (not prose rules) to enforce non-negotiable checks such as secret scanning, protected-path guards, or lint/test execution.
- Use **Agents CLI in agent mode** (structured JSON output, non-interactive execution) when Antigravity or CI scripts orchestrate agent deployments, and **human mode** for interactive engineering sessions.
- Distribute shared team skills through **Skill Registry** with pinned versions rather than copying prompt files across repos.

## Common Traps

### Stuffing Every Runbook Into Always-On Rules

Loading ten unrelated runbooks on every turn wastes context tokens and degrades adherence to the few rules that actually apply.

### Relying on Rules Instead of Hooks for Security

A rule saying "never touch production IAM files" is advisory; a `pre-tool` hook checking file paths is enforceable.

### Running Interactive Human Mode Inside Automated Pipelines

Human-formatted CLI output with interactive confirmation prompts breaks headless Antigravity or CI workflows that expect deterministic JSON and exit codes.

## Key Terms

| Term | What people say | What it actually means |
|------|-----------------|------------------------|
| Skill | Saved prompt | On-demand procedural package (`SKILL.md` + scripts/templates) loaded when a matching task runs |
| Extension hook | Callback | Deterministic lifecycle script (`pre-tool`, `post-tool`) that enforces hard policy or verification gates |
| Plugin | Extension pack | Versioned bundle combining skills, hooks, rules, and MCP configurations for repeatable rollout |
| Agents CLI | GCP agent tool | CLI in Agent Platform supporting both interactive human mode and structured agent mode for lifecycle operations |
| Skill Registry | Skill store | Managed enterprise catalog for versioning, governing, and sharing vetted agent skills |

## Further Reading

- [Professional Agentic Architect exam guide](https://services.google.com/fh/files/misc/professional_agentic_architect_exam_guide_english.pdf) (Sections 2.2 and 3.1)
- Optional deep dive: `certifications/claude/lessons/19-claude-code-memory-rules-skills-and-ci`
