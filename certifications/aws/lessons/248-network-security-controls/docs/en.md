# Network Security Controls

> Security groups remember connections and network ACLs do not; most network troubleshooting starts there.

**Type:** Build
**Languages:** Python
**Prerequisites:** 245 Edge Protection and AWS WAF
**Time:** ~45 minutes

## Learning Objectives

- Evaluate network ACL entries in rule number order with an implicit deny
- Explain why stateless network ACLs need rules for ephemeral return ports
- Reference security groups as sources to build tiered access
- Detect segmentation violations against an allowed flow list
- Choose hybrid connectivity and inspection controls for a requirement

## Build the Decision

Trace a retrieval client connecting to an isolated inference endpoint. Mark request and return ports separately for any stateless network ACL, then explain why the same responses do not require a mirrored rule for the stateful security group.

A team moves a inference API tier into a subnet with a custom network ACL. They allow inbound 443 and outbound 443 and expect HTTPS to work. Clients time out. The security group is fine. The problem is the response: it leaves the server toward the client's ephemeral port, such as 50123, and the outbound ACL allows only 443. SCS-C03 Task 3.3 asks you to design and troubleshoot network security controls. Most failures in this task come from mixing up stateful and stateless behavior.

### Security groups are stateful

[Security groups](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-security-groups.html) contain allow rules only and track connections, so response traffic for an allowed request is permitted automatically. A rule can reference another security group as its source, which lets you say "the database accepts 5432 only from the app tier" without listing IP addresses. The lab's `security_group_allows` checks port and source group.

### Network ACLs are stateless and ordered

[Network ACLs](https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html) apply at the subnet boundary and contain numbered allow and deny entries. They are evaluated in order starting with the lowest number, and the first matching entry decides; if nothing matches, the final default entry denies. Because they are stateless, return traffic needs its own rule. For a server answering clients, the outbound ACL must allow the ephemeral port range the clients use. The lab's `inbound_flow` checks the inbound ACL, then the security group, then the outbound ACL for the client port, and reports the first block.

A deny entry with a lower number overrides a later allow. That makes network ACLs useful for blocking a specific address range quickly, as lesson 244 used for containment, but a poor place for fine-grained application rules.

### Segment by tier

Write the allowed flows as pairs, such as web to app and app to database, and compare actual flows against them. The lab's `segment_violations` lists flows that are not allowed, like web directly to database. Use isolated subnets without internet routes for data tiers, security group references for east-west rules, and [AWS Network Firewall](https://docs.aws.amazon.com/network-firewall/latest/developerguide/what-is-aws-network-firewall.html) when you need stateful inspection, domain filtering, or intrusion prevention for north-south or inter-VPC traffic.

### Connect hybrid networks deliberately

AWS Site-to-Site VPN provides IPsec-encrypted tunnels over the internet. AWS Direct Connect provides a private connection; it is not encrypted by default, so add MACsec on supported connections or run a VPN over it when encryption is required. AWS Verified Access gives users access to applications without a network-level VPN by evaluating identity and device posture for each request.

### Find unnecessary access

Network Access Analyzer finds network paths that match a scope you define, such as any path from the internet to a database subnet. Amazon Inspector reports network reachability for EC2. Run them after changes, and treat any unexpected path as a finding.

## Interactive Lab

```figure
aws-248-network-security-controls
```

Pick each flow and predict which control blocks it, or whether it succeeds, before reading the result. Compare the missing ephemeral port rule, a security group that references the wrong source, and a working path. The flows are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo first reports the blocked response, then allows the flow after an outbound entry for ports 1024 to 65535 is added, and finally lists the web to database violation. Add a deny entry numbered 90 for port 443 to the inbound ACL and predict the result. Then change the security group source to `web-sg` and rerun.

Write down which control you would change to stop the web to database flow and why it is the right layer.

## Shipped Artifact

Copy the [network flow review](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/248-network-security-controls/outputs/network-flow-review.md) to `learning-artifacts/aws/` and complete it.

- Each required flow with its decision at every layer
- A segmentation table for your tiers
- Your hybrid link choice and encryption
- One unnecessary path you found and how you fixed it

Use synthetic CIDRs and group names. Keep the checked-in review unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check rule-number order, the implicit deny, security group source matching, the ephemeral return failure, a working path, and segmentation violations. Add a test where the inbound ACL denies a port that the security group allows.

## Capstone Connection

The capstone's infrastructure section includes a network flow review. Show the layers for each required flow, the segmentation table, and the analyzer path you closed.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
