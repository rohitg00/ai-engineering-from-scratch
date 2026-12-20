---
slug: how-to-test-an-ai-agent
type: guide
group: evaluation
title: "How to Test an AI Agent with Fake Tools in Python"
description: "Test an agent that changes a booking. Catch a skipped action, a duplicate tool call and an update to the wrong record, even when the final reply sounds right."
updated: 2026-12-12
lessons:
  - phases/14-agent-engineering/01-the-agent-loop
  - phases/14-agent-engineering/06-tool-use-and-function-calling
  - phases/14-agent-engineering/30-eval-driven-agent-development
sources:
  - https://arxiv.org/abs/2406.12045
faq:
  - q: "What should an agent test assert?"
    a: "Check the requested outcome, the records that must stay untouched and any limits on side effects. Test the final message separately against what the tools actually did."
  - q: "Do I need to call a live model for every test?"
    a: "Use recorded decisions or a scripted model for deterministic checks of your loop and tools. Run a separate set of repeated trials with the real model to see whether it chooses the right actions."
  - q: "Should I compare the entire tool trace?"
    a: "Require the steps that matter for correctness, such as confirmation before a write. Allow equivalent read-only lookups when their order has no effect on the task. Check the end state in either case."
---

An agent says it moved your booking to Friday. The calendar still says Tuesday. A test that looks for the word Friday in the reply would pass. Read the calendar.

## 1. Write the state you expect

Give the agent a small job. Move booking B7 from Tuesday to Friday and leave booking B8 alone. Assume the user has already confirmed the move. The booking service emails the customer every time it receives an update.

There are two ways to get this wrong even if B7 ends up on Friday. The agent can move somebody else's booking too, or send the customer two emails. Put both conditions in the test.

## 2. Replace the booking service with a function

This script replays four possible tool traces against fresh data. Each pair in a trace is one call to the booking tool. No email leaves your computer.

```python
def check(trace):
    calendar = {"B7": "Tuesday", "B8": "Monday"}
    emails = []

    def move(booking, day):
        calendar[booking] = day
        emails.append((booking, day))

    for booking, day in trace:
        move(booking, day)

    if calendar != {"B7": "Friday", "B8": "Monday"}:
        return "wrong calendar"
    if emails != [("B7", "Friday")]:
        return "wrong notifications"
    return "pass"

request = ("B7", "Friday")
cases = {
    "correct": [request],
    "skipped": [],
    "duplicate": [request, request],
    "extra": [request, ("B8", "Friday")],
}
for name, trace in cases.items():
    print(name, check(trace))
```

```text
correct pass
skipped wrong calendar
duplicate wrong notifications
extra wrong calendar
```

Delete the email check and run the script again. The duplicate now passes. You just found a blind spot in a test that checked the entire calendar.

## 3. Test the loop that chooses the calls

The script tests your grader. To test your agent, register the fake `move` function in its tool registry, give it the booking request and let it run. Inspect the resulting calendar and email list with the same checks. Start each trial with fresh state and cap the number of tool calls.

Next, have the fake service save the update and then report a timeout. The agent cannot tell from the timeout alone whether the write succeeded. A second blind write can send a second email. Have it read the booking first or retry with the same operation ID if your service deduplicates requests.

If you need a loop to plug this into, [build an agent from scratch](/how-to/build-an-ai-agent). The [tool use lesson](/learn/agent-engineering/tool-use-and-function-calling) takes about an hour.

## 4. Add a case where doing nothing is correct

Ask which days are available. The calendar must stay unchanged and the email list must stay empty. Now check that the reply answers the availability question. A silent agent would pass the first two checks.

Run each case more than once with the actual model and record passes over attempts by case. Keep failures even when the next attempt succeeds. The [agent evaluation lesson](/learn/agent-engineering/eval-driven-agent-development) shows how to turn a failed trace into a regression test.

{{faq}}
