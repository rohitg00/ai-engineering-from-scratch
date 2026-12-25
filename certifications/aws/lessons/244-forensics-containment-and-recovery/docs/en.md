# Forensics, Containment, and Recovery

> Preserve first, contain second, and know which controls stop a connection that is already open.

**Type:** Build
**Languages:** Python
**Prerequisites:** 243 Incident Response Readiness
**Time:** ~45 minutes

## Learning Objectives

- Order response actions so evidence is preserved before it can be lost
- Predict how security groups and network ACLs affect existing connections
- Revoke active role sessions issued before a point in time
- Separate containment, eradication, and recovery steps
- Record root cause in terms of a control that would have prevented the event

## Build the Decision

Practice containment for a compromised self-hosted inference worker without taking down every replica. Remove the worker from serving, retain evidence per your policy, rotate exposed credentials, and restore one clean replica from a known model and image digest. Verify synthetic requests rather than only observing healthy instances.

A GuardDuty finding reports that an EC2 inference instance is communicating with a known command-and-control host. The engineer on call replaces the instance's security group with an empty one, then terminates the instance to be safe. The attacker's existing session kept working for minutes after the security group change, and terminating the instance destroyed its memory and the root volume. SCS-C03 Task 2.2 asks you to respond to security events: capture artifacts, contain, eradicate, recover, and find the root cause. The order matters as much as the actions.

### Preserve before you change state

Volatile evidence, such as memory and running processes, disappears when an instance stops. Tag the instance to mark it as under investigation and to prevent automation from replacing it. Capture memory if your tooling supports it, then create EBS snapshots of the attached volumes. Collect relevant CloudTrail, VPC Flow Logs, and DNS logs for the time window. The SCS-C03 guide names the Automated Forensics Orchestrator for Amazon EC2 solution as one way to automate this collection. Store evidence in a separate forensics account with restricted access and record who handled each artifact.

The lab's `order_violations` checks a plan against the phase order preserve, contain, eradicate, recover, review. It also flags destructive steps like terminating an instance or deleting volumes, because they destroy evidence.

### Contain with the right control

Security groups are stateful and track connections. AWS documents that when you change a security group rule, its [tracked connections](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/security-group-connection-tracking.html) are not immediately interrupted; packets continue until the connection times out. Untracked flows, which occur when rules allow all traffic in both directions, are interrupted immediately. Network ACLs are stateless, so adding a deny entry in either direction breaks existing connections in that subnet. That is why many runbooks apply an isolation security group to stop new flows and add a network ACL deny to cut existing ones, accepting that the ACL affects the whole subnet.

The lab's `isolation_effect` encodes these three outcomes. The fixture is a simplification: it does not model connection timeouts or the automatically tracked connection types listed in the documentation.

### Revoke credentials

If an instance role's temporary credentials may have been taken, removing the instance does not invalidate them. IAM lets you [revoke active sessions](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_revoke-sessions.html) for a role; this attaches a policy that denies all actions to credentials issued before a chosen time. New sessions created after that time continue to work, so legitimate workloads recover by requesting new credentials. The lab's `session_still_valid` shows the boundary. For leaked IAM user access keys, deactivate and then delete the key after confirming nothing legitimate uses it.

### Eradicate, recover, and review

Eradication removes the cause: rotate exposed credentials, remove persistence such as unexpected IAM users or roles, and patch the vulnerability. Recovery rebuilds from a known-good hardened image instead of cleaning the compromised instance. Review the root cause as a missing or failed control, such as "IMDSv1 allowed credential theft through a server-side request forgery," and add the control to your deployment checks. Amazon Detective and log correlation in Athena or Security Lake help validate the timeline.

## Interactive Lab

```figure
aws-244-forensics-containment-and-recovery
```

Pick each containment choice and predict what happens to an attacker's established connection before reading the result. Compare an isolation security group, a network ACL deny, and both together. The scenarios are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo reports two problems with the engineer's plan: a snapshot after isolation and a terminated instance. Rewrite the plan in a correct order and rerun until `order_violations` returns an empty list. Then call `isolation_effect` with `connection_tracked=False` and explain why the result differs.

Write down the exact time you would pass as the revocation boundary for a role, and why it must be after the compromised credentials were issued, normally the time you revoke. Then confirm that the old session fails and a newly issued session works.

## Shipped Artifact

Copy the [containment plan](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/244-forensics-containment-and-recovery/outputs/containment-plan.md) to `learning-artifacts/aws/` and complete it for a synthetic incident.

- Ordered actions with phases and evidence
- The isolation method and its effect on tracked connections
- The session revocation time and credential rotation steps
- The root cause stated as a control

Use synthetic instance IDs and times. Keep the checked-in plan unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check a correct plan, a preserve step after containment, destructive actions, the tracked connection behavior, the network ACL behavior, and the revocation boundary. Add a test for a plan that has recovery before eradication.

## Capstone Connection

The capstone includes one containment plan tied to the runbook from lesson 243. Show the evidence you would preserve and the control you would add after root cause review. Lesson 246 picks up hardened images and IMDSv2 as preventive controls.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
