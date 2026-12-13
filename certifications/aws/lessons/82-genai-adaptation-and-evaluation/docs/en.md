# GenAI Adaptation and Evaluation

> Fix the observed failure, not the model you happen to have.

**Type:** Build
**Languages:** Python
**Prerequisites:** 81 AI Literacy and Solution Fit
**Time:** ~25 minutes

## Learning Objectives

- Design a prompt contract with clear boundaries.
- Compare retrieval, fine-tuning, and prompt changes.
- Detect context limits and grounding failures.
- Design evaluations for production decisions.

## Classify the failure before changing the system

An internal benefits assistant writes a plausible answer using last year's policy instead of today's. Asking it to “be more accurate” does not give it access to today's policy. First identify whether it received the wrong evidence, could not fit the evidence into its context, ignored clear evidence, or was never told how to handle missing evidence. Each failure has a different remedy. Raising the token budget cannot repair a stale index. Switching to a larger model cannot resolve conflicting source authorities.

A prompt contract identifies the audience, task, accepted sources, output shape, and behavior on ambiguity. For this assistant, give a few short examples showing a correct citation, conflicting policies, and a refusal to answer without current evidence. “Summarize the policy” leaves important ambiguity: whether the policy is authoritative for this location, whether the user wants a rule or a procedure, and how to surface exceptions. Do not ask for hidden reasoning; ask for a short rationale that a reviewer can verify against the cited text.

## Choose the smallest change that works

Retrieval-augmented generation (RAG) finds relevant documents at inference time and passes them to the model as context. Use it when factual answers need current or private approved knowledge and you need an evidence trail. Retrieval can select the wrong version, omit an exception, or expose information to a user who lacks access. Apply access restrictions before context composition and audit source relevance, effective date, and citation alignment. A citation can exist while the claim still contradicts it.

Fine-tuning uses examples to adapt behavior, such as a consistent classification or style where prompting fails across many cases. It requires an evaluation set apart from tuning examples, versioned data, and future maintenance. It does not establish that a model knows a current policy or that it will cite a specific source. Start with prompt changes when instructions are underspecified; compare methods on the same blind holdout rather than celebrating a hand-picked example after each change.

A model's context window is the capacity for text it can consider, measured in tokens rather than words. Budget for system instructions, the current request, retrieved evidence, conversation history, and generated output. A long handbook can crowd out the actual exception. Prioritize relevant, effective, authorized passages; retain qualifiers adjacent to the rule. When required coverage does not fit, retrieve narrower evidence or abstain instead of silently truncating the decisive passage.

## Measure the difference at the right level

Separate retrieval recall (did the relevant passage reach the model?) from answer correctness (did the output apply the passage correctly?) and citation support (does the cited source justify the claim?). Include contradictory policies, unanswerable questions, outdated sources, and minority locales in the test set. Record human agreement on the rubric, adjudicate disagreements, and preserve a manual path for consequential questions. Compare with basic search: a system that produces fluent unsupported prose can be worse than sending a user directly to a well-labeled source.

## Interactive Lab

```figure
aws-82-genai-adaptation-and-evaluation
```

A draft is eligible only if current authorized evidence was found and the evidence plus reserved output fits.

- **Context budget (hundreds of tokens)** (`context`, from 1 to 100).
- **Evidence and reserved output (hundreds of tokens)** (`required`, from 1 to 100).
- **Current authorized source found (0 no, 1 yes)** (`fresh`, from 0 to 1).

Predict the outcome before moving a control. Move one input at a time, then try changing two inputs in opposite directions. Which change affected the decision, and which changed a number without changing the recommendation? Return to the original values to check that the result is reproducible. The boundary in this exercise is a policy assumption for this case, not an AWS rule.

## Practice Lab

From this lesson's `code/` directory, run the fixture against the local model. No credential, cloud account, or network call is needed.

```bash
python3 main.py
```

Simulate a fresh policy amendment that no longer fits together with all retrieved material. Identify which material you can safely omit, and an example of a qualifier you cannot drop.

Record the original fixture and your counterfactual separately instead of overwriting the reference file. List what you held fixed, what you changed, and which stakeholder is best placed to check that assumption. If you recommend proceeding, state how you would detect an unsafe result early and who could stop the trial. If you recommend holding, name the concrete evidence that would let you revisit that decision.

## Shipped Artifact

[`outputs/scenario.json`](https://github.com/rohitg00/ai-engineering-from-scratch/blob/main/certifications/aws/lessons/82-genai-adaptation-and-evaluation/outputs/scenario.json) is the reference input for the exercise. Copy it, change the evidence for your alternate case, then pass the file path to the runner. Your reusable artifact is a short decision note pairing the chosen input values with the resulting recommendation and the evidence still missing.

## Verify It

```bash
python3 -m unittest discover tests -v
```

The supplied cases include a decision boundary. In your own note, compare a case on either side of the boundary; check that your explanation accounts for both outcomes. An eligible draft still needs citation checking for consequential use.

## Capstone Connection

Carry your decision and its trigger for reconsideration into the lesson 89 strategy packet. Keep the input that supports your claim, not just the final recommendation. In the packet, distinguish case data from a policy choice and assign an owner to confirm each one.

[AWS AIB-C01 exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-business-strategist-01/ai-business-strategist-01.html) · Independent community curriculum; not affiliated with or endorsed by AWS.
