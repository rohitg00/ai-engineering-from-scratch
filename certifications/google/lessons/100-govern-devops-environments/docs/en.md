# Govern DevOps Environments

> Keep production boundaries intact while giving delivery teams room to work.

**Type:** Build
**Languages:** Python
**Prerequisites:** None; Google Cloud deployment experience is helpful
**Time:** ~50 minutes

## Learning Objectives

- Draw resource and network ownership boundaries
- Distinguish policy restrictions from IAM access
- Review infrastructure diffs and agent isolation
- Design an accountable development environment

## Separate the control planes

A RAG support service uses synthetic documents in staging, but production retrieval indexes, source documents, and telemetry must stay within the team's European data boundary. Begin with the Google Cloud resource hierarchy. The organization is the root, folders group related policies or ownership boundaries, and projects contain workloads and their APIs. Group projects by environment or application only after deciding who may change the inherited policies. If a compliance team controls production policy, put production projects where that team can manage constraints without inheriting a developer's broad staging privileges. A billing relationship does not substitute for a resource boundary.

IAM answers who can do what; Organization Policy constrains how resources can be configured. Giving a deployment service account permission to create a resource does not exempt it from a location constraint. A resource location constraint also is not a complete data residency proof: check each service's supported locations, replication configuration, and where logs, exports, or backups land. Document exceptional services and choose a deploy-time control for enforcement rather than treating project labels as policy.

Put shared subnets in a Shared VPC host project and the model-serving and retrieval resources in service projects if a central team must own the network without owning each application. A service account still needs the relevant subnet permission. VPC Network Peering connects networks that remain separately administered; it does not provide transitive routing. Private Service Connect can give clients private access to a published service rather than directly joining both networks. Network Connectivity Center can organize supported connectivity into a hub-and-spoke topology. Compare the direction of traffic and who controls route changes, not just whether a diagram shows private addresses.

## Review the proposed change

Treat Terraform modules and blueprints as repeatable source, not automatic permission grants. Run plans against the right workspace, project, and state before approval. A plan that replaces a vector index because its name changed is not a harmless refactor. Confirm whether the change really is intentional, use an appropriate state move if only an address changed, and require backup and restoration evidence when data might be replaced. Infrastructure Manager can run Terraform deployments on Google Cloud; Config Connector exposes supported Google Cloud resources through Kubernetes-style declarative configuration. GitOps reconciles desired state from version control, so manual console fixes can be reverted unless emergency changes are reconciled into source.

Keep staging and production deployers separate. Restrict who may modify each trigger, pipeline and identity, and prevent a staging workflow from impersonating production. For ephemeral environments require expiry and teardown ownership before provisioning. For a GKE fleet, coordinate upgrades in waves and record health gates before moving across clusters. Keep agent execution isolated from application and operator credentials; a sandbox does not give the agent approval to change production. If you offer a managed workstation, pin its base image and tools and restrict network access. Cloud Shell is useful for ad hoc work, not a substitute for a controlled workstation image.

## Walk through an exception

An AI assistant proposes moving the retrieval index closer to the inference endpoint. Ask it for a diff and the constraints it assumed, not for an apply. Verify the destination against the data boundary, shared subnet ownership, runtime identity, and retention policies. Access to an MCP tool should be scoped to the request: read-only cloud inventory and production mutation are separate capabilities. For a capacity-sensitive agent deployment, consider whether Provisioned Throughput matches predictable demand, but do not confuse reserved model throughput with network or agent execution isolation. Write down who owns both the exception and its expiry.

## Interactive Lab

```figure
google-100-org-policy
```

Step through the review rail. Before advancing, name evidence for the current stage and a concrete observation that would make you stop rather than advance.

## Practice Lab

In the RAG environment packet, change one production field at a time: move its region outside Europe, switch its project to the network host, or reuse staging's deployer. For each failure, explain what organizational control would catch it and what control the local validator cannot represent. Record a justified Terraform deletion in staging; compare the simulation's approval flag with the real backup and review evidence you would require.

## Shipped Artifact

Copy the [reference review packet](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/google/lessons/100-govern-devops-environments/outputs/review.json) before editing. Pair your copy with a short decision record: evidence observed, decision taken, who owns the next action, and how you would verify the outcome. A simulation result does not replace operational evidence.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/100-govern-devops-environments
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

The default packet returns `clear` and exits zero. Pass a path to your copy to test a different decision. A blocked packet returns `hold`, prints actionable findings, and exits with status 1. Syntax and missing-field errors exit with status 2. The evaluator uses local fixtures only.

## Capstone Connection

Carry your packet into the [DevOps release capstone](https://aiengineeringfromscratch.com/lesson?path=certifications%2Fgoogle%2Flessons%2F119-devops-release-capstone&track=google-devops). Preserve the evidence and the counterexample from your exercise so the final reviewer can distinguish an untested control from a verified one.

## Official Sources

- [November 23, 2026 English Professional Cloud DevOps Engineer exam guide](https://services.google.com/fh/files/misc/112326_professional_cloud_devops_engineer_exam_guide_english.pdf)
- [Google Cloud product documentation](https://cloud.google.com/resource-manager/docs/organization-policy/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
