# Data in Transit and Private Access

> Requiring encryption is a policy you can test, and a private path is only private if the resource refuses every other path.

**Type:** Build
**Languages:** Python
**Prerequisites:** 248 Network Security Controls, 250 Authorization and Policy Evaluation
**Time:** ~40 minutes

## Learning Objectives

- Deny unencrypted requests to S3 with the aws:SecureTransport condition
- Restrict a bucket to requests that arrive through a specific VPC endpoint
- Use VPC endpoint policies to limit which resources a network can reach
- Review load balancer security policies for minimum TLS versions
- Decide where end-to-end encryption to targets is required

## Build the Decision

Keep the policy corpus reachable only over approved paths. Test valid credentials from outside the required S3 endpoint and test non-TLS access separately. A private route to Bedrock or S3 does not replace permissions on model invocation or objects.

A data platform stores approved policy documents in S3. The requirement says "encrypted in transit and reachable only from the analytics VPC." Today, a client can still use HTTP, and the bucket accepts requests from anywhere with valid credentials. An analyst with valid credentials on a home laptop can download reports. SCS-C03 Task 5.1 asks you to design and implement controls for data in transit. The controls are conditions that a request either meets or fails.

### Require TLS with a condition

AWS recommends denying requests that do not use TLS by adding a bucket policy statement that denies all S3 actions when `aws:SecureTransport` is false. See the [S3 security best practices](https://docs.aws.amazon.com/AmazonS3/latest/userguide/security-best-practices.html). Because it is an explicit deny, it wins over every allow, as lesson 250 showed. You can also require a minimum TLS version with the `s3:TlsVersion` condition key. The lab's `bucket_request` checks transport first.

### Make the private path the only path

A gateway or interface VPC endpoint lets resources in a VPC reach S3 without the internet. The endpoint alone does not stop other paths. Add a bucket policy deny for requests where `aws:SourceVpce` is not your endpoint, so the bucket refuses the analyst's laptop even with valid credentials. Be careful to exempt the administration roles you need, or you can lock yourself out of the bucket policy. The lab's `bucket_request` returns the denial for a request without the required endpoint.

### Limit the endpoint too

An [endpoint policy](https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html) controls what can be reached through the endpoint. Without one, a compromised instance in the analytics VPC could copy data to a bucket in an attacker's account through the same endpoint. An endpoint policy that allows only your organization's buckets closes that exfiltration path. The `aws:ResourceOrgID` condition key helps express "only buckets in my organization." The lab's `endpoint_policy_allows` checks a bucket against the allowed list.

### Check TLS at the load balancer

Elastic Load Balancing listeners use security policies that set the allowed TLS protocol versions and ciphers. Choose a policy that meets your minimum, such as TLS 1.2 or later. If the requirement is end-to-end encryption, the listener's target group must also use HTTPS so traffic to targets is encrypted. The lab's `listener_gaps` returns each gap.

### Private access for people and services

AWS PrivateLink exposes a service in one VPC to consumers in another through interface endpoints, without opening the provider's network. AWS Client VPN gives users a TLS-based VPN into a VPC. AWS Verified Access gives users application access without a VPN by checking identity and device posture on each request. Skill 5.1.3 also names inter-node encryption settings for Amazon EMR, Amazon EKS, and SageMaker AI, and Nitro-based instances that encrypt traffic between supported instance types automatically; know that these exist and check the service documentation for the exact conditions.

## Interactive Lab

```figure
aws-251-data-in-transit-and-private-access
```

Pick each request and predict whether the bucket policy allows it before reading the result. Compare an HTTP request, an HTTPS request from outside the endpoint, and an HTTPS request through the endpoint. The requests are synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo denies the request from outside the endpoint, allows the one through it, refuses an outside bucket at the endpoint policy, and lists two load balancer gaps. Change the listener to `TLSv1.2` with an HTTPS target and confirm no gaps remain. Then write the exception you would add to the bucket policy for an administration role, and a test that proves the exception is narrow.

## Shipped Artifact

Copy the [transit encryption review](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/251-data-in-transit-and-private-access/outputs/transit-encryption-review.md) to `learning-artifacts/aws/` and complete it.

- Each data path with its encryption, minimum version, private path, enforcement, and failing test
- The bucket policy conditions you use
- The endpoint policy and the exfiltration case it prevents

Use synthetic endpoint IDs and bucket names. Keep the checked-in review unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check that HTTP is denied first, the wrong endpoint, an allowed request, the endpoint policy, an old TLS version, an HTTP listener, and end-to-end encryption. Add a test for a request with no endpoint when the bucket has no endpoint requirement.

## Capstone Connection

The capstone's data protection section includes this review. Show one denied HTTP request, one denied off-endpoint request, and the endpoint policy that blocks an outside bucket.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
