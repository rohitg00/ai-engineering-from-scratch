---
slug: aiefs-vs-fastai
type: comparison
group: courses
title: "AI Engineering from Scratch vs fast.ai"
description: "Pick between fast.ai's deploy-first course and a written PyTorch curriculum by trying the same small transfer-learning task."
updated: 2026-12-18
lessons:
  - phases/04-computer-vision/05-transfer-learning
  - phases/03-deep-learning-core/11-intro-to-pytorch
  - phases/03-deep-learning-core/13-debugging-neural-networks
sources:
  - https://course.fast.ai/
  - https://course.fast.ai/Lessons/lesson1.html
  - https://course.fast.ai/Lessons/lesson2.html
  - https://docs.fast.ai/vision/vision.data.html
  - https://docs.fast.ai/quick_start.html
  - https://docs.fast.ai/training/learner.html#learner.export
  - https://github.com/fastai/fastai/releases
faq:
  - q: "Can I switch from fast.ai without giving up PyTorch?"
    a: "Yes. fastai itself uses PyTorch. Keep the original data and splits, then validate preprocessing, labels and predictions before treating a fastai export and a plain PyTorch model as equivalent."
---

Choose AI Engineering from Scratch if you already have a training loop and need to see which layers and BatchNorm statistics change during transfer learning. Choose fast.ai’s Practical Deep Learning for Coders if you want a video walkthrough from collecting images to deploying a prediction demo. If your fast.ai model already passes your acceptance tests, keep it; switch only the part you need to own or debug.

## Do the same job: adapt ResNet-18 to two image labels

**Input:** Collect 20 photos you can use per label, bird and forest. Put 16 of each in `birds/train/<label>/` and four of each in `birds/valid/<label>/`. Set aside a new photo of each label in a separate folder for the smoke test. Use the same files and splits in both routes; a set this small cannot establish model quality.

1. **AI Engineering from Scratch:** In the [transfer learning lesson](/learn/computer-vision/transfer-learning), use the `code/main.py` training loop with NumPy, PyTorch and torchvision. Replace its synthetic data loaders with torchvision `ImageFolder` loaders for the fixed splits. Use the weights’ prescribed preprocessing and `num_classes=2`; record the class-to-index map. Run `make_feature_extractor` and `make_fine_tune` separately, record validation accuracy, then run the same transform and an argmax on the smoke-test images. The stock lesson prints two validation scores and does not export a web app.
2. **fast.ai:** In the [Getting Started notebook](https://course.fast.ai/Lessons/lesson1.html), replace the image search and random split with your folders. Use [`ImageDataLoaders.from_folder("birds", bs=8, item_tfms=Resize(224))`](https://docs.fast.ai/vision/vision.data.html) and [`vision_learner(dls, resnet18, metrics=accuracy)`](https://docs.fast.ai/quick_start.html). Call `learn.fine_tune(3)` and `learn.predict(path)` for each of the two new photos. Record the validation accuracy and the two predicted labels. If you need a demo, the [next lesson](https://course.fast.ai/Lessons/lesson2.html) covers deployment.

**Deliverable for both:** a validation-accuracy row and a label for each new photo. The split is fixed, but the training schedules and preprocessing need not match, so don't read this walkthrough as a head-to-head accuracy test. These adaptations are documented, not timed or trained for this comparison.

## What changes the decision?

| Decision | AI Engineering from Scratch | fast.ai |
| --- | --- | --- |
| How much of training can I control? | The [lesson](/learn/computer-vision/transfer-learning) exposes parameter groups, layer freezing and BatchNorm behavior in the loop. | [The fastai API](https://docs.fast.ai/quick_start.html) sets up the learner and fine-tuning defaults; you can start there without writing the loop. |
| Where can I run the pilot? | Local CPU or compatible accelerator in the [lesson code](https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/phases/04-computer-vision/05-transfer-learning/code); the default pretrained model downloads weights. | The [course](https://course.fast.ai/) demonstrates notebooks; this small documented adaptation can use a local Python environment and downloads pretrained weights. |
| How do I hand off inference? | The [lesson](/learn/computer-vision/transfer-learning) reports validation metrics; packaging the model and its preprocessing is your job. | The [Learner docs](https://docs.fast.ai/training/learner.html#learner.export) explain `Learner.export` and `load_learner`; the [course](https://course.fast.ai/Lessons/lesson2.html) then covers app deployment. |
| What help can I get? | Public [repo issues and discussions](https://github.com/rohitg00/ai-engineering-from-scratch); no paid tutoring included in this comparison. | The [course lesson](https://course.fast.ai/Lessons/lesson1.html) points learners to community help; no paid tutoring included in this comparison. |

## Price for the same four-week study block

One learner trains on the same 40 photos and makes two local predictions, using an already owned computer and no hosted services. **AI Engineering from Scratch: $0** ([course access](/about)). **fast.ai: $0** ([free Part 1](https://course.fast.ai/)). No course subscription minimum, add-on or overage applies to this local pilot. A rented GPU or hosted demo would be separate on either route; no free cloud quota is assumed.

## What switching involves

Keep the raw photos, stable splits, labels and evaluation notes. Rebuild the target loader and replicate resize and normalization choices; check label ordering, the BatchNorm mode and predictions before replacing an existing deployment. A fastai learner export is not a plain torchvision model checkpoint. For a real migration keep the established serving endpoint until the new one passes smoke tests, then point the UI to it. A local pilot has no hosted integrations to reconnect.

## Research and verification

Prepared by the AI Engineering from Scratch site team, which publishes one of the courses. Facts checked **December 18, 2026**. When the fastai API, course notebook or curriculum lesson changes, check the release notes and rerun both adaptations before publishing measured results.

| Claim checked | Source | Plan or version | Date checked | Evidence |
| --- | --- | --- | --- | --- |
| Course access, videos, notebook and deployment coverage | [fast.ai course](https://course.fast.ai/), [lesson 1](https://course.fast.ai/Lessons/lesson1.html), [lesson 2](https://course.fast.ai/Lessons/lesson2.html), [curriculum](/about) | fast.ai Part 1 (2022); public curriculum | 2026-12-18 | Documented only |
| Parameter groups, folder loader and learner export | [Curriculum code](https://github.com/rohitg00/ai-engineering-from-scratch/tree/main/phases/04-computer-vision/05-transfer-learning/code), [fastai docs](https://docs.fast.ai/vision/vision.data.html), [Learner docs](https://docs.fast.ai/training/learner.html#learner.export), [release history](https://github.com/fastai/fastai/releases) | Curriculum snapshot `ef9a9968a`; fastai v2 API | 2026-12-18 | Source reviewed; no training or deployment run |

{{faq}}
