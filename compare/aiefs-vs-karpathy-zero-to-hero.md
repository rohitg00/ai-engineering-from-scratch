---
slug: aiefs-vs-karpathy-zero-to-hero
type: comparison
group: courses
title: "AI Engineering from Scratch vs Karpathy’s Zero to Hero"
description: "Choose between a written AI engineering curriculum and Karpathy’s video-first neural networks course. Run the same backpropagation check in both."
updated: 2026-12-18
lessons:
  - phases/03-deep-learning-core/03-backpropagation
  - phases/03-deep-learning-core/10-mini-framework
  - phases/10-llms-from-scratch/04-pre-training-mini-gpt
sources:
  - https://karpathy.ai/zero-to-hero.html
  - https://github.com/karpathy/micrograd/tree/7bc720e951fe422b8f8814aa5aa1b64121d26b4c
  - https://github.com/karpathy/nn-zero-to-hero/releases
faq:
  - q: "Do I need to finish Zero to Hero before AI Engineering from Scratch?"
    a: "No. If you can explain and test your own gradient code, pick the next topic you need, such as model evaluation or serving, instead of repeating backpropagation."
---

Choose AI Engineering from Scratch if you prefer written lessons and want to move beyond model internals into evaluation and deployment. Choose Andrej Karpathy’s Neural Networks: Zero to Hero if you already write Python and want to watch one instructor build backpropagation, character models and GPT in order. If you’re making progress through that sequence, finish it; switching won't make the backpropagation exercise below teach a different result.

## Do the same job: check a gradient at a shared node

**Input:** Start with `x = 3`. Reuse `y = x * x` twice in `out = y + y`. Report the forward value and the gradient at `x`. This catches implementations that overwrite gradient contributions instead of accumulating them.

1. **AI Engineering from Scratch:** Clone [the curriculum](https://github.com/rohitg00/ai-engineering-from-scratch), enter `phases/03-deep-learning-core/03-backpropagation/code`, and open Python in that directory. Import `Value` with `from main import Value`. The [backpropagation lesson](/learn/deep-learning-core/backpropagation) explains the reverse traversal and uses the same engine to train XOR.
2. **Zero to Hero:** Follow [lecture 1](https://karpathy.ai/zero-to-hero.html) for the build-along or clone [micrograd](https://github.com/karpathy/micrograd/tree/7bc720e951fe422b8f8814aa5aa1b64121d26b4c) and open Python at the repository root. Import `Value` with `from micrograd.engine import Value`.
3. After either import, run:

```python
x = Value(3.0)
y = x * x
out = y + y
out.backward()
print(out.data, x.grad)
```

```text
18.0 12.0
```

Same result: `out = 2x²`, so its derivative is `4x`. This is a gradient check, not a benchmark of either course.

## What changes the decision?

| Decision | AI Engineering from Scratch | Neural Networks: Zero to Hero |
| --- | --- | --- |
| Learning format | [Written explanation and local code](/learn/deep-learning-core/backpropagation); pause at the exact operation you want to inspect. | [Video build-alongs, notebooks and exercises](https://karpathy.ai/zero-to-hero.html); watch an instructor make each change. |
| What to study next | [Build a mini framework](/learn/deep-learning-core/mini-framework), then choose a target such as [LLM evaluation](/learn/llm-engineering/evaluation). | The [syllabus](https://karpathy.ai/zero-to-hero.html) continues through character-level models, GPT and tokenization. |
| Integration and compute for this task | [Pure Python engine](/learn/deep-learning-core/backpropagation); no account, API key or accelerator. | Same for the [micrograd scalar engine](https://github.com/karpathy/micrograd/tree/7bc720e951fe422b8f8814aa5aa1b64121d26b4c); later lectures are separate. |
| Can I keep the work? | Keep local code, gradient checks and notes; [MIT-licensed curriculum](/about). | Keep local code and notebooks; the [lecture repository](https://github.com/karpathy/nn-zero-to-hero) is MIT-licensed. |

## Price for the same four-week study block

One learner, existing computer, reading or watching the first backpropagation lesson and running the gradient check locally. **AI Engineering from Scratch: $0** ([course access](/about)). **Zero to Hero: $0** ([public lecture links](https://karpathy.ai/zero-to-hero.html) and [code](https://github.com/karpathy/micrograd)). Neither example needs a paid account, compute add-on, metered API calls or a minimum subscription term. Existing internet and hardware are excluded.

## What switching involves

Keep your gradient notebook, parameter values and expected outputs. Change the import and rerun the check plus a small training example before porting a larger project. The engines are not drop-in replacements: for example, the curriculum’s demo calls `sigmoid()`, while micrograd’s built-in nonlinear operation is `relu()`. Rewrite calls to operations that don't exist on the other side. The local exercise has no accounts or integrations to reconnect. If you already understand gradient accumulation, skip the repeated theory and use the destination course for your next gap.

## Research and verification

Prepared by the AI Engineering from Scratch site team, which publishes one of the courses. Facts checked **December 18, 2026**. Recheck the syllabus, lesson and upstream code when either changes, and rerun the gradient before updating the results.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Both engines produce the same forward value and gradient on the shared graph | [Curriculum lesson](/learn/deep-learning-core/backpropagation), [micrograd source](https://github.com/karpathy/micrograd/tree/7bc720e951fe422b8f8814aa5aa1b64121d26b4c) | Curriculum snapshot `ef9a9968a`; micrograd `7bc720e` | 2026-12-18 | Firsthand, same Python fixture against both engines |
| Public access, lesson formats and topic sequence | [Curriculum](/about), [Zero to Hero syllabus](https://karpathy.ai/zero-to-hero.html), [upstream release history](https://github.com/karpathy/nn-zero-to-hero/releases) | Public editions; lecture 1 | 2026-12-18 | Documented only |

{{faq}}
