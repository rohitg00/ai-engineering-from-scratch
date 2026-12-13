# Fine-Tuning ด้วย LoRA และ QLoRA (Fine-Tuning with LoRA & QLoRA)

> การ full fine-tuning โมเดล 7B ต้องใช้ VRAM 56GB ซึ่งคุณไม่มี และบริษัทส่วนใหญ่ก็ไม่มีเช่นกัน LoRA ช่วยให้คุณ fine-tune โมเดลเดิมได้ภายใน 6GB โดยเทรนพารามิเตอร์น้อยกว่า 1% ซึ่งไม่ใช่การประนีประนอม เพราะคุณภาพใกล้เคียงกับ full fine-tuning ในงานส่วนใหญ่ ระบบนิเวศ fine-tuning แบบ open-source ทั้งหมดทำงานบนเทคนิคเดียวนี้

**Type:** Build
**Languages:** Python
**Prerequisites:** Phase 10, Lesson 06 (Instruction Tuning / SFT)
**Time:** ~75 minutes
**ที่เกี่ยวข้อง:** Phase 10 ครอบคลุมลูป SFT/DPO ตั้งแต่ศูนย์ บทเรียนนี้จะนำลูปเหล่านั้นไปเชื่อมกับชุดเครื่องมือ PEFT ปี 2026 (PEFT, TRL, Unsloth, Axolotl, LLaMA-Factory)

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เขียน LoRA โดยฉีดเมทริกซ์ adapter แบบ low-rank (A และ B) เข้าไปในชั้น attention ของโมเดลที่ผ่านการเทรนมาแล้ว
- คำนวณการประหยัดพารามิเตอร์ของ LoRA เทียบกับ full fine-tuning: rank $r$ ที่มีมิติ $d_{\text{model}}$ จะเทรนพารามิเตอร์ $2 \cdot r \cdot d$ ตัว แทนที่จะเป็น $d^2$ ตัว
- Fine-tune โมเดลด้วย QLoRA (base ที่ quantize เป็น 4-bit บวกกับ LoRA adapter) เพื่อให้พอดีกับหน่วยความจำของ GPU ระดับผู้บริโภค
- Merge น้ำหนัก LoRA กลับเข้าไปในโมเดลหลักเพื่อ deploy และเปรียบเทียบความเร็ว inference ทั้งแบบมีและไม่มี adapter

## ปัญหา (The Problem)

คุณมีโมเดลตั้งต้นคือ Llama 3 8B คุณต้องการให้มันตอบ ticket ของลูกค้าด้วยน้ำเสียงของบริษัทคุณ SFT คือคำตอบ แต่ SFT มีปัญหาเรื่องต้นทุน

Full fine-tuning อัปเดตทุกพารามิเตอร์ในโมเดล Llama 3 8B มี 8 พันล้านพารามิเตอร์ ใน fp16 แต่ละพารามิเตอร์ใช้ 2 bytes ซึ่งแค่โหลดน้ำหนักก็ต้องใช้ 16GB แล้ว ระหว่างการเทรนคุณยังต้องใช้ gradient (16GB), optimizer state ของ Adam (32GB สำหรับ momentum กับ variance) และ activation รวมแล้วประมาณ 56GB VRAM สำหรับโมเดล 8B ตัวเดียว

A100 80GB แทบจะใส่สิ่งนี้ได้ A100 สองตัวมีราคา $3-4/hour on cloud providers. Training for 3 epochs on 50,000 examples takes 6-10 hours. That's $30-40 ต่อการทดลองหนึ่งครั้ง ถ้าทดลอง 10 ครั้งเพื่อหา hyperparameter ที่ถูกต้อง คุณจะเสียเงินไป $400 ก่อนที่จะ deploy อะไรเลย

ถ้าขยับไปใช้ Llama 3 70B ตัวเลขจะเกินจริงมาก น้ำหนักอย่างเดียวก็ 140GB คุณต้องใช้คลัสเตอร์ และต้องจ่ายมากกว่า $100 ต่อการทดลองหนึ่งครั้ง

ยังมีปัญหาที่ลึกกว่านั้นอีก full fine-tuning แก้ไขทุกน้ำหนักในโมเดล ถ้าคุณ fine-tune ด้วยข้อมูล customer support โมเดลอาจสูญเสียความสามารถทั่วไปไป ปรากฏการณ์นี้เรียกว่า catastrophic forgetting โมเดลเก่งขึ้นในงานของคุณ แต่แย่ลงในทุกอย่างอื่น

คุณต้องการวิธีที่เทรนพารามิเตอร์น้อยลง ใช้หน่วยความจำน้อยลง และไม่ทำลายความรู้เดิมของโมเดล
## แนวคิด (The Concept)

### LoRA: การปรับตัวแบบอันดับต่ำ

Edward Hu และคณะที่ Microsoft เผยแพร่ LoRA ในเดือนมิถุนายน 2021 ข้อค้นพบหลักของงานวิจัยคือ การอัปเดตน้ำหนักระหว่าง fine-tune มีอันดับ (rank) ภายในที่ต่ำ คุณไม่จำเป็นต้องอัปเดตพารามิเตอร์ทั้ง 16.7 ล้านตัวในเมทริกซ์น้ำหนัก 4096x4096 ข้อมูลที่มีประโยชน์ในการอัปเดตสามารถถูกเก็บไว้ในเมทริกซ์ที่มี rank 16 หรือ 32 ได้

นี่คือคณิตศาสตร์ เลเยอร์ linear มาตรฐานคำนวณ:

```math
y = Wx
```

โดยที่ $W$ คือเมทริกซ์ขนาด $d_{\text{out}} \times d_{\text{in}}$ สำหรับ attention projection ขนาด 4096x4096 นั่นคือ 16,777,216 พารามิเตอร์

LoRA จะ freeze $W$ และเพิ่มการแยกย่อยแบบ low-rank เข้าไป:

```math
y = Wx + BAx
```

โดยที่ $B$ คือ $(d_{\text{out}} \times r)$ และ $A$ คือ $(r \times d_{\text{in}})$ ส่วน rank $r$ จะน้อยกว่า $d$ มาก โดยทั่วไปใช้ 8, 16 หรือ 32

สำหรับ $r=16$ บนเลเยอร์ขนาด 4096x4096:
- พารามิเตอร์เดิม: 4096 x 4096 = 16,777,216
- พารามิเตอร์ LoRA: (4096 x 16) + (16 x 4096) = 65,536 + 65,536 = 131,072
- ลดลงเหลือ: 131,072 / 16,777,216 = 0.78%

คุณเทรนพารามิเตอร์แค่ 0.78% และได้คุณภาพ 95-100% ของการ fine-tune เต็มรูปแบบ

```mermaid
graph LR
    X["Input x"] --> W["Frozen W (d x d)"]
    X --> A["A (r x d)"]
    A --> B["B (d x r)"]
    W --> Plus["+ (merge)"]
    B --> Plus
    Plus --> Y["Output y"]

    style W fill:#1a1a2e,stroke:#e94560,color:#fff
    style A fill:#0f3460,stroke:#16213e,color:#fff
    style B fill:#0f3460,stroke:#16213e,color:#fff
```

A ถูก initialize ด้วย Gaussian แบบสุ่ม ส่วน B ถูก initialize เป็นศูนย์ ผลคือส่วนที่มาจาก LoRA เริ่มต้นที่ศูนย์ โมเดลจึงเริ่มเทรนจากพฤติกรรมเดิม แล้วค่อยๆ เรียนรู้การปรับตัว

### ตัวคูณสเกล: Alpha

LoRA มี scaling factor $\alpha$ ที่ควบคุมว่าการอัปเดตแบบ low-rank จะส่งผลต่อ output มากแค่ไหน:

```math
y = Wx + \frac{\alpha}{r} \cdot BAx
```

เมื่อ $\alpha = r$ สเกลจะเท่ากับ 1 เท่า เมื่อ $\alpha = 2r$ (ค่าเริ่มต้นที่นิยมใช้) สเกลจะเท่ากับ 2 เท่า hyperparameter ตัวนี้ควบคุม learning rate ของเส้นทาง LoRA แยกต่างหากจาก learning rate หลัก

แนวทางปฏิบัติ:
- $\alpha = 2 \cdot \text{rank}$ เป็นธรรมเนียมที่ชุมชนใช้กันทั่วไป (งานวิจัยต้นฉบับใช้ $\alpha = \text{rank}$ ในการทดลองส่วนใหญ่)
- $\alpha = \text{rank}$ ให้สเกล 1 เท่า อนุรักษ์นิยมแต่เสถียร
- $\alpha$ ที่สูงขึ้นหมายถึงการอัปเดตต่อ step ที่ใหญ่ขึ้น ซึ่งอาจทำให้การลู่เข้าเร็วขึ้น หรืออาจทำให้ไม่เสถียร

### จะใช้ LoRA ที่ไหน

transformer มีเลเยอร์ linear จำนวนมาก คุณไม่จำเป็นต้องเพิ่ม LoRA ให้ทุกเลเยอร์ งานวิจัยต้นฉบับทดสอบการผสมผสานต่างๆ:

| เลเยอร์เป้าหมาย | พารามิเตอร์ที่เทรนได้ (7B) | คุณภาพ |
|--------------|----------------------|---------|
| q_proj อย่างเดียว | 4.7M | ดี |
| q_proj + v_proj | 9.4M | ดีกว่า |
| q_proj + k_proj + v_proj + o_proj | 18.9M | ดีที่สุดสำหรับ attention |
| linear ทั้งหมด (attention + MLP) | 37.7M | ได้เพิ่มเล็กน้อย, พารามิเตอร์เพิ่มเป็น 2 เท่า |

จุดที่คุ้มที่สุดสำหรับงานส่วนใหญ่คือ q_proj + v_proj ซึ่งเจาะจงที่ query และ value projection ใน self-attention ซึ่งควบคุมว่าโมเดลให้ความสนใจอะไร และดึงข้อมูลอะไรออกมา การเพิ่ม MLP ช่วยในงานที่ซับซ้อนอย่าง code generation แต่จะทำให้จำนวนพารามิเตอร์เพิ่มเป็นสองเท่า โดยได้ผลเพิ่มน้อยลงสำหรับงานที่ง่ายกว่า

### การเลือก rank

rank $r$ ควบคุมความสามารถในการแสดงผลของการปรับตัว:

| Rank | พารามิเตอร์ที่เทรนได้ (ต่อเลเยอร์) | เหมาะกับ |
|------|---------------------------|----------|
| 4 | 32,768 | classification แบบง่าย, sentiment |
| 8 | 65,536 | Q&A ในโดเมนเดียว, summarization |
| 16 | 131,072 | งานหลายโดเมน, instruction following |
| 32 | 262,144 | การให้เหตุผลที่ซับซ้อน, code generation |
| 64 | 524,288 | ได้ผลลดลงสำหรับงานส่วนใหญ่ |
| 128 | 1,048,576 | แทบไม่คุ้มค่า |

Hu และคณะแสดงให้เห็นว่า $r=4$ ก็ครอบคลุมการปรับตัวส่วนใหญ่สำหรับงานง่ายๆ แล้ว $r=8$ และ $r=16$ เป็นตัวเลือกที่ใช้กันมากที่สุดในทางปฏิบัติ การใช้ rank สูงกว่า $r=64$ แทบไม่ช่วยปรับปรุงคุณภาพ และเริ่มทำให้เสียข้อได้เปรียบด้านหน่วยความจำของ LoRA

### QLoRA: การควอนไทซ์ 4-bit + LoRA

Tim Dettmers และคณะที่ University of Washington เผยแพร่ QLoRA ในเดือนพฤษภาคม 2023 แนวคิดคือ ควอนไทซ์โมเดลฐานที่ freeze ไว้ให้เป็นความแม่นยำ 4-bit แล้วแนบ LoRA adapter ที่เป็น fp16 ไว้ด้านบน

วิธีนี้เปลี่ยนสมการหน่วยความจำอย่างมาก:

| วิธี | หน่วยความจำน้ำหนัก (7B) | หน่วยความจำตอนเทรน (7B) | GPU ที่ต้องใช้ |
|--------|-------------------|---------------------|-------------|
| Full fine-tune (fp16) | 14GB | ~56GB | 1x A100 80GB |
| LoRA (fp16 base) | 14GB | ~18GB | 1x A100 40GB |
| QLoRA (4-bit base) | 3.5GB | ~6GB | 1x RTX 3090 24GB |

QLoRA มีผลงานทางเทคนิคสามอย่าง:

**NF4 (Normal Float 4-bit)**: data type ใหม่ที่ออกแบบมาเฉพาะสำหรับน้ำหนักของ neural network น้ำหนักของ neural network มีการกระจายตัวใกล้เคียงกับ normal distribution NF4 วางระดับควอนไทซ์ทั้ง 16 ระดับไว้ที่ quantile ของ standard normal distribution ซึ่งเหมาะที่สุดในเชิงทฤษฎีสารสนเทศสำหรับข้อมูลที่กระจายแบบ normal วิธีนี้สูญเสียข้อมูลน้อยกว่า uniform 4-bit quantization (INT4) หรือ Float4 แบบมาตรฐาน

**Double quantization**: ค่าคงที่ของการควอนไทซ์เองก็กินหน่วยความจำ ทุกบล็อกของน้ำหนัก 64 ตัวต้องใช้ scale factor แบบ fp32 (4 bytes) สำหรับโมเดล 7B นั่นคือ 0.4GB เพิ่มเติม Double quantization จะควอนไทซ์ค่าคงที่เหล่านี้เป็น fp8 ทำให้ overhead ลดเหลือ 0.1GB แม้จะเล็กน้อย แต่เมื่อรวมกันก็มีผล

**Paged optimizers**: ระหว่างการเทรน สถานะของ optimizer (momentum และ variance ของ Adam) อาจเกินหน่วยความจำ GPU เมื่อใช้ sequence ที่ยาว Paged optimizers ใช้ unified memory ของ NVIDIA เพื่อย้าย optimizer state ไปยัง CPU RAM โดยอัตโนมัติเมื่อหน่วยความจำ GPU หมด และย้ายกลับมาเมื่อต้องใช้ วิธีนี้ป้องกัน OOM crash แต่แลกกับ throughput ที่ลดลงบ้าง

### คำถามเรื่องคุณภาพ

การลดพารามิเตอร์หรือควอนไทซ์ฐานโมเดลจะทำให้คุณภาพลดลงหรือไม่ ผลลัพธ์จากงานวิจัยหลายชิ้น:

| วิธี | MMLU (5-shot) | MT-Bench | HumanEval |
|--------|--------------|----------|-----------|
| Full fine-tune (Llama 2 7B) | 48.3 | 6.72 | 14.6 |
| LoRA r=16 | 47.9 | 6.68 | 14.0 |
| QLoRA r=16 (NF4) | 47.5 | 6.61 | 13.4 |
| QLoRA r=64 (NF4) | 48.1 | 6.70 | 14.2 |

LoRA ที่ $r=16$ ให้ผลต่างจาก full fine-tuning ไม่เกิน 1% ใน benchmark ส่วนใหญ่ QLoRA ที่ $r=16$ ลดลงอีกเพียงเศษเสี้ยวของเปอร์เซ็นต์ QLoRA ที่ $r=64$ แทบเท่ากับ full fine-tuning ขณะที่ใช้หน่วยความจำน้อยกว่า 90%

### ต้นทุนในโลกจริง

การ fine-tune Llama 3 8B กับตัวอย่าง 50,000 รายการ (3 epoch):

| วิธี | GPU | เวลา | ต้นทุน |
|--------|-----|------|------|
| Full fine-tune | 2x A100 80GB | 8 ชั่วโมง | ~$32 |
| LoRA r=16 | 1x A100 40GB | 4 ชั่วโมง | ~$8 |
| QLoRA r=16 | 1x RTX 4090 24GB | 6 ชั่วโมง | ~$5 |
| QLoRA r=16 (Unsloth) | 1x RTX 4090 24GB | 2.5 ชั่วโมง | ~$2 |
| QLoRA r=16 | 1x T4 16GB | 12 ชั่วโมง | ~$4 |

QLoRA บี GPU ผู้บริโภคตัวเดียวมีต้นทุนต่ำกว่าค่าอาหารกลางวัน นี่คือเหตุผลที่ชุมชน fine-tune โมเดล open-weight ระเบิดตัวในปี 2023 และทำไมทุก training framework ด้านล่างจึงใช้ QLoRA เป็นค่าเริ่มต้นในปี 2026

### สแตก PEFT ปี 2026

| Framework | คืออะไร | เลือกเมื่อ |
|-----------|-----------|-----------|
| **Hugging Face PEFT** | ไลบรารี LoRA/QLoRA/DoRA/IA3 มาตรฐาน | คุณต้องการควบคุมเองเต็มที่ และ training loop ของคุณใช้ `transformers.Trainer` อยู่แล้ว |
| **TRL** | trainer แบบ reinforcement-from-feedback ของ HF (SFT, DPO, GRPO, PPO, ORPO) | คุณต้องการ DPO/GRPO หลัง SFT สร้างบน PEFT |
| **Unsloth** | เขียน forward/backward pass ใหม่ด้วย Triton kernel | คุณต้องการความเร็วเพิ่ม 2-5 เท่า และใช้ VRAM ลดครึ่งหนึ่งโดยความแม่นยำไม่ลด ครอบคลุมตระกูล Llama/Mistral/Qwen |
| **Axolotl** | wrapper ที่ตั้งค่าด้วย YAML ครอบ PEFT + TRL + DeepSpeed + Unsloth | คุณต้องการการเทรนที่ทำซ้ำได้และควบคุมด้วย version |
| **LLaMA-Factory** | GUI/CLI/API ครอบ PEFT + TRL | คุณต้องการ fine-tune โดยไม่ต้องเขียนโค้ด รองรับมากกว่า 100 ตระกูลโมเดล |
| **torchtune** | recipe ของ PyTorch แบบ native ไม่มี `transformers` dependency | คุณต้องการ dependency น้อยที่สุด และองค์กรของคุณใช้ PyTorch เป็นมาตรฐานอยู่แล้ว |

กฎง่ายๆ: งานวิจัยหรือการทดลองครั้งเดียว → PEFT งาน production ที่ทำซ้ำได้ → Axolotl พร้อมเปิด Unsloth kernel สำหรับ prototype ที่ใช้แล้วทิ้ง → LLaMA-Factory

### การรวม adapter

หลังการเทรน คุณจะมีสองอย่าง คือโมเดลฐานที่ freeze ไว้ และ LoRA adapter ขนาดเล็ก (โดยทั่วไป 10-100MB) คุณทำได้สองทาง:

1. **เก็บแยกกัน**: โหลดโมเดลฐาน แล้วโหลด adapter ทับลงไป สลับ adapter สำหรับงานต่างๆ นี่คือวิธีที่คุณใช้เสิร์ฟ fine-tuned variant หลายตัวจากโมเดลฐานตัวเดียว

2. **รวมถาวร**: คำนวณ $W' = W + (\alpha/r) \cdot BA$ แล้วบันทึกผลลัพธ์เป็นโมเดลเต็มใหม่ โมเดลที่รวมแล้วจะมีขนาดเท่ากับต้นฉบับ ไม่มี overhead ตอน inference และไม่มี adapter ให้ต้องจัดการ

สำหรับการเสิร์ฟหลายงาน (adapter ของ customer support, adapter ของ code, adapter ของการแปล) ให้เก็บแยกกัน สำหรับการ deploy โมเดลเฉพาะทางตัวเดียว ให้รวม

เทคนิคการรวมขั้นสูงสำหรับการรวมหลาย adapter:

- **TIES-Merging** (Yadav et al. 2023): ตัดพารามิเตอร์ที่มีขนาดเล็กออก แก้ความขัดแย้งของเครื่องหมาย แล้วจึงรวม ช่วยลดการรบกวนระหว่าง adapter
- **DARE** (Yu et al. 2023): สุ่มทิ้งพารามิเตอร์ของ adapter ก่อนรวม แล้วปรับสเกลส่วนที่เหลือ ได้ผลดีเกินคาดในการรวมความสามารถ
- **Task arithmetic**: บวกหรือลบน้ำหนักของ adapter ตรงๆ การบวก adapter "code" กับ adapter "math" มักได้โมเดลที่เก่งทั้งสองด้าน

### เมื่อไม่ควร fine-tune

fine-tune เป็นตัวเลือกที่สาม ไม่ใช่ตัวเลือกแรก

**อันดับแรก: prompt engineering** เขียน system prompt ให้ดีขึ้น เพิ่มตัวอย่าง few-shot ใช้ chain-of-thought วิธีนี้ไม่มีต้นทุนและใช้เวลาเป็นนาที ถ้า prompting ทำให้ไปได้ถึง 80% แล้ว คุณน่าจะไม่ต้อง fine-tune

**อันดับสอง: RAG** ถ้าโมเดลต้องรู้เกี่ยวกับข้อมูลเฉพาะของคุณ (เอกสาร knowledge base แค็ตตาล็อกสินค้า) การดึงข้อมูล (retrieval) ถูกกว่าและดูแลรักษาได้ง่ายกว่าการฝังข้อมูลลงในน้ำหนัก ดูบทเรียนที่ 06

**อันดับสาม: fine-tuning** ใช้เมื่อคุณต้องการให้โมเดลยึดสไตล์ รูปแบบ หรือรูปแบบการให้เหตุผลเฉพาะ ซึ่งทำผ่าน prompting ไม่ได้ เมื่อต้องการ output ที่มีโครงสร้างสม่ำเสมอ เมื่อต้องการกลั่น (distill) โมเดลขนาดใหญ่ให้เป็นโมเดลขนาดเล็ก หรือเมื่อ latency สำคัญและคุณไม่สามารถรับ token เพิ่มเติมจาก few-shot prompting ได้

```mermaid
graph TD
    Start["Need better model behavior?"] --> PE["Try prompt engineering"]
    PE -->|"Works"| Done["Ship it"]
    PE -->|"Not enough"| RAG["Need external knowledge?"]
    RAG -->|"Yes"| RAGBuild["Build RAG pipeline"]
    RAG -->|"No, need style/format change"| FT["Fine-tune with LoRA/QLoRA"]
    RAGBuild -->|"Works"| Done
    RAGBuild -->|"Also need style change"| FT
    FT --> Done

    style Start fill:#1a1a2e,stroke:#e94560,color:#fff
    style Done fill:#0f3460,stroke:#16213e,color:#fff
```

```figure
lora-params
```
## สร้างเอง (Build It)

เราจะ implement LoRA ตั้งแต่ศูนย์ด้วย PyTorch ล้วน ไม่ใช้ library ใดๆ ไม่มีอะไรเบื้องหลังที่ซ่อนอยู่ คุณจะสร้าง LoRA layer, inject เข้าไปในโมเดล, เทรน และ merge น้ำหนักกลับคืน

### ขั้นที่ 1: LoRA Layer

```python
import torch
import torch.nn as nn
import math

class LoRALayer(nn.Module):
    def __init__(self, in_features, out_features, rank=8, alpha=16):
        super().__init__()
        self.rank = rank
        self.alpha = alpha
        self.scaling = alpha / rank

        self.A = nn.Parameter(torch.randn(in_features, rank) * (1 / math.sqrt(rank)))
        self.B = nn.Parameter(torch.zeros(rank, out_features))

    def forward(self, x):
        return (x @ self.A @ self.B) * self.scaling
```

A ถูก initialize ด้วยค่าสุ่มที่ปรับสเกลแล้ว ส่วน B ถูก initialize เป็นศูนย์ ผลคูณ BA จึงเริ่มต้นที่ศูนย์ ทำให้โมเดลเริ่มทำงานเหมือนเดิมกับโมเดลต้นฉบับ

### ขั้นที่ 2: Linear Layer ที่ห่อด้วย LoRA

```python
class LinearWithLoRA(nn.Module):
    def __init__(self, linear, rank=8, alpha=16):
        super().__init__()
        self.linear = linear
        self.lora = LoRALayer(
            linear.in_features, linear.out_features, rank, alpha
        )

        for param in self.linear.parameters():
            param.requires_grad = False

    def forward(self, x):
        return self.linear(x) + self.lora(x)
```

Linear layer ต้นฉบับถูก freeze ไว้ มีเพียงพารามิเตอร์ LoRA (A และ B) เท่านั้นที่เทรนได้

### ขั้นที่ 3: Inject LoRA เข้าไปในโมเดล

```python
def inject_lora(model, target_modules, rank=8, alpha=16):
    for param in model.parameters():
        param.requires_grad = False

    lora_layers = {}
    for name, module in model.named_modules():
        if isinstance(module, nn.Linear):
            if any(t in name for t in target_modules):
                parent_name = ".".join(name.split(".")[:-1])
                child_name = name.split(".")[-1]
                parent = dict(model.named_modules())[parent_name]
                lora_linear = LinearWithLoRA(module, rank, alpha)
                setattr(parent, child_name, lora_linear)
                lora_layers[name] = lora_linear
    return lora_layers
```

ขั้นแรก freeze พารามิเตอร์ทุกตัวในโมเดล จากนั้นไล่ดู model tree หา linear layer ที่ชื่อตรงกับ target ที่กำหนด แล้วแทนที่ด้วยเวอร์ชันที่ห่อด้วย LoRA เมทริกซ์ A และ B ของ LoRA คือพารามิเตอร์เดียวที่เทรนได้ในทั้งโมเดล

### ขั้นที่ 4: นับพารามิเตอร์

```python
def count_parameters(model):
    total = sum(p.numel() for p in model.parameters())
    trainable = sum(p.numel() for p in model.parameters() if p.requires_grad)
    frozen = total - trainable
    return {
        "total": total,
        "trainable": trainable,
        "frozen": frozen,
        "trainable_pct": 100 * trainable / total if total > 0 else 0
    }
```

### ขั้นที่ 5: Merge น้ำหนักกลับคืน

```python
def merge_lora_weights(model):
    for name, module in model.named_modules():
        if isinstance(module, LinearWithLoRA):
            with torch.no_grad():
                merged = (
                    module.lora.A @ module.lora.B
                ) * module.lora.scaling
                module.linear.weight.data += merged.T
            parent_name = ".".join(name.split(".")[:-1])
            child_name = name.split(".")[-1]
            if parent_name:
                parent = dict(model.named_modules())[parent_name]
            else:
                parent = model
            setattr(parent, child_name, module.linear)
```

หลัง merge แล้ว LoRA layer จะหายไป โมเดลมีขนาดเท่ากับโมเดลต้นฉบับ โดยการปรับแต่งถูกฝังอยู่ในน้ำหนักเรียบร้อยแล้ว ไม่มี overhead ตอน inference

### ขั้นที่ 6: จำลอง Quantization แบบ QLoRA

```python
def quantize_to_nf4(tensor, block_size=64):
    blocks = tensor.reshape(-1, block_size)
    scales = blocks.abs().max(dim=1, keepdim=True).values / 7.0
    scales = torch.clamp(scales, min=1e-8)
    quantized = torch.round(blocks / scales).clamp(-8, 7).to(torch.int8)
    return quantized, scales

def dequantize_from_nf4(quantized, scales, original_shape):
    dequantized = quantized.float() * scales
    return dequantized.reshape(original_shape)
```

ส่วนนี้จำลองการ quantize 4-bit โดยแมปน้ำหนักเข้าสู่ 16 ระดับแบบไม่ต่อเนื่องภายในบล็อกละ 64 ค่า QLoRA ในการใช้งานจริงใช้ library bitsandbytes เพื่อทำ NF4 แบบจริงบน GPU

### ขั้นที่ 7: Training Loop

```python
def train_lora(model, data, epochs=5, lr=1e-3, batch_size=4):
    optimizer = torch.optim.AdamW(
        [p for p in model.parameters() if p.requires_grad], lr=lr
    )
    criterion = nn.MSELoss()

    losses = []
    for epoch in range(epochs):
        epoch_loss = 0.0
        n_batches = 0
        indices = torch.randperm(len(data["inputs"]))

        for i in range(0, len(indices), batch_size):
            batch_idx = indices[i:i + batch_size]
            x = data["inputs"][batch_idx]
            y = data["targets"][batch_idx]

            output = model(x)
            loss = criterion(output, y)

            optimizer.zero_grad()
            loss.backward()
            optimizer.step()

            epoch_loss += loss.item()
            n_batches += 1

        avg_loss = epoch_loss / n_batches
        losses.append(avg_loss)

    return losses
```

### ขั้นที่ 8: Demo ฉบับเต็ม

```python
def demo():
    torch.manual_seed(42)
    d_model = 256
    n_classes = 10

    model = nn.Sequential(
        nn.Linear(d_model, 512),
        nn.ReLU(),
        nn.Linear(512, 512),
        nn.ReLU(),
        nn.Linear(512, n_classes),
    )

    n_samples = 500
    x = torch.randn(n_samples, d_model)
    y = torch.randint(0, n_classes, (n_samples,))
    y_onehot = torch.zeros(n_samples, n_classes).scatter_(1, y.unsqueeze(1), 1.0)

    data = {"inputs": x, "targets": y_onehot}

    params_before = count_parameters(model)

    lora_layers = inject_lora(
        model, target_modules=["0", "2"], rank=8, alpha=16
    )

    params_after = count_parameters(model)

    losses = train_lora(model, data, epochs=20, lr=1e-3)

    merge_lora_weights(model)
    params_merged = count_parameters(model)

    return {
        "params_before": params_before,
        "params_after": params_after,
        "params_merged": params_merged,
        "losses": losses,
    }
```

Demo นี้สร้างโมเดลขนาดเล็ก inject LoRA เข้าไปสองชั้น เทรน แล้ว merge น้ำหนักกลับคืน จำนวนพารามิเตอร์ที่เทรนได้จะลดลงจากทั้งหมดเหลือประมาณ 1% ระหว่างการเทรน LoRA จากนั้นจะกลับไปเป็นสถาปัตยกรรมเดิมหลังจาก merge

## นำไปใช้งาน (Use It)

ด้วยระบบนิเวศของ Hugging Face การทำ LoRA กับโมเดลจริงใช้โค้ดประมาณ 20 บรรทัด:

```python
from transformers import AutoModelForCausalLM, AutoTokenizer
from peft import LoraConfig, get_peft_model, TaskType

model = AutoModelForCausalLM.from_pretrained("meta-llama/Llama-3.1-8B")
tokenizer = AutoTokenizer.from_pretrained("meta-llama/Llama-3.1-8B")

lora_config = LoraConfig(
    task_type=TaskType.CAUSAL_LM,
    r=16,
    lora_alpha=32,
    lora_dropout=0.05,
    target_modules=["q_proj", "v_proj"],
)

model = get_peft_model(model, lora_config)
model.print_trainable_parameters()
```

สำหรับ QLoRA ให้เพิ่มการ quantize ด้วย bitsandbytes:

```python
from transformers import BitsAndBytesConfig

bnb_config = BitsAndBytesConfig(
    load_in_4bit=True,
    bnb_4bit_quant_type="nf4",
    bnb_4bit_compute_dtype=torch.bfloat16,
    bnb_4bit_use_double_quant=True,
)

model = AutoModelForCausalLM.from_pretrained(
    "meta-llama/Llama-3.1-8B",
    quantization_config=bnb_config,
    device_map="auto",
)

model = get_peft_model(model, lora_config)
```

เท่านี้ก็เรียบร้อย การเทรนยังเหมือนเดิม data pipeline ก็เหมือนเดิม ตอนนี้โมเดลพื้นฐานอยู่ในรูป 4-bit ส่วน LoRA adapter เทรนในรูป fp16 และทั้งหมดนี้ใช้ VRAM ไม่เกิน 6GB

สำหรับการเทรนด้วย Hugging Face Trainer:

```python
from transformers import TrainingArguments, Trainer
from datasets import load_dataset

dataset = load_dataset("tatsu-lab/alpaca", split="train[:5000]")

training_args = TrainingArguments(
    output_dir="./lora-llama",
    num_train_epochs=3,
    per_device_train_batch_size=4,
    gradient_accumulation_steps=4,
    learning_rate=2e-4,
    fp16=True,
    logging_steps=10,
    save_strategy="epoch",
    optim="paged_adamw_8bit",
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=dataset,
)

trainer.train()

model.save_pretrained("./lora-adapter")
```

Adapter ที่บันทึกไว้มีขนาด 10-100MB โมเดลพื้นฐานไม่ถูกแตะต้อง คุณสามารถแชร์ adapter บน Hugging Face Hub ได้โดยไม่ต้องแจกจ่ายโมเดลทั้งก้อน

## นำไปส่งมอบ (Ship It)

บทเรียนนี้ให้ผลลัพธ์ดังนี้:
- `outputs/prompt-lora-advisor.md` -- prompt ที่ช่วยคุณตัดสินใจเรื่อง LoRA rank, target module และ hyperparameter สำหรับงานเฉพาะของคุณ
- `outputs/skill-fine-tuning-guide.md` -- skill ที่สอน agent ถึง decision tree ว่าควร fine-tune เมื่อไหร่และอย่างไร

## แบบฝึกหัด (Exercises)

1. **การทดลอง ablation ของ rank** รัน demo ด้วย rank 2, 4, 8, 16, 32 และ 64 พล็อต loss สุดท้ายเทียบกับ rank หาจุด diminishing returns ที่การเพิ่ม rank เป็นสองเท่าไม่ทำให้ loss ลดลงครึ่งหนึ่งอีกต่อไป สำหรับงาน classification แบบง่ายบน feature ขนาด 256 มิติ ค่านี้ควรอยู่ราว r=8-16

2. **การเปรียบเทียบ target module** แก้ inject_lora ให้ target เฉพาะ layer "0", เฉพาะ layer "2", เฉพาะ layer "4" และทั้งสาม เทรนแต่ละ variant เป็นเวลา 20 epoch เปรียบเทียบความเร็วในการ converge และ loss สุดท้าย สิ่งนี้จำลองการตัดสินใจจริงระหว่างการ target q_proj, v_proj หรือ linear layer ทั้งหมด

3. **การวิเคราะห์ error ของ quantization** เอาเมทริกซ์น้ำหนักของโมเดลที่เทรนแล้วก่อนและหลัง quantize_to_nf4 / dequantize_from_nf4 คำนวณ mean squared error, max absolute error และ correlation ระหว่างน้ำหนักต้นฉบับกับน้ำหนักที่สร้างกลับมา ทดลองกับค่า block_size 32, 64, 128 และ 256

4. **การ serve หลาย adapter** เทรน LoRA adapter สองตัวบนข้อมูลคนละชุดย่อย (index คู่กับ index คี่) บันทึกทั้งสองตัว โหลดโมเดลพื้นฐานครั้งเดียว จากนั้นสลับ adapter และตรวจว่าแต่ละตัวให้ output ต่างกันเมื่อใส่ input เดียวกัน นี่คือวิธีที่ระบบใช้งานจริงให้บริการโมเดลที่ fine-tune หลายตัวจากโมเดลพื้นฐานตัวเดียว

5. **การเปรียบเทียบ inference แบบ merge กับแบบไม่ merge** เปรียบเทียบ output ของโมเดล LoRA ก่อนและหลัง merge_lora_weights กับ input 100 ตัวเดียวกัน ตรวจว่า output เหมือนกันภายใน floating-point tolerance 1e-5 จากนั้น benchmark ความเร็ว inference ของทั้งสองแบบ แบบ merge ควรเร็วกว่าเล็กน้อย เพราะเป็นการคูณเมทริกซ์เพียงครั้งเดียวแทนที่จะเป็นสองครั้ง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| LoRA | "การ fine-tune ที่มีประสิทธิภาพ" | Low-Rank Adaptation: freeze น้ำหนักพื้นฐาน เทรนเมทริกซ์ขนาดเล็กสองตัว A และ B ที่ผลคูณของมันประมาณการอัปเดตน้ำหนักเต็มรูปแบบ |
| QLoRA | "Fine-tune บนแล็ปท็อปก็ได้" | Quantized LoRA: โหลดโมเดลพื้นฐานใน 4-bit NF4 แล้วเทรน LoRA adapter ในรูป fp16 ซ้อนอยู่ด้านบน ทำให้ fine-tune โมเดล 7B ได้ใน VRAM 6GB |
| Rank (r) | "โมเดลเรียนรู้ได้มากแค่ไหน" | มิติภายในของเมทริกซ์ A และ B ควบคุมความสามารถในการแสดงออกเทียบกับจำนวนพารามิเตอร์ |
| Alpha | "learning rate ของ LoRA" | ค่าปรับสเกลที่ใช้กับ output ของ LoRA $\alpha/r$ ปรับสเกลสัดส่วนที่การปรับแต่งมีต่อ output สุดท้าย |
| NF4 | "การ quantize 4-bit" | Normal Float 4: data type 4-bit ที่มีระดับ quantization อยู่ที่ quantile ของการแจกแจงแบบปกติ เหมาะที่สุดสำหรับน้ำหนักของ neural network |
| Adapter | "ส่วนเล็กๆ ที่เทรนแล้ว" | เมทริกซ์ LoRA A และ B ที่บันทึกเป็นไฟล์แยก (10-100MB) โหลดซ้อนบนสำเนาใดก็ได้ของโมเดลพื้นฐาน |
| Target modules | "ควรใส่ LoRA ที่ layer ไหน" | linear layer เฉพาะ (q_proj, v_proj ฯลฯ) ที่ inject LoRA adapter เข้าไป |
| Merging | "ฝังเข้าไปเลย" | คำนวณ $W + (\alpha/r) \cdot BA$ แล้วแทนที่น้ำหนักเดิม ทำให้ไม่มี overhead ของ adapter ตอน inference |
| Paged optimizers | "อย่าให้ OOM ตอนเทรน" | ย้าย state ของ optimizer (โมเมนตัมและความแปรปรวนของ Adam) ไปยัง CPU เมื่อหน่วยความจำ GPU เต็ม |
| Catastrophic forgetting | "fine-tune แล้วพังทุกอย่างอื่น" | เมื่ออัปเดตน้ำหนักทั้งหมด ทำให้โมเดลสูญเสียความสามารถที่เคยเรียนรู้มาก่อน |

## อ่านเพิ่มเติม (Further Reading)

- Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models" (2021) -- paper ต้นฉบับที่เสนอวิธี low-rank decomposition ทดสอบกับ GPT-3 175B โดยใช้ rank ต่ำสุดเพียง 4
- Dettmers et al., "QLoRA: Efficient Finetuning of Quantized Language Models" (2023) -- เสนอ NF4, double quantization และ paged optimizers ทำให้ fine-tune โมเดล 65B บน GPU 48GB ตัวเดียวได้
- เอกสาร PEFT library (huggingface.co/docs/peft) -- library มาตรฐานสำหรับ LoRA, QLoRA และวิธี parameter-efficient อื่นๆ ในระบบนิเวศ Hugging Face
- Yadav et al., "TIES-Merging: Resolving Interference When Merging Models" (2023) -- เทคนิคการรวม LoRA adapter หลายตัวโดยไม่ให้คุณภาพลดลง
- [Rafailov et al., "Direct Preference Optimization: Your Language Model is Secretly a Reward Model" (NeurIPS 2023)](https://arxiv.org/abs/2305.18290) -- การพิสูจน์สมการของ DPO เป็นขั้นตอน preference-tuning ที่ตามหลัง SFT ไม่ต้องใช้ reward model
- [เอกสาร TRL](https://huggingface.co/docs/trl/) -- เอกสารอ้างอิงทางการสำหรับ `SFTTrainer`, `DPOTrainer`, `KTOTrainer` และจุดเชื่อมต่อกับ PEFT/bitsandbytes/Unsloth
- [เอกสาร Unsloth](https://docs.unsloth.ai/) -- fused kernel ที่ทำให้ throughput ในการ fine-tune เพิ่มเป็นสองเท่าและลดหน่วยความจำลงครึ่งหนึ่ง เป็นชั้นประสิทธิภาพที่อยู่ใต้ TRL
- [เอกสาร Axolotl](https://axolotl-ai-cloud.github.io/axolotl/) -- trainer แบบ multi-GPU สำหรับ SFT/DPO/QLoRA ที่ตั้งค่าด้วย YAML เป็นทางเลือก config-as-code แทนสคริปต์ที่เขียนเอง
