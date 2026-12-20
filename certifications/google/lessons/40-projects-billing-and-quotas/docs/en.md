# Set Up Projects, Billing, and Quotas

> Make a new project deployable without turning a budget alert into a spending guarantee.

**Type:** Build
**Languages:** Python
**Prerequisites:** None
**Time:** ~55 minutes

## Learning Objectives

- Place projects under the correct organization and folder
- Enable the required APIs and check regional availability and quota
- Link an approved billing account and configure budget alerts and exports
- Establish an inventory and an operator identity before rollout

## The Concept

The release team needs a disposable project for a policy-retrieval service. Separate the project that pays for experiments from production, and check that project policy lets you attach the intended runtime identity.

An organization owns folders and projects; policies on ancestors can constrain the projects beneath them. A billing account pays for the project but does not own its resources. Use an approved account, scope the training budget to the lab project, and export billing usage to BigQuery for analysis. A budget sends notifications; it does not stop a service or impose a hard cap.

Before deployment, verify regional support and available quota separately. For example, an enabled Compute Engine API does not imply enough regional CPUs, and a quota increase does not create regional stock. Create a Cloud Asset Inventory baseline and enable the needed Observability services. Give employee groups access through Cloud Identity, or use Workforce Identity Federation for external human identities. Workload identity is for software, not employees.

This fixture represents one organization's policy for a disposable Cloud Run project. Compare requested resources against remaining quota rather than the quota limit alone.

## Walk the project from request to ready

A developer hands you a project ID from an earlier experiment and asks you to reuse it for a class. The ID is not evidence of ownership or placement. Verify the project number and folder with the project inventory, then check effective organization policies and its billing association. A central folder policy may prohibit behavior that another project permits even if both use the same billing account. In a standalone organization, work through that organization's approved identity and billing controls rather than copying a corporate policy layout that does not exist there.

### Draw the responsibility boundary

Start a readiness note with four owners: the requester, the folder or organization administrator, the billing administrator, and the deployment operator. Those may be different people. For example, the ability to change the application's runtime configuration does not make someone the owner of the payment account. Ask the billing owner to confirm the intended link and the operator to confirm the active project before creating anything. Use a role at the narrowest scope and avoid making new learners project Owners just to work around unclear responsibilities.

Choose the required APIs from the intended resources, not from a previous project's long enabled-service list. In our lab the application needs Cloud Run and its image registry. Add dependencies deliberately, then check available regions for both the workload and its supporting systems. Track quotas for the exact project and location where they apply; record used capacity alongside the maximum. If headroom is insufficient, reduce the request, request an increase, or evaluate a supported alternative location and its data requirements.

### Read the signals after launch

A threshold alert, its notification destination, and the billing export are three distinct checks. Test that a person or automation actually receives the notification. In the export, filter by project and SKU before guessing which resource caused a spike. Costs can arrive after usage and projected charges can change later; neither source proves that deletion has completed. Reconcile the actual cloud inventory separately.

If the class ends early, use the lab resource inventory to remove owned resources and then confirm the remainder. Keep useful evidence, not open projects, by default. Your handoff should name the person responsible for any remaining charge. That accountability matters even for a service configured to scale to zero: container images, logs, and other dependencies can remain billable when no container is running.

## Interactive Lab

```figure
google-40-project-setup
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Stage the retrieval service in a second project. For a proposed self-hosted model variant, look up regional GPU quota for the chosen family and estimate allocated GPU-hours × hourly rate, including idle time. Treat quota, hardware availability, and budget approval as separate checks; keep the CPU-only rehearsal free of accelerator requirements. Set the regional quota below current usage plus the new request, record the blocked check, then revise the request without removing the billing or inventory controls.

## Shipped Artifact

Use [`outputs/project-setup.json`](../outputs/project-setup.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/40-projects-billing-and-quotas
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your project setup evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/billing/docs/how-to/budgets)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
