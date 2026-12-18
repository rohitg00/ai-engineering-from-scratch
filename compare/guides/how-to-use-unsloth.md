---
slug: how-to-use-unsloth
type: guide
group: start
title: "How to Use Unsloth for Fast LoRA and QLoRA Fine-Tuning"
description: "Install Unsloth on a CUDA GPU, load a 4-bit model with FastLanguageModel, attach LoRA adapters, train with TRL SFTTrainer, and export to GGUF."
updated: 2026-12-18
lessons:
  - phases/11-llm-engineering/08-fine-tuning-lora
  - phases/17-infrastructure-and-production/09-production-quantization
  - phases/11-llm-engineering/10-evaluation
sources:
  - https://github.com/unslothai/unsloth
  - https://unsloth.ai/docs/get-started/fine-tuning-llms-guide
faq:
  - q: "Does Unsloth require an NVIDIA GPU?"
    a: "Yes. Unsloth's custom Triton kernels target NVIDIA CUDA GPUs (or AMD ROCm / Intel XPU builds documented in its install guide) and are not meant for CPU-only fine-tuning."
  - q: "How does Unsloth reduce VRAM usage during fine-tuning?"
    a: "Unsloth combines 4-bit QLoRA quantization, fused Triton attention and MLP kernels, and gradient checkpointing (use_gradient_checkpointing='unsloth') to cut memory usage significantly compared to standard Hugging Face loops."
  - q: "Can Unsloth export my fine-tuned adapter directly to GGUF for llama.cpp?"
    a: "Yes. After training, call model.save_pretrained_gguf() to merge LoRA weights and quantize to GGUF (such as q4_k_m or q8_0), or save_pretrained_merged() for vLLM and Safetensors."
  - q: "When should I fine-tune with Unsloth instead of using RAG or prompting?"
    a: "Fine-tune with Unsloth when you need consistent tone, compact domain classification, or low-latency smaller models on stable skills. Use RAG when your knowledge base changes frequently."
---

Use Unsloth for fast, low-VRAM LoRA or QLoRA fine-tuning of open-weight LLMs on a single CUDA GPU with direct GGUF or Safetensors export. Before fine-tuning, confirm that prompting and RAG cannot solve the task faster.

## 1. Install Unsloth on a CUDA GPU machine

Install `unsloth` in a Linux or WSL2 Python environment with compatible PyTorch and CUDA. You can also run the official `unsloth/unsloth` Docker image to avoid wheel mismatches.

```bash
pip install unsloth
```

Always import `unsloth` before `trl`, `transformers`, or `peft` in your training script so its fused kernel patches apply cleanly.

## 2. Load a 4-bit base model and attach LoRA adapters

Use `FastLanguageModel.from_pretrained()` with `load_in_4bit=True` for QLoRA, then wrap the model with `FastLanguageModel.get_peft_model()`.

```python
from unsloth import FastLanguageModel

max_seq_length = 2048
model, tokenizer = FastLanguageModel.from_pretrained(
    model_name="unsloth/Qwen2.5-7B-Instruct-bnb-4bit",
    max_seq_length=max_seq_length,
    load_in_4bit=True,
)

model = FastLanguageModel.get_peft_model(
    model,
    r=16,
    target_modules=[
        "q_proj", "k_proj", "v_proj", "o_proj",
        "gate_proj", "up_proj", "down_proj",
    ],
    lora_alpha=16,
    lora_dropout=0,
    bias="none",
    use_gradient_checkpointing="unsloth",
    random_state=42,
)
```

Using `lora_dropout=0` and `bias="none"` enables Unsloth's fastest kernel path.

## 3. Train with TRL SFTTrainer and export weights

Pass the prepared model, tokenizer, and a Hugging Face `Dataset` with a formatted `text` column into TRL's `SFTTrainer`, then save the LoRA adapter or export to GGUF.

```python
from datasets import Dataset
from trl import SFTConfig, SFTTrainer

dataset = Dataset.from_list([
    {"text": "User: Refund window for monthly plans?\nAssistant: 14 days."},
    {"text": "User: Refund window for annual plans?\nAssistant: 30 days."},
])

trainer = SFTTrainer(
    model=model,
    tokenizer=tokenizer,
    train_dataset=dataset,
    args=SFTConfig(
        dataset_text_field="text",
        max_length=max_seq_length,
        per_device_train_batch_size=2,
        gradient_accumulation_steps=4,
        max_steps=60,
        learning_rate=2e-4,
        output_dir="outputs",
    ),
)

trainer.train()
model.save_pretrained("lora_adapter")
tokenizer.save_pretrained("lora_adapter")
```

To run the fine-tuned model locally with `llama-server` or Ollama, export a quantized GGUF with `model.save_pretrained_gguf("gguf_out", tokenizer, quantization_method="q4_k_m")`.

## 4. Avoid common fine-tuning mistakes

| Mistake | Fix | Why it matters |
|---|---|---|
| Training without a held-out eval set | Hold out 10% to 20% of examples before training | Detects overfitting and format memorization early |
| Mismatched chat templates | Format data with `tokenizer.apply_chat_template()` | Prevents degraded instruct behavior at inference |
| Skipping baseline measurement | Score the base model on your eval set first | Proves fine-tuning improved quality over prompting |
| Huge learning rates on small sets | Start around `2e-4` for QLoRA and watch loss curves | Avoids catastrophic forgetting on base skills |

Study LoRA math and adapter tradeoffs in the [LoRA fine-tuning lesson](/learn/llm-engineering/fine-tuning-lora) and the [production quantization lesson](/learn/infrastructure-and-production/production-quantization).

## 5. Research and verification

| Claim checked | Source | Plan or version | Date checked | Evidence |
|---|---|---|---|---|
| `pip install unsloth` and `unsloth/unsloth` Docker image | `unslothai/unsloth` README | Current docs | 2026-12-18 | Documented only |
| `FastLanguageModel.from_pretrained()` and `get_peft_model()` | Unsloth Fine-Tuning Guide | Current docs | 2026-12-18 | Documented only |
| `use_gradient_checkpointing="unsloth"`, `lora_dropout=0`, `bias="none"` | Unsloth Fine-Tuning Guide | Current docs | 2026-12-18 | Documented only |
| TRL `SFTTrainer` integration and `save_pretrained_gguf()` export | Unsloth Fine-Tuning Guide | Current docs | 2026-12-18 | Documented only |

{{faq}}
