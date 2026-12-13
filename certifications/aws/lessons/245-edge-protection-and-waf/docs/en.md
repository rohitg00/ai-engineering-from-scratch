# Edge Protection and AWS WAF

> A web ACL is an ordered program: the first terminating match wins, and a protected edge is useless if the origin is open.

**Type:** Build
**Languages:** Python
**Prerequisites:** 240 SCS-C03 Blueprint and Study Plan
**Time:** ~45 minutes

## Learning Objectives

- Evaluate AWS WAF rules in priority order with terminating and counting actions
- Choose a default action for a web ACL from the threat model
- Use rate-based rules against request floods from single sources
- Close origin bypasses for S3 and load balancer origins behind CloudFront
- Decide when Shield Advanced is worth its cost over Shield Standard

## Build the Decision

Put rate controls in front of the draft API, where bursts also spend inference tokens. Verify the intended priority of partner and rate rules, and test that the origin cannot be used to bypass the approved edge path. Use application quotas for tenant-specific cost controls rather than treating WAF as a billing cap.

A team puts an application behind Amazon CloudFront and attaches an AWS WAF web ACL. A partner IP set is allowed at priority 20 and a rate-based block is at priority 10. During an incident, the partner's address floods the draft endpoint. The team expects the partner allow to win, but the rate rule blocks first. Meanwhile an attacker skips CloudFront entirely and sends requests directly to the load balancer's DNS name, where no web ACL applies. SCS-C03 Task 3.1 asks you to design, implement, and troubleshoot security controls for network edge services. Both failures are edge design mistakes.

### Rules run in priority order

[AWS WAF](https://docs.aws.amazon.com/waf/latest/developerguide/what-is-aws-waf.html) evaluates the rules in a web ACL in order of priority, starting with the lowest number. When a rule matches with a terminating action, such as Allow or Block, evaluation stops and that action applies. A Count action records the match and evaluation continues. CAPTCHA and Challenge actions ask the client for proof before letting the request through. In the lab, a request without a valid token stops at that rule, and a request with a valid token continues as if the rule only counted. If no rule terminates, the web ACL's default action applies.

The lab's `evaluate` follows this logic with four synthetic match kinds: IP set, path prefix, rate counter, and header check. It returns the terminating rule and the rules that only counted. Counting is how you test a new rule safely: deploy it in Count, review what it would have matched, then switch it to Block.

### Pick the default deliberately

A public application usually uses a default action of Allow with Block rules for known bad patterns, often from AWS Managed Rules. An internal or partner-only API may use a default of Block with Allow rules for known sources. Write the reason for the default down; a reviewer should be able to predict what an unmatched request gets.

### Rate-based rules

A rate-based rule counts requests per aggregation key, such as source IP, over a time window and acts when the count exceeds a limit. It slows floods from a small number of sources. It is not a full DDoS defense: volumetric network attacks are handled by AWS Shield. [Shield Standard](https://docs.aws.amazon.com/waf/latest/developerguide/shield-chapter.html) is automatic for all AWS customers at no extra charge. Shield Advanced adds protections for specific resources, access to the Shield Response Team, and cost protection for scaling during attacks. Choose Advanced when an outage or scaling bill from an attack would cost more than the subscription.

### Close the origin

Edge controls only apply to traffic that passes through the edge. For an S3 origin, use CloudFront [origin access control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html) and a bucket policy that allows only the distribution, so the bucket is not read directly. Turning on origin access control does not remove public access that the bucket policy still grants, so the lab checks both. For an Application Load Balancer origin, restrict its security group to the CloudFront origin-facing managed prefix list and have CloudFront add a custom header that the load balancer or its web ACL checks. The prefix list alone is not enough, because any CloudFront distribution uses those addresses. The lab's `origin_exposure` returns the gaps for each origin type.

The SCS-C03 guide also names CloudFront security headers, CORS configuration, and AWS IoT policies in this task. Treat them the same way: name the request they allow or block and test both cases.

## Interactive Lab

```figure
aws-245-edge-protection-and-waf
```

Pick each request and predict which rule decides it before reading the result. Compare a partner request under the rate limit, the same request over it, and a request that only matches a Count rule. The web ACL is synthetic.

## Practice Lab

From this lesson directory, run the demo:

```bash
python3 code/main.py
```

The demo shows the partner flood blocked by the rate rule, with the admin path counted along the way. Move the partner allow to priority 1 and predict the new result before rerunning. Priorities must be unique, so `evaluate` rejects a web ACL where two rules share one, as AWS WAF does. Then decide which order you would actually ship for the draft API and whether approved partners should be exempt from the rate rule. Finally, add `secret_header_checked=True` to the load balancer origin and confirm that `origin_exposure` returns no gaps.

## Shipped Artifact

Copy the [web ACL review](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/245-edge-protection-and-waf/outputs/web-acl-review.md) to `learning-artifacts/aws/` and complete it.

- Each rule with priority, match, action, a test request, and the expected result
- The default action and its reason
- Origin protection status for each origin type
- Your Shield choice and reason

Keep IP addresses in documentation ranges such as `198.51.100.0/24`. Keep the checked-in review unchanged.

## Verify It

```bash
python3 -m unittest discover -s code/tests -v
```

The tests check priority order, that Count does not stop evaluation, the default action, the origin header rule, an S3 origin without origin access control, and a fully protected load balancer origin. Add a test where two terminating rules match and confirm the lower number wins.

## Capstone Connection

The capstone's infrastructure section includes an edge review. Use this artifact to show the web ACL order, how you tested each rule in Count first, and how the origin is closed to direct access.

This independent community curriculum is not affiliated with, endorsed by, sponsored by, or authorized by AWS.
