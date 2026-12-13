# Shared Responsibility

> Moving to a managed service changes the boundary, not the need for controls.

**Type:** Build
**Languages:** Python
**Prerequisites:** 02 Accounts and Regions, 03 IAM and Temporary Credentials
**Time:** ~35 minutes

## Learning Objectives

- Separate security of the cloud from security in the cloud
- Identify service-specific handoffs
- Assign a control owner and verification evidence
- Keep data and permissions on the customer side of the review

## Build the Decision

A review team migrates a batch job from an EC2 instance to a function. One member removes every security control from their checklist because the function is managed. Another insists that the team still needs to patch the guest operating system. Both miss the key question: which layer is exposed to the customer now, and which controls must the team still configure and verify?

### Identify the layer before assigning the owner

Under the [AWS shared responsibility model](https://aws.amazon.com/compliance/shared-responsibility-model/), AWS operates the cloud infrastructure, while the customer is responsible for security in the cloud. The split depends on services, integrations, configuration, and the workload. AWS's responsibility for physical facilities does not depend on whether a customer uses EC2 or Lambda. But how the customer handles operating system and runtime maintenance depends on the service and deployment.

For an EC2 workload, the guest operating system is a customer responsibility. In the Lambda example, the guest operating system is not exposed to the customer to patch as if it were an EC2 host. This does not make the application dependency lifecycle AWS's responsibility. Customers still own the deployed code, dependency choices, runtime or base image choices that the deployment exposes, roles, and data. Check the service's current runtime and deployment documentation for the exact division.

### A boundary is not a checklist

Take data classification. A team can use a managed service but still send the wrong data, authorize too many consumers, or misclassify log records. The customer decides which records can be processed and who can see them. A classification decision should produce both a policy and evidence such as an input schema review or a test of a restricted access path.

Role configuration is another customer-controlled decision. The provider may operate the underlying IAM service, but the workload owner still decides and demonstrates its access constraints. Document the customer control owner, not merely the component used to implement the control. For some controls the evidence is a provider assurance record; for others it is the customer's own test or configuration review. Keeping those separate lets an auditor see when a claim about one layer is mistakenly being used to excuse another.

### Be explicit about unknowns

The lab classifies just four controls. Unmodeled controls are deliberately not assigned a default owner. “Review control scope” indicates unresolved work. Check the exact service and use case, decide which part of a control is shared, and split it into smaller claims if needed. For example, “encryption” includes implementation, configuration, key access, and monitoring. A single owner on a line with no evidence is unlikely to explain all four.

The local scenario is an aid to reading the shared responsibility model. It is not a compliance opinion or a statement about any particular cloud account.

## Interactive Lab

```figure
aws-09-shared-responsibility
```

Contrast guest operating system patching on EC2 and Lambda, then select data classification. For each, say whether changing the compute service changed the answer. These outcomes come from local scenarios and do not depend on an AWS account.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

Try `role configuration` on both services. Add an unknown control such as `release readiness` and inspect the uncertainty response. Then use the worksheet to split that broad control into two specific responsibilities.

Keep your experiments local. Before running your own scenario, put the input and the output you expect in your notes. If you see a different result, point to the exact condition that explains it before changing any implementation. This helps distinguish a missing case from a design choice you simply weren't expecting.

## Shipped Artifact

Copy the [responsibility-matrix template](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/09-shared-responsibility/outputs/responsibility-matrix.md) to `learning-artifacts/aws/` and fill it out using a new synthetic scenario.

- Workload and service boundary
- Customer control, named owner, and observed evidence
- Provider control and official source or assurance record
- Unknown or shared control, with a follow-up owner

Give the completed note to another learner and ask them to reproduce one decision without your help. Add any assumptions they could not recover from the note. Be specific about what your evidence shows and what it does not. Keep the checked-in artifact untouched and do not include real credentials, identifiers, or private data.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The demo prints `EC2 customer` and `Lambda not exposed to customer` for guest operating system patches. Changing compute does not move data classification to the provider, and unknowns require explicit review. Restore the shipped fixture if needed and rerun the demo. Complete the quiz, then document one difficult distinction in your own words. Use your negative case to show what would happen if you applied the opposite decision.

## Capstone Connection

Attach a responsibility matrix to the capstone. Assign each control at the layer where it can be tested and distinguish customer evidence from provider claims. If you later translate the scenario to a live design, confirm current AWS documentation, approve that work separately, and budget the execution and teardown first.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
