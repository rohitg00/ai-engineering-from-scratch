# Implement Networking and Review Infrastructure as Code

> Trace routes and trust boundaries before applying a network plan.

**Type:** Build
**Languages:** Python
**Prerequisites:** [40](../../40-projects-billing-and-quotas/docs/en.md)
**Time:** ~55 minutes

## Learning Objectives

- Plan non-overlapping subnets in custom VPCs
- Compare Shared VPC, peering, VPN, and Interconnect
- Scope firewalls and select load balancer reach and network tier
- Review a Terraform or AI-generated change plan before applying it

## The Concept

Trace calls from an internal agent to the embedding endpoint, the retrieval service, and its document store. Private reachability does not authorize the caller; keep a separate IAM check at the service. Reserve subnet space for a worker pool before applying its Terraform plan.

Google Cloud VPC networks are global; subnets are regional. Shared VPC centralizes networking in a host project while service projects use its subnets. VPC Network Peering connects eligible non-overlapping networks and is not transitive. Use Cloud VPN for IPsec connectivity or Cloud Interconnect for dedicated or partner-provisioned connectivity with suitable redundancy. Cloud NAT provides outbound connectivity for supported resources without external IPv4 addresses; it does not create an inbound path.

Specify firewall source, destination, direction, protocol, port, and target; use supported secure Tags or service account targeting according to policy type. Select an internal versus external load balancer first, then decide reach, protocol, and Network Service Tier support. Premium Tier uses Google's backbone for more of the path; Standard Tier is regional for supported external products.

Use Terraform or Fabric FAST for repeatable deployments, Config Connector to reconcile Google resources from Kubernetes, and Helm for Kubernetes releases. Review any Gemini CLI, Antigravity, Cloud Assist, or Application Design Center proposal as code: inspect the planned diff, verify target project and policy, and get approval before applying destructive changes.

## Follow one request across boundaries

An operations workstation requests a private service name. First confirm the client uses a resolver allowed to see the private DNS zone. Next confirm the name returns the intended internal address. Then trace the route to the serving network and inspect the rule that targets the backend on the chosen port. A private DNS record is not a firewall rule, and a firewall allow rule is not a route. If the request never reaches the backend, locating the first missing link is safer than opening additional ports.

### Pick a connectivity model from ownership

Suppose multiple teams want a common address plan, but only the network team can administer subnets. Shared VPC separates those duties. If two independently owned networks need a direct private connection, review address overlap and whether VPC Network Peering can meet the topology. If an on-premises office is the endpoint, compare VPN and Interconnect based on encryption requirements, throughput, redundancy, and procurement constraints. Draw the route for both directions and check what prefixes can be exchanged. In particular, a third VPC does not inherit later peering relationships just because an intermediate VPC can reach it.

For a privately addressed backend that must download updates, trace the outbound path separately. Cloud NAT can provide that outbound path for supported resources without accepting unsolicited inbound connections. If the backend serves employees through a private Load Balancer, clients need a route and appropriate reach to that frontend, not a public address on every VM. Document who owns DNS, address allocation, frontend access, and backend firewall changes.

### Review a change like an operator

Run a plan in the intended project and workspace. Read adds, updates, replacements, and deletions separately. A replacement can remove a named resource or cause an address change even when the summarized intent says only to add capacity. Ask how that change affects a stable DNS record or a downstream service. Validate generated suggestions against a known desired state, rather than trusting the generated explanation. Keep the reviewed plan with the approval and ensure the apply uses the reviewed change.

If a reviewer finds CIDR overlap, use the reserved address plan and propose a disjoint range. After apply, verify which resources actually changed and run focused connectivity checks from an approved source and a source that should fail. Retain those checks in the release record. They distinguish successful provisioning from accidental overexposure.

## Interactive Lab

```figure
google-43-network-plan
```

Move the stage control from left to right. At each stop, identify what evidence you would show before moving on.

## Practice Lab

Propose a subnet for embedding workers that overlaps the existing serving subnet. Inspect the rejection and choose a free block. Document how to distinguish an endpoint DNS failure from successful connection followed by an IAM denial. Compare the approved plan with an unreviewed plan that deletes an existing subnet.

## Shipped Artifact

Use [`outputs/network-plan.json`](../outputs/network-plan.json) as a starting point. Keep your changes in a separate JSON file so you can compare your plan with the reference.

## Verify It

From the repository root:

```bash
cd certifications/google/lessons/43-networking-and-infrastructure-as-code
python3 code/main.py
python3 -m unittest discover -s code/tests -v
```

Pass a path to your own JSON plan as the first argument to `code/main.py`. It prints each blocking issue and exits nonzero if the plan fails. The lab uses only local data and needs no Google credentials.

## Capstone Connection

Carry your network plan evidence into the [Cloud Run MCP capstone](../../46-cloud-run-mcp-service-capstone/docs/en.md); a passing isolated check is not by itself a release approval.

## Official Sources

- [Google Cloud Associate Cloud Engineer standard exam guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)
- [Google Cloud documentation](https://cloud.google.com/vpc/docs/vpc)

This is an independent community curriculum. It is not affiliated with, endorsed by, sponsored by, or authorized by Google.
