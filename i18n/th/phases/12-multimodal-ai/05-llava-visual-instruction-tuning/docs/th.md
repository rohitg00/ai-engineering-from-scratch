# LLaVA และ Visual Instruction Tuning (LLaVA and Visual Instruction Tuning)

> LLaVA (เมษายน 2023) เป็นสถาปัตยกรรม multimodal ที่ถูกลอกเลียนมากที่สุดในโลก มันแทนที่ Q-Former ของ BLIP-2 ด้วย MLP 2 ชั้น แทนที่ gated cross-attention ของ Flamingo ด้วยการต่อ token เข้าด้วยกันแบบตรงไปตรงมา และเทรนด้วยข้อมูล visual-instruction 158k turn ที่ GPT-4 สร้างจาก caption แบบ text-only ผู้ปฏิบัติงานคนใดที่สร้าง VLM ระหว่างปี 2023 ถึง 2026 ก็สร้างตัวแปรบางรูปแบบของ LLaVA ทั้งนั้น LLaVA-1.5 เปลี่ยนมาใช้ MLP projector และ encoder ขนาด 336px LLaVA-NeXT เพิ่ม AnyRes tiling สำหรับ input ความละเอียดสูง LLaVA-OneVision รวม image, multi-image และ video ไว้ในสูตรเดียว บทเรียนนี้จะอ่านสูตรนี้ เขียน projector และอธิบายว่าทำไม "ง่ายกว่าชนะ"

**Type:** Build
**Languages:** Python, TypeScript (stdlib, projector + instruction-template builder)
**Prerequisites:** Phase 12 · 02 (CLIP), Phase 11 (LLM Engineering — instruction tuning)
**Time:** ~180 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน MLP projector 2 ชั้นที่แปลง patch embedding ของ ViT (dim 1024) ไปเป็น embedding dim ของ LLM (dim 4096)
- ไล่ดูสูตร LLaVA สองขั้น: (1) projector alignment บน caption pair 558k คู่ (2) visual instruction tuning บน turn ที่ GPT-4 สร้าง 158k turn
- สร้าง prompt รูปแบบ LLaVA ที่มี image token placeholder, system prompt และ turn ของ user/assistant
- อธิบายว่าทำไมชุมชนจึงย้ายจาก Q-Former มาใช้ MLP ทั้งที่ Q-Former ชนะเรื่องงบ token

## ปัญหา (The Problem)

Q-Former ของ BLIP-2 (บทเรียน 12.03) บีบอัดภาพให้เหลือ 32 token สะอาด มีประสิทธิภาพ และดีสำหรับ benchmark แต่มีปัญหาสองข้อ

ข้อแรก Q-Former เทรนได้ แต่ loss ของมันไม่ใช่งานสุดท้าย Stage 1 เทรน ITC+ITM+ITG ส่วน Stage 2 เทรน LM loss query เรียนรู้การแทนค่าระดับกลางบางอย่างที่ LLM ต้องถอดรหัสต่อ ข้อมูลสูญหายไประหว่างคอขวด

ข้อสอง Q-Former มีพารามิเตอร์ 188M และในระดับปี 2023 ของ LLaVA คุณต้องออกแบบร่วมกับ LLM เป้าหมาย เปลี่ยน LLM ก็ต้องเทรน Q-Former ใหม่ เปลี่ยน vision encoder ก็ต้องเทรนใหม่ ทุกการผสมคือโปรเจกต์ R&D แยกกัน

คำตอบของ LLaVA เรียบง่ายจนน่าอาย: เอา patch token 576 ตัวจาก ViT แต่ละตัวผ่าน MLP 2 ชั้น (`1024 → 4096 → 4096`) แล้วใส่ทั้ง 576 ตัวลงในลำดับ input ของ LLM ไม่มีคอขวด ไม่มีการ pretrain stage 1 ด้วย objective แปลก ๆ แค่เทรน MLP ด้วย LM loss ตรง ๆ

ข้อมูลมาจากไหน? แนวคิดที่สองของ LLaVA คือใช้ GPT-4 (text-only) สร้างข้อมูล instruction ป้อน COCO caption และข้อมูล bounding box ของภาพให้ GPT-4 แล้วขอให้มันสร้างบทสนทนา คำอธิบาย และคำถามที่ต้องใช้การให้เหตุผลซับซ้อน ได้คู่ instruction-response 158k turn โดยไม่เสียค่าใช้จ่าย ไม่ต้องให้มนุษย์ annotate

ผลลัพธ์คือ VLM ที่รันบี GPU A100 8 ตัวได้ในหนึ่งวัน เอาชนะ Flamingo บน MMMU และปล่อย checkpoint แบบเปิดให้ชุมชนต่อยอดได้ ภายในปลายปี 2023 มันให้กำเนิด fork มากกว่า 50 ตัว

## แนวคิด (The Concept)

### สถาปัตยกรรม

LLaVA-1.5 ขนาด 7B:
- Vision encoder: CLIP ViT-L/14 @ 336 (แช่แข็งระหว่าง stage 1 และจะปลดแช่แข็งใน stage 2 ก็ได้)
- Projector: MLP 2 ชั้นที่ใช้ GELU activation, `1024 → 4096 → 4096`
- LLM: Vicuna-7B v1.5 (รุ่น 13B ใช้ Vicuna-13B ส่วน fork รุ่นหลังย้ายไปใช้ Llama-3.1-8B)

Forward pass กับ image + text prompt:

```
img -> ViT -> 576 patches of dim 1024
patches -> MLP -> 576 tokens of dim 4096
prompt: system + "<image>" placeholder + user question
replace <image> token with the 576 projected tokens
feed the full sequence to the LLM
decode response
```

ภาพกิน 576 token ของ context ของ LLM ถ้า context 2048 จะเหลือ 1472 token สำหรับข้อความ ถ้า context 32k มันเป็นแค่เศษเล็กน้อย

### Stage 1: projector alignment

แช่แข็ง ViT แช่แข็ง LLM เทรนเฉพาะ MLP 2 ชั้น dataset: caption pair ของภาพ 558k คู่ (LAION-CC-SBU) Loss: language modeling บน caption โดยมี projected image token เป็นเงื่อนไข

หนึ่ง epoch ที่ batch 128 ใช้เวลาไม่กี่ชั่วโมง projector เรียนรู้การแมป space ของ ViT ไปยัง space ของ LLM ไม่มี supervision เฉพาะงาน

### Stage 2: visual instruction tuning

ปลดแช่แข็ง projector (ยังเทรนได้) ปลดแช่แข็ง LLM (มักทั้งหมด บางครั้งใช้ LoRA) เทรนบน visual-instruction turn 158k turn

ข้อมูล instruction คือเคล็ดลับ Liu และคณะสร้างมันด้วยวิธีนี้:
1. เลือกภาพจาก COCO
2. ดึงคำอธิบายข้อความ (human caption 5 อัน + รายการ bounding box)
3. ส่งให้ GPT-4 พร้อม prompt template สามแบบ:
   - Conversation: "สร้างบทสนทนาโต้ตอบระหว่าง user กับ assistant เกี่ยวกับภาพนี้"
   - Detailed description: "ให้คำอธิบายภาพที่ละเอียดและเต็มไปด้วยรายละเอียด"
   - Complex reasoning: "ตั้งคำถามที่ต้องใช้การให้เหตุผลเกี่ยวกับภาพ แล้วตอบคำถามนั้น"
4. แยก output ของ GPT-4 ออกเป็นคู่ (instruction, response)

ไม่มีขั้นตอนใดแตะภาพโดยตรง มีเพียงคำอธิบายข้อความ GPT-4 เดาเนื้อหาภาพที่ฟังดูสมเหตุสมผลไปเรื่อย ๆ มีสัญญาณรบกวนบ้าง แต่ก็ได้ผล 158k turn เพียงพอที่จะปลดล็อกการสนทนาได้

### ทำไมชุมชนจึงลอกเลียนแนวทางนี้

- ไม่มี loss เฉพาะ stage 1 ให้ต้องจูน ใช้ LM loss ตลอด
- Projector เทรนเสร็จในไม่กี่ชั่วโมง ไม่ใช่หลายวัน
- เปลี่ยน LLM ได้ (LLaVA-Llama2, LLaVA-Mistral, LLaVA-Llama3) โดยเทรน projector ใหม่เพียงอย่างเดียว
- ไปป์ไลน์ข้อมูล visual-instruction ใช้ GPT-4 และสร้างใหม่ได้ถูกสำหรับโดเมนใหม่

### LLaVA-1.5 และ LLaVA-NeXT

LLaVA-1.5 (ตุลาคม 2023) เพิ่ม:
- ข้อมูลงานวิชาการ (VQA, OKVQA, RefCOCO) ผสมเข้าไปในการทำ instruction tuning
- System prompt ที่ดีขึ้น
- MLP projector 2 ชั้นแทนที่ linear layer เดี่ยวของเดิม และ CLIP ViT-L/14 ขนาด 336px (576 token) แทนที่ขนาด 224px (256 token) ความยาวลำดับการเทรนยังคงอยู่ที่ 2048 token
- วิธี grid-splitting HD ในเปเปอร์ ซึ่ง LLaVA-NeXT ได้นำไปปล่อยเป็น AnyRes ในภายหลัง

LLaVA-NeXT (มกราคม 2024) เพิ่ม:
- AnyRes: แบ่งภาพความละเอียดสูงเป็นตาราง crop ขนาด 336x336 แบบ 2x2 หรือ 1x3 พร้อมภาพ thumbnail ความละเอียดต่ำอีกหนึ่งภาพ แต่ละ crop ให้ 576 token กริด 2x2 บวก thumbnail ให้ visual token ประมาณ 2880 ต่อภาพ กริด 1x3 มี crop น้อยกว่า จึงใช้ token น้อยกว่า งาน OCR และ chart พุ่งขึ้นอย่างมาก
- ผสมข้อมูล instruction ที่ดีขึ้นด้วย ShareGPT4V (caption จาก GPT-4V คุณภาพสูง)
- LLM พื้นฐานที่แข็งแกร่งขึ้น (Mistral-7B, Yi-34B)

### LLaVA-OneVision

บทเรียน 12.08 ลงลึกเรื่อง OneVision สรุปสั้น ๆ คือใช้ projector เดิม แต่เทรนด้วย curriculum ที่ครอบคลุม single-image, multi-image และ video ในโมเดลเดียวด้วยงบ visual token ร่วมกัน

### เทียบกับ Q-Former

| | Q-Former (BLIP-2) | MLP (LLaVA) |
|---|---|---|
| Visual token ต่อภาพ | 32 | 576 (พื้นฐาน) หรือประมาณ 2880 (AnyRes กริด 2x2) |
| พารามิเตอร์ที่เทรนได้ | 188M + LM | ~22M (7B) + LM |
| Loss stage 1 | ITC+ITM+ITG | LM เท่านั้น |
| การแทนที่ LLM | ต้องเทรนใหม่ | สลับได้โดยเทรนใหม่น้อยที่สุด |
| Multi-image | ยุ่งยาก | เป็นธรรมชาติ (concat) |
| Video | ยุ่งยาก | เป็นธรรมชาติ (concat ราย frame) |
| งบ token | เล็ก | ใหญ่ |

MLP ชนะเรื่องความเรียบง่ายและความยืดหยุ่นของ token Q-Former ชนะเรื่องงบ token ภายในปลายปี 2023 งบ token ไม่ใช่ข้อจำกัดหลักอีกต่อไป (context ของ LLM โตขึ้นเป็น 32k-128k+) และความเรียบง่ายกลายเป็นปัจจัยชี้ขาด

### รูปแบบ prompt

```
A chat between a curious human and an artificial intelligence assistant. The assistant gives helpful, detailed, and polite answers to the human's questions. USER: <image> Describe this image in detail. ASSISTANT: The image shows ...
```

`<image>` คือ placeholder token ก่อน tokenization มันจะถูกแทนที่ด้วย visual token 576 ตัว (หรือประมาณ 2880 ตัวกับกริด AnyRes 2x2) tokenizer เห็นลำดับที่ยาวกว่าเล็กน้อยจากตอนเทรน แต่ LLM รับมือกับ input ใหม่นี้ได้ เพราะ stage 1 สอนมันมาแล้ว

### การประหยัดพารามิเตอร์

การแยกพารามิเตอร์ของ LLaVA-1.5-7B:
- CLIP ViT-L/14 @ 336: 303M (แช่แข็งใน stage 1 มักปลดแช่แข็งใน stage 2)
- Projector (linear 2 ตัว): ~22M ที่เทรนได้
- Llama-7B: 7B
- รวม: 7.3B พารามิเตอร์ ระหว่าง stage 2 เทรนเต็ม 7B + projector 22M

ต้นทุนการเทรน stage 2: ประมาณ 20 ชั่วโมงบี 8xA100 นี่คือตัวเลขสำคัญ หนึ่งวัน หนึ่งโหนด ทำซ้ำได้ นั่นคือเหตุผลที่ LLaVA แพร่หลาย

```figure
mm-llava-projector
```

## การใช้งาน (Use It)

`code/main.py` เขียนสิ่งต่อไปนี้:

1. MLP projector 2 ชั้น (dim 16 → 32 → 32 สำหรับสเกลทดลอง) ด้วย Python ล้วน
2. ไปป์ไลน์สร้าง prompt: system prompt + `<image>` ที่ถูกแทนด้วย projected token N ตัว + user turn + placeholder สำหรับการสร้างคำตอบของ assistant
3. Visualizer แสดงว่าบล็อก visual token 576 ตัวหน้าตาเป็นอย่างไรใน context ของ LLM (คิดเป็นเปอร์เซ็นต์ของ context 2k / 32k / 128k ที่ใช้ไป)

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-llava-vibes-eval.md` เมื่อได้ checkpoint ตระกูล LLaVA มันจะรันชุดทดสอบ vibes 10 prompt (captioning 3 ข้อ, VQA 3 ข้อ, reasoning 2 ข้อ, refusal 2 ข้อ) และรายงาน scorecard ที่คนอ่านเข้าใจได้ ไม่ใช่ benchmark แต่เป็น smoke test เพื่อยืนยันว่า projector กับ LLM เชื่อมต่อกันได้ดี

## แบบฝึกหัด (Exercises)

1. คำนวณจำนวนพารามิเตอร์ที่เทรนได้ของ MLP projector 2 ชั้นที่ `1024 → 4096 → 4096` เมื่อมี GELU และ bias แล้ว projector นี้คิดเป็นสัดส่วนเท่าไรของ LLaVA-13B?

2. สร้าง prompt รูปแบบ LLaVA สำหรับกรณี "refusal" คือภาพมีบุคคลส่วนตัวอยู่ เขียนคำตอบของ assistant ที่คาดหวังไว้ เหตุใด LLaVA ควรปฏิเสธในแบบ zero-shot และต้องใช้ข้อมูลเทรนแบบใดเพื่อเสริมการปฏิเสธนี้?

3. อ่านส่วน AnyRes ในบล็อกของ LLaVA-NeXT คำนวณจำนวน visual token สำหรับภาพขนาด 1344x672 ด้วย AnyRes แล้วเปรียบเทียบกับ 576 token พื้นฐานของภาพขนาด 336x336

4. projector ของ LLaVA stage 1 ถูกเทรนด้วย LM loss บน caption หากข้าม stage 1 แล้วไป stage 2 (visual instruction tuning) ตรง ๆ จะเกิดอะไรขึ้น? อ้างอิง ablation ของ Prismatic VLMs (arXiv:2402.07865) เพื่อตอบ

5. LLaVA-Instruct-150k ใช้ GPT-4 กับ caption ของ COCO เพื่อสร้าง instruction สำหรับโดเมนใหม่ (ภาพ X-ray ทางการแพทย์, ภาพดาวเทียม) อธิบายไปป์ไลน์ข้อมูลสี่ขั้นตอนเพื่อสร้าง instruction ของโดเมนนั้น แต่ละขั้นตอนอาจผิดพลาดตรงไหนได้บ้าง?
## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูด | ความหมายจริง |
|------|----------------|------------------------|
| Projector | "MLP bridge" | MLP 2 ชั้นที่ใช้ GELU แมปมิติของ ViT ไปยังมิติของ LLM |
| Image token | "<image> placeholder" | เครื่องหมายใน prompt ที่จะถูกแทนที่ด้วย visual token ที่ผ่าน projector แล้ว N ตัวก่อนการ inference |
| Visual instruction tuning | "LLaVA stage 2" | การเทรนด้วยชุด triplet (image, instruction, response) ที่ GPT-4 สร้างขึ้น |
| Stage 1 alignment | "Projector pretraining" | Freeze ViT และ LLM แล้วเทรน projector ด้วย LM loss บนคำบรรยายภาพ |
| AnyRes | "Multi-crop tiling" | แบ่งภาพความละเอียดสูงเป็นตารางไทล์ แล้วนำ visual token ของแต่ละไทล์มาต่อกัน |
| LLaVA-Instruct | "GPT-4-generated" | คู่ instruction-response 158k คู่ที่สังเคราะห์จากคำบรรยาย COCO และ GPT-4 |
| Vision encoder freeze | "Backbone locked" | น้ำหนักของ CLIP ไม่อัปเดตใน stage 1 และบางครั้งก็ไม่อัปเดตใน stage 2 ด้วย |
| ShareGPT4V | "Better captions" | dense caption 1 ล้านรายการที่สร้างโดย GPT-4V ใช้สำหรับการ alignment ที่มีคุณภาพสูงขึ้น |
| VQA | "Visual question answering" | งานตอบคำถามปลายเปิดเกี่ยวกับภาพ |
| Prismatic VLMs | "Design-space paper" | งาน ablation ของ Karamcheti 2024 ที่ทดสอบตัวเลือกของ projector และข้อมูลอย่างเป็นระบบ |

## การอ่านเพิ่มเติม (Further Reading)

- [Liu et al. — Visual Instruction Tuning (arXiv:2304.08485)](https://arxiv.org/abs/2304.08485) — เปเปอร์ LLaVA
- [Liu et al. — Improved Baselines with Visual Instruction Tuning (arXiv:2310.03744)](https://arxiv.org/abs/2310.03744) — LLaVA-1.5
- [Chen et al. — ShareGPT4V (arXiv:2311.12793)](https://arxiv.org/abs/2311.12793) — dataset ของ dense caption
- [Karamcheti et al. — Prismatic VLMs (arXiv:2402.07865)](https://arxiv.org/abs/2402.07865) — ablation ของ design space
- [Li et al. — LLaVA-OneVision (arXiv:2408.03326)](https://arxiv.org/abs/2408.03326) — รวม single-image, multi-image และ video ไว้ในโมเดลเดียว
