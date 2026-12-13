# Vision-Language Models — รูปแบบ ViT-MLP-LLM (Vision-Language Models — The ViT-MLP-LLM Pattern)

> vision encoder แปลงภาพให้เป็น token, MLP projector แมป token เหล่านั้นเข้าสู่ embedding space ของ LLM และ language model ทำงานที่เหลือ รูปแบบ ViT-MLP-LLM นี้คือ VLM ทุกตัวที่ใช้งานจริงในปี 2026

**Type:** Learn + Use
**Languages:** Python
**Prerequisites:** Phase 4 Lesson 14 (ViT), Phase 4 Lesson 18 (CLIP), Phase 7 Lesson 02 (Self-Attention)
**Time:** ~75 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบายสถาปัตยกรรม ViT-MLP-LLM และอธิบายว่าแต่ละส่วนประกอบทั้งสามมีหน้าที่อะไร
- เปรียบเทียบ Qwen3-VL, InternVL3.5, LLaVA-Next และ GLM-4.6V ในด้านจำนวนพารามิเตอร์ ความยาว context และประสิทธิภาพบน benchmark
- อธิบาย DeepStack ว่าทำไม feature จาก ViT หลายระดับถึงทำให้การ alignment ระหว่าง vision กับ language แน่นกว่า feature จาก layer สุดท้ายเพียงชั้นเดียว
- วัด hallucination ของ VLM ในงานจริงด้วย Cross-Modal Error Rate (CMER) และดำเนินการตามสัญญาณที่ได้

## ปัญหา (The Problem)

CLIP (Phase 4 Lesson 18) ให้ shared embedding space สำหรับภาพและข้อความ ซึ่งเพียงพอสำหรับ zero-shot classification และ retrieval แต่ตอบคำถามอย่าง "มีรถสีแดงกี่คันในภาพนี้" ไม่ได้ เพราะ CLIP ไม่ได้สร้างข้อความ มันแค่ให้คะแนนความคล้ายกันเท่านั้น

Vision-Language Models (VLMs) เช่น Qwen3-VL, InternVL3.5, LLaVA-Next, GLM-4.6V นำ image encoder ตระกูล CLIP มาต่อเข้ากับ language model เต็มรูปแบบ โมเดลรับทั้งภาพและคำถาม แล้วสร้างคำตอบออกมา ในปี 2026 open-source VLM มีประสิทธิภาพเทียบเท่าหรือเหนือกว่า GPT-5 และ Gemini-2.5-Pro บน benchmark แบบ multimodal (MMMU, MMBench, DocVQA, ChartQA, MathVista, OSWorld)

ชุดชิ้นส่วนสามอย่าง (ViT, projector, LLM) คือมาตรฐาน ความต่างระหว่างโมเดลอยู่ที่ ViT ตัวไหน projector แบบไหน LLM ตัวไหน ข้อมูลที่ใช้เทรน และสูตร alignment เมื่อเข้าใจรูปแบบนี้แล้ว การเปลี่ยนชิ้นส่วนใดก็ตามเป็นเรื่องตรงไปตรงมา

## แนวคิดหลัก (The Concept)

### สถาปัตยกรรม ViT-MLP-LLM

```mermaid
flowchart LR
    IMG["Image<br/>(H x W x 3)"] --> ViT["Vision encoder<br/>(ViT, CLIP-L,<br/>SigLIP, DINOv3)"]
    ViT --> FEATS["Image tokens<br/>(N, d_vit)"]
    FEATS --> PROJ["Projector<br/>(2-4 layer MLP<br/>or Q-former)"]
    PROJ --> VTOK["Image tokens<br/>in LLM space<br/>(N, d_llm)"]
    TXT["Text prompt"] --> TOK["LLM tokenizer"]
    TOK --> TTOK["Text tokens<br/>(M, d_llm)"]
    VTOK --> CONCAT["Interleave<br/>or concat"]
    TTOK --> CONCAT
    CONCAT --> LLM["Decoder LLM<br/>(Qwen3, LLaMA, etc.)"]
    LLM --> OUT["Text answer"]

    style ViT fill:#dbeafe,stroke:#2563eb
    style PROJ fill:#fef3c7,stroke:#d97706
    style LLM fill:#dcfce7,stroke:#16a34a
```

1. **Vision encoder** — ViT ที่ผ่านการเทรนมาแล้ว (CLIP-L/14, SigLIP, DINOv3 หรือ variant ที่ fine-tune แล้ว) ทำหน้าที่สร้าง patch token
2. **Projector** — โมดูลขนาดเล็ก (MLP 2-4 layer หรือ Q-former) ที่แมป vision token ไปสู่ embedding dimension ของ LLM นี่คือจุดที่การ fine-tune ส่วนใหญ่เกิดขึ้น
3. **LLM** — decoder-only language model (Qwen3, Llama, Mistral, GLM, InternLM) อ่าน vision token และ text token ตามลำดับ แล้วสร้างข้อความออกมา

ทั้งสามส่วนเทรนได้ในหลักการ แต่ในทางปฏิบัติ vision encoder และ LLM มักถูก freeze ส่วนใหญ่ ขณะที่ projector ถูกเทรน ซึ่งให้สัญญาณหลายพันล้านพารามิเตอร์ในต้นทุนที่ต่ำ

### DeepStack

Vanilla projection ใช้เฉพาะ ViT layer สุดท้าย DeepStack (Qwen3-VL) สุ่มดึง feature จากหลายความลึกของ ViT แล้วนำมาซ้อนกัน layer ที่ลึกกว่าเก็บความหมายระดับสูง ส่วน layer ที่ตื้นกว่าเก็บข้อมูลเชิงพื้นที่และพื้นผิวที่ละเอียด การป้อนทั้งสองอย่างเข้า LLM ช่วยเชื่อมช่องว่างระหว่าง "ภาพมีอะไรอยู่" (ความหมาย) กับ "อยู่ตรงไหนแน่ชัด" (spatial grounding)

### การเทรนสามขั้นตอน

VLM สมัยใหม่เทรนเป็นขั้นตอน:

1. **Alignment** — freeze ViT และ LLM เทรนเฉพาะ projector บนคู่ image-caption ขั้นนี้สอน projector ให้แมป vision space ไปสู่ language space
2. **Pre-training** — unfreeze ทุกอย่าง เทรนบนข้อมูล image-text แบบ interleaved ขนาดใหญ่ (500M+ คู่) ขั้นนี้สร้างความรู้เชิงภาพของโมเดล
3. **Instruction tuning** — fine-tune บนชุดสาม (image, question, answer) ที่คัดสรรแล้ว ขั้นนี้สอนพฤติกรรมแบบสนทนาและรูปแบบของงาน นี่คือสิ่งที่เปลี่ยน "vision-aware LM" ให้เป็นผู้ช่วยที่ใช้งานได้จริง

LoRA fine-tune ส่วนใหญ่มุ่งเป้าไปที่ขั้นที่ 3 ด้วย labelled dataset ขนาดเล็ก

### เปรียบเทียบตระกูลโมเดล (ต้นปี 2026)

| Model | Params | Vision encoder | LLM | Context | Strengths |
|-------|--------|----------------|-----|---------|-----------|
| Qwen3-VL-235B-A22B (MoE) | 235B (22B active) | custom ViT + DeepStack | Qwen3 | 256K | General SOTA, GUI agent |
| Qwen3-VL-30B-A3B (MoE) | 30B (3B active) | custom ViT + DeepStack | Qwen3 | 256K | Smaller MoE alternative |
| Qwen3-VL-8B (dense) | 8B | custom ViT | Qwen3 | 128K | Production dense default |
| InternVL3.5-38B | 38B | InternViT-6B | Qwen3 + GPT-OSS | 128K | Strong MMBench / MMVet |
| InternVL3.5-241B-A28B | 241B (28B active) | InternViT-6B | Qwen3 | 128K | Competitive with GPT-4o |
| LLaVA-Next 72B | 72B | SigLIP | Llama-3 | 32K | Open, easy to fine-tune |
| GLM-4.6V | ~70B | custom | GLM | 64K | Open-source, strong OCR |
| MiniCPM-V-2.6 | 8B | SigLIP | MiniCPM | 32K | Edge-friendly |

### Visual agents

Qwen3-VL-235B ทำคะแนนระดับโลกสูงสุดบน OSWorld ซึ่งเป็น benchmark สำหรับ **visual agents** ที่ควบคุม GUI (desktop, mobile, web) โมเดลเห็น screenshot เข้าใจ UI แล้วส่ง action ออกมา (click, type, scroll) เมื่อรวมกับ tools ก็ครอบคลุมงาน desktop ทั่วไปได้ครบวงจร นี่คือสิ่งที่ demo "AI PC" ส่วนใหญ่ในปี 2026 ทำงานอยู่เบื้องหลัง

### Agentic capabilities + RoPE variants

VLM ต้องรู้ว่าเฟรมหนึ่ง ๆ อยู่ **ตอนไหน** ของวิดีโอ Qwen3-VL พัฒนาจาก T-RoPE (temporal rotary position embeddings) มาเป็น **text-based time alignment** คือการแทรก timestamp token แบบข้อความสลับกับเฟรมวิดีโออย่างชัดเจน โมเดลจึงเห็นว่า "`<timestamp 00:32>` frame, prompt" และสามารถให้เหตุผลเกี่ยวกับความสัมพันธ์เชิงเวลาได้

### ปัญหาของ alignment

12% ของคู่ image-text ในชุดข้อมูลที่ crawl มาประกอบด้วยคำอธิบายที่ไม่ได้ผูกกับภาพอย่างสมบูรณ์ VLM ที่เทรนบนข้อมูลนี้จะเรียนรู้การ hallucinate อย่างเงียบ ๆ เช่น สร้างวัตถุขึ้นมา อ่านตัวเลขผิด หรือแต่งความสัมพันธ์ขึ้นเอง ในงานจริงนี่คือรูปแบบความล้มเหลวหลัก

Skywork.ai นำเสนอ **Cross-Modal Error Rate (CMER)** เพื่อติดตามปัญหานี้:

```
CMER = fraction of outputs where the text confidence is high but the image-text similarity (via a CLIP-family checker) is low
```

CMER ที่สูงหมายความว่าโมเดลกำลังพูดสิ่งที่ไม่ได้มีพื้นฐานจากภาพอย่างมั่นใจ การมอนิเตอร์ CMER และถือเป็น production KPI ช่วยลดอัตรา hallucination ลงได้ราว 35% ในการ deploy ของพวกเขา เคล็ดลับไม่ใช่ "แก้โมเดล" แต่คือ "ส่ง output ที่ CMER สูงไปให้มนุษย์ตรวจสอบ"

### Fine-tuning ด้วย LoRA / QLoRA

การ full fine-tuning ของ VLM ขนาด 70B อยู่นอกเหนือความสามารถของทีมส่วนใหญ่ LoRA (rank 16-64) บน attention + projector layer หรือ QLoRA ที่ใช้ base weights แบบ 4-bit สามารถรันบน A100 / H100 ตัวเดียวได้ ต้นทุน: ตัวอย่าง 5,000-50,000 ชุด ค่าคอมพิวต์ $100-$5,000 และการเทรน 2-10 ชั่วโมง

### การให้เหตุผลเชิงพื้นที่ยังอ่อนอยู่

VLM ปัจจุบันทำคะแนนได้ 50-60% บน benchmark การให้เหตุผลเชิงพื้นที่ (บน-ล่าง, ซ้าย-ขวา, การนับ, ระยะทาง) หาก use case ของคุณขึ้นอยู่กับ "วัตถุไหนอยู่บนวัตถุไหน" ให้ตรวจสอบอย่างหนัก เพราะประสิทธิภาพของ VLM ทั่วไปยังต่ำกว่ามนุษย์ ทางเลือกที่ดีกว่า VLM สำหรับงานเชิงพื้นที่ล้วน ๆ ได้แก่ keypoint / pose estimator เฉพาะทาง depth model หรือ detection model ที่ประมวลผล box geometry ภายหลัง

```figure
v4-vlm-projector
```

## ลงมือสร้าง (Build It)

### ขั้นที่ 1: Projector

ส่วนที่คุณจะเทรนบ่อยที่สุด MLP 2-4 layer พร้อม GELU

```python
import torch
import torch.nn as nn


class Projector(nn.Module):
    def __init__(self, vit_dim=768, llm_dim=4096, hidden=4096):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(vit_dim, hidden),
            nn.GELU(),
            nn.Linear(hidden, llm_dim),
        )

    def forward(self, x):
        return self.net(x)
```

Input คือ tensor ของ `(N_patches, d_vit)` token ส่วน output คือ `(N_patches, d_llm)` LLM จะมองทุก output row เป็นเพียง token อีกตัวหนึ่ง

### ขั้นที่ 2: ประกอบ ViT-MLP-LLM แบบ end-to-end

โครงของ forward pass สำหรับ VLM ขั้นต่ำ โค้ดจริงใช้ `transformers` นี่คือโครงสร้างเชิงแนวคิด

```python
class MinimalVLM(nn.Module):
    def __init__(self, vit, projector, llm, image_token_id):
        super().__init__()
        self.vit = vit
        self.projector = projector
        self.llm = llm
        self.image_token_id = image_token_id  # placeholder token in text prompt

    def forward(self, image, input_ids, attention_mask):
        # 1. vision features
        vision_tokens = self.vit(image)                     # (B, N_patches, d_vit)
        vision_embeds = self.projector(vision_tokens)       # (B, N_patches, d_llm)

        # 2. text embeddings
        text_embeds = self.llm.get_input_embeddings()(input_ids)  # (B, M, d_llm)

        # 3. replace image placeholder tokens with vision embeds
        merged = self._merge(text_embeds, vision_embeds, input_ids)

        # 4. run LLM
        return self.llm(inputs_embeds=merged, attention_mask=attention_mask)

    def _merge(self, text_embeds, vision_embeds, input_ids):
        out = text_embeds.clone()
        expected = vision_embeds.size(1)
        for b in range(input_ids.size(0)):
            positions = (input_ids[b] == self.image_token_id).nonzero(as_tuple=True)[0]
            if len(positions) != expected:
                raise ValueError(
                    f"batch item {b} has {len(positions)} image tokens but vision_embeds has {expected} patches."
                    " Every sample in the batch must be pre-padded to the same number of image placeholder tokens.")
            out[b, positions] = vision_embeds[b]
        return out
```

placeholder token `<image>` ในข้อความจะถูกแทนที่ด้วย image embedding จริง เป็นรูปแบบเดียวกับที่ LLaVA, Qwen-VL และ InternVL ใช้

### ขั้นที่ 3: คำนวณ CMER

การตรวจสอบขณะรันที่เบาเป็นพิเศษ

```python
import torch.nn.functional as F


def cross_modal_error_rate(image_emb, text_emb, text_confidence, sim_threshold=0.25, conf_threshold=0.8):
    """
    image_emb, text_emb: embeddings of image and generated text (normalised internally)
    text_confidence:     mean per-token probability in [0, 1]
    Returns:             fraction of high-confidence outputs with low image-text alignment
    """
    image_emb = F.normalize(image_emb, dim=-1)
    text_emb = F.normalize(text_emb, dim=-1)
    sim = (image_emb * text_emb).sum(dim=-1)        # cosine similarity
    high_conf_low_sim = (text_confidence > conf_threshold) & (sim < sim_threshold)
    return high_conf_low_sim.float().mean().item()
```

ถือ CMER เป็น production KPI มอนิเตอร์ต่อ endpoint ต่อประเภท prompt และต่อลูกค้า CMER ที่เพิ่มขึ้นบ่งชี้ว่าโมเดลเริ่ม hallucinate กับ input บางกลุ่ม

### ขั้นที่ 4: VLM classifier ของเล่น (รันได้จริง)

สาธิตว่า projector เทรนได้จริง ใส่ "ViT features" ปลอมเข้าไป token แบบ LLM ตัวเล็ก ๆ จะทำนาย class

```python
class ToyVLM(nn.Module):
    def __init__(self, vit_dim=32, llm_dim=64, num_classes=5):
        super().__init__()
        self.projector = Projector(vit_dim, llm_dim, hidden=64)
        self.head = nn.Linear(llm_dim, num_classes)

    def forward(self, vision_tokens):
        projected = self.projector(vision_tokens)
        pooled = projected.mean(dim=1)
        return self.head(pooled)
```

สามารถ fit กับคู่ (feature, class) สังเคราะห์ได้ภายในไม่ถึง 200 step ซึ่งเพียงพอที่จะแสดงว่ารูปแบบ projector ใช้งานได้

## นำไปใช้ (Use It)

ทีมงานจริงใช้ VLM ในปี 2026 สามวิธี:

- **Hosted API** — OpenAI Vision, Anthropic Claude Vision, Google Gemini Vision ไม่ต้องมี infra แต่มีความเสี่ยงจากผู้ให้บริการ
- **Open-source self-host** — Qwen3-VL หรือ InternVL3.5 ผ่าน `transformers` และ `vllm` ควบคุมได้เต็มที่ แต่ต้องลงแรงตั้งแต่ต้นมากกว่า
- **Fine-tune กับโดเมนเฉพาะ** — โหลด Qwen2.5-VL-7B หรือ LLaVA-1.6-7B ทำ LoRA บนตัวอย่างที่กำหนดเอง 5k-50k ชุด แล้วให้บริการด้วย `vllm` หรือ `TGI`

```python
from transformers import AutoProcessor, AutoModelForVision2Seq
import torch
from PIL import Image

model_id = "Qwen/Qwen3-VL-8B-Instruct"
processor = AutoProcessor.from_pretrained(model_id)
model = AutoModelForVision2Seq.from_pretrained(model_id, torch_dtype=torch.bfloat16, device_map="auto")

messages = [{
    "role": "user",
    "content": [
        {"type": "image", "image": Image.open("plot.png")},
        {"type": "text", "text": "What does this chart show?"},
    ],
}]
inputs = processor.apply_chat_template(messages, add_generation_prompt=True, tokenize=True, return_dict=True, return_tensors="pt").to("cuda")
generated = model.generate(**inputs, max_new_tokens=256)
answer = processor.decode(generated[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True)
```

`apply_chat_template` ซ่อนการ tokenize ของ placeholder `<image>` ไว้ โมเดลจัดการการรวมเองภายใน

## นำขึ้นระบบจริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:

- `outputs/prompt-vlm-selector.md` — เลือก Qwen3-VL / InternVL3.5 / LLaVA-Next / API ตามความแม่นยำ latency ความยาว context และงบประมาณ
- `outputs/skill-cmer-monitor.md` — สร้างโค้ดสำหรับติดตั้ง instrumentation ให้ production VLM endpoint ด้วย cross-modal error rate, dashboard ต่อ endpoint และเกณฑ์การแจ้งเตือน

## แบบฝึกหัด (Exercises)

1. **(ง่าย)** รัน prompt สามแบบ ("นี่คืออะไร?", "นับวัตถุ", "อธิบายฉาก") ผ่าน open VLM ตัวใดก็ได้กับภาพห้าภาพ ให้คะแนนแต่ละคำตอบด้วยมือว่าถูกต้อง / ถูกต้องบางส่วน / hallucinate คำนวณอัตราคล้าย CMER เบื้องต้น
2. **(ปานกลาง)** Fine-tune Qwen2.5-VL-3B หรือ LLaVA-1.6-7B ด้วย LoRA (rank 16) บนภาพ 500 ภาพของโดเมนเป้าหมายที่มี caption เปรียบเทียบความแม่นยำแบบ MMBench ระหว่าง zero-shot กับ fine-tuned
3. **(ยาก)** แทนที่ image encoder ของ VLM ด้วย DINOv3 แทน SigLIP/CLIP ค่าเริ่มต้น เทรนเฉพาะ projector ใหม่ (LLM ที่ freeze + DINOv3 ที่ freeze) วัดว่างานแบบ dense-prediction (การนับ, การให้เหตุผลเชิงพื้นที่) ดีขึ้นหรือไม่
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง ๆ |
|------|----------------|----------------------|
| ViT-MLP-LLM | "แพตเทิร์นของ VLM" | Vision encoder + projector + language model ซึ่งเป็นโครงสร้างของ VLM ทุกตัวในปี 2026 |
| Projector | "สะพานเชื่อม" | MLP 2-4 layer (หรือ Q-former) ที่แมป vision token เข้าสู่ embedding space ของ LLM |
| DeepStack | "เทคนิค feature ของ Qwen3-VL" | การซ้อน feature ของ ViT หลายระดับ แทนที่จะใช้เฉพาะ layer สุดท้าย |
| Image token | "ตัวแทน <image>" | token พิเศษในสตรีมข้อความ ซึ่งจะถูกแทนที่ด้วย vision embedding ที่ผ่าน projector แล้ว |
| CMER | "KPI ของ hallucination" | Cross-Modal Error Rate ซึ่งจะสูงเมื่อความมั่นใจของข้อความสูงแต่ความคล้ายกันระหว่างภาพกับข้อความต่ำ |
| Visual agent | "VLM ที่คลิกได้" | VLM ที่ควบคุม GUI (OSWorld, มือถือ, เว็บ) ด้วยการเรียก tool |
| Q-former | "สะพาน token แบบจำนวนคงที่" | projector แบบ BLIP-2 ที่สร้าง visual query token ในจำนวนคงที่ |
| Alignment / pre-training / instruction tuning | "สามขั้นตอน" | pipeline การเทรน VLM มาตรฐาน |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [Qwen3-VL Technical Report (arXiv 2511.21631)](https://arxiv.org/abs/2511.21631)
- [InternVL3.5 Advancing Open-Source Multimodal Models (arXiv 2508.18265)](https://arxiv.org/html/2508.18265v1)
- [LLaVA-Next series](https://llava-vl.github.io/blog/2024-05-10-llava-next-stronger-llms/)
- [BentoML: Best Open-Source VLMs 2026](https://www.bentoml.com/blog/multimodal-ai-a-guide-to-open-source-vision-language-models)
- [MMMU: Multi-discipline Multimodal Understanding benchmark](https://mmmu-benchmark.github.io/)
- [VLMs in manufacturing (Robotics Tomorrow, March 2026)](https://www.roboticstomorrow.com/story/2026/03/when-machines-learn-to-see-like-experts-the-rise-of-vision-language-models-in-manufacturing/26335/)
