# Optional AWS sandbox runbook

Start with the [offline deployment](../docs/en.md#deploy-the-local-mcp-service).
The steps below can incur charges, are not required for the course, and were
not exercised against a live AWS account. Use an approved disposable sandbox
and a same-account caller. Do not use production credentials, identifiers,
objects, or traffic. If you cannot confirm pricing, caller isolation, and
cleanup ownership, stop after the local probe.

## Before deployment

- Record account alias, Region, deployer, test caller, expiration, and
  maximum estimated spend. Estimate invocations, duration, CloudWatch logs and
  alarms, and any SNS notification costs with current AWS pricing.
- Create or use an approved AWS Budget scoped to the lab's account and
  activated cost allocation tags where available. Set a low actual-cost
  notification and confirm the recipient if confirmation is required.
  Billing data and tags can lag. Use a fixed number of test requests, a short
  runtime timeout, and a timed cleanup appointment independently of the alert.
- Keep an inventory of every resource the lab owns. Do not remove shared roles,
  notification topics, budgets, or logs.

## Deploy and authorize

1. In Lambda, create a zip-based function using a supported Python runtime.
   Zip only [service.py](../code/service.py) at the archive root. Upload it
   and set the handler to `service.lambda_handler`. Use synthetic data only.
   Set a short timeout and bounded reserved concurrency. No VPC, database,
   wildcard application permissions, or AWS SDK calls are required.
2. Use a dedicated execution role trusting `lambda.amazonaws.com`. Pre-create
   its CloudWatch log group with a short retention period. Restrict the
   execution role to `logs:CreateLogStream` and `logs:PutLogEvents` for
   streams in that group; do not grant AWS administrative APIs.
3. Configure a [function URL with AWS_IAM](https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html),
   not `NONE`. Grant the test caller `lambda:InvokeFunctionUrl` scoped to
   the exact function and conditioned on `lambda:FunctionUrlAuthType` equal to
   `AWS_IAM`. Separately grant `lambda:InvokeFunction` on that function
   with `lambda:InvokedViaFunctionUrl` true. Review any generated function
   resource policy for unintended grants. A function URL is publicly routable;
   the IAM gate, not address obscurity, protects invocation.
4. Use an approved [SigV4 signer](https://docs.aws.amazon.com/lambda/latest/dg/urls-invocation.html)
   to send the same JSON RPC exchange as [the local probe](../code/probe.py)
   to `https://<function-url>/mcp`. Sign for Lambda in the function's Region,
   using temporary credentials from the dedicated caller. Sign each request
   after setting its final body and headers. Do not record authorization
   headers, session tokens, signed requests, or real endpoint identifiers in
   public evidence. A generic OAuth-only MCP client cannot invoke this URL
   without a signing client or adapter.

## Observe and verify

- Run signed initialization, notification, tool discovery and a `retrieve_context`
  call with `{"query":"restore index snapshot"}`; record status codes and the
  `rollback` source passage. Check that `{"query":"volcano"}` returns no matching
  context. Send an unsigned request and
  verify IAM rejects it; confirm it never appears as a successful tool call.
- In CloudWatch, observe `Invocations`, `Duration`, `Errors`, and
  `Throttles` for the scoped function. Create a scoped alarm on Lambda
  `Errors` and check its notification route to the approved recipient,
  for example using a controlled CloudWatch alarm-state test. A structured
  MCP rejection is not a Lambda runtime error; if the workload later needs
  monitoring for rejected tool inputs, add a distinct bounded metric without
  logging tool arguments.
- Confirm the budget amount, scope and notification configuration. Do not
  generate extra charge just to force a notification. Note the difference
  between a configured budget and one with an observed alert delivery.

## Remove and reconcile

1. Delete the function URL and its dedicated invocation grants, then delete
   the function. Remove only lab-owned roles and inline policies, log group,
   alarm, optional SNS topic and subscriptions, and budget if owned.
2. Re-list resources in the correct account and Region using the lab
   inventory, including IAM and Budgets at their appropriate scopes. Check
   that the function and URL are absent, not just that an unauthorized
   request fails. Record timestamps and intentional shared-resource
   exceptions. Do not confuse requesting deletion with confirmed absence.
3. Recheck billing after the expected reporting delay. A later charge can
   belong to work done before teardown; distinguish it from newly accumulating
   usage by time and service.
