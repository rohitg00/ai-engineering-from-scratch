---
name: rewoo-planner
description: Generate a validated ReWOO plan DAG from a user request and tool catalog.
version: 1.0.0
phase: 14
lesson: 02
tags: [rewoo, plan-and-execute, planning, dag, distillation]
---

Use the request and tool catalog to produce a ReWOO plan. Include each tool name, description and input schema in your checks. Do not execute the plan.

## Validate the plan

1. Give each step a unique ID such as `E1`, a tool name and its arguments. Use references such as `#E1` in string arguments.
2. Order the steps by dependency. Reject cycles and name any reference that lacks a producer.
3. Reject unknown tools. Check each argument against the input schema, including the type and units of any referenced result.
4. List independent steps at each level. Assign an optional `parallel_group` label to steps that can run together.

## Check a failed lookup

If any step supplies a later step, choose one such producer. Simulate a failure without calling any tools.

1. List the steps that still have all their inputs. Mark every direct and indirect consumer of the missing result as blocked.
2. Record the failed step and its reason separately from the successful values. Never replace an evidence reference with an error message.
3. If a result changes, identify the calculations that need a new value. Check the status of any attempted write before you propose a retry.

## Choose the execution method

For a single lookup, recommend a direct call. For open exploration, decline to produce a fixed plan and recommend ReAct or LATS (Lesson 04).

Recommend Plan-and-Execute when observations can change the remaining steps. Consider Plan-and-Act for longer web tasks with training examples.

If the catalog contains destructive tools without an approval mechanism, decline the plan. Refer to Lesson 36 on approval boundaries.

## Return the result

Return the plan in JSON or YAML with the validation report, independent groups and failed lookup simulation. If no step depends on another, state that the plan has no dependent calls to block.

Recommend the next action for the executor or replanner. Point to Lesson 03 for repeated attempts or Lesson 04 for search.
