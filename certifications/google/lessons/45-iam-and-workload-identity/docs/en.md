# Manage IAM and Keyless Workload Identity

> Grant each identity only the operations and scope it needs.

**Type:** Build
**Languages:** Python
**Prerequisites:** [40](../../40-projects-billing-and-quotas/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Distinguish principals, roles, resources, and policy inheritance
- Separate deployer, caller, and runtime permissions
- Use short-lived service account credentials and distinguish federation types
- Review a workload grant manifest for public or overly broad bindings

## The Concept

The agent calls a Cloud Run MCP tool to retrieve approved source text. Distinguish the caller's right to invoke the service from the runtime's right to read the corpus, and from the application's responsibility to enforce document access. A private endpoint is not carte blanche to retrieve every document.

An allow binding grants a role to a principal on a resource. Ancestor allow policies also apply to descendants; removing a project binding does not remove an ancestor's grant. Prefer a predefined role at the narrowest resource and use a custom role only for a documented permissions gap. Avoid broad basic roles for routine operations. Audit deny policies and organization restrictions separately.

Use different identities for deployment, invocation, and runtime. On Cloud Run, an authorized deployer needs permission to use the runtime service account (typically Service Account User on that account); a caller needs Run Invoker on the service and an appropriate ID token. A runtime identity needs narrowly scoped downstream permissions, not the deployer's rights.

Use short-lived impersonation instead of downloading keys. Workload Identity Federation for GKE lets Kubernetes workloads access supported Google APIs without storing a key; external CI can federate through a workload pool separately. Workforce Identity Federation serves external humans. Inspect IAM conditions and token audiences in the actual environment.

## Trace the caller and the work it requests

An agent reads a synthetic policy passage through an MCP service. The cloud edge checks whether the caller may invoke the service. Inside the service, the attached runtime identity reads the required policy object. The caller does not need direct access to the bucket, and the runtime does not need permission to approve or deploy a new revision. Write those as separate actions with a resource and principal for each. If one binding silently allows both actions, investigate whether it grants more than either actor needs.

### Run the IAM review from the resource outward

Start at the resource that receives the request, list the roles and members, then check ancestor policies and group membership for additional grants. A request denied because its token has the wrong audience is not fixed by adding an unrelated role. Conversely, a correctly issued token is not proof that the caller has an invocation grant. Evaluate identity and authorization separately. Check role bindings at a folder before assuming the project can revoke inherited permissions, and check organization policies and deny policies where they constrain allowed behavior.

For deployment, provide the operations that change Cloud Run configuration plus permission to attach the intended service account. The simulator focuses on the relevant service-account attachment, invocation, and storage role bindings; it does not model every deployment permission. Review predefined roles first, then record the required permissions and owner if you must maintain a custom role. Recheck that role when the workload changes.

### Change the identity source without widening scope

An external build service can authenticate using the claims of an approved identity provider and a Workload Identity Federation pool. Limit which repository, branch, or other trusted subject may exchange credentials, rather than granting every identity assertion the same role. An executing GKE workload uses the cluster's workload identity mechanism. Employees who come from an external identity provider instead use Workforce Identity Federation. Choosing the wrong federation type creates avoidable human or machine account workarounds.

When impersonation is required, identify who may mint credentials, which account they may impersonate, and what that account can access. Distinguish attaching a service account from minting credentials for it. Avoid recording tokens or static keys in the evidence packet; keep principal and audience identifiers and sanitized outcomes instead. In this offline lab, use the manifest to record the expected outcome for an authenticated caller with the invocation grant, an unauthenticated caller, and an authenticated caller without the grant. The validator checks bindings; it does not send requests.

## Interactive Lab

```figure
google-45-iam
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Write an IAM grant manifest for the policy retrieval tool. Use `service/policy-retrieval` and `bucket/policy-corpus` as the grant targets. Explain why the agent can invoke the tool without being able to read the corpus bucket directly. Then add a broad inherited Editor grant in the fixture, and document which ancestor needs the correction.

## Shipped Artifact

Use [`outputs/iam.json`](../outputs/iam.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/45-iam-and-workload-identity
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your iam evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/iam/docs/overview)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
