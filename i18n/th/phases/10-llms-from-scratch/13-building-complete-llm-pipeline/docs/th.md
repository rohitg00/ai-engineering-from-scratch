# การสร้าง LLM Pipeline ที่สมบูรณ์ (Building a Complete LLM Pipeline)

> ทุกอย่างตั้งแต่บทเรียนที่ 01 ถึง 12 คือหนึ่งขั้นตอนของ pipeline เดียวกัน บทเรียนนี้คือโครงที่รวมขั้นตอนเหล่านั้นให้เป็นการรันแบบ end-to-end ครั้งเดียว: tokenize, pre-train, scale, SFT, align, evaluate, quantize, serve คุณจะไม่ได้เทรนโมเดล 70B บนแล็ปท็อป สิ่งที่คุณจะได้สร้างคือ orchestration layer, manifest, eval gate และแผน rollback ที่ทีมแถวหน้าในปี 2026 ใช้ตัดสินใจว่าอะไรควรถูกปล่อยออกไป นี่คือโปรเจกต์ capstone

**Type:** Build
**Languages:** Python (stdlib), Rust
**Prerequisites:** All Phase 10 lessons 01-12
**Time:** ~120 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- เรียบเรียงบทเรียนก่อนหน้าทั้งสิบสองบท (บทเรียน tokenizer สองบท, data, pre-training, scaling, SFT, RLHF, DPO, CAI, eval, quantization, inference) ให้เป็นสเปกของ pipeline เดียวที่ทำซ้ำได้
- กำหนดข้อตกลงของ artifact ระหว่างแต่ละขั้น: แต่ละขั้นรับอะไรเข้ามา ผลิตอะไรออกไป และขั้นถัดไปตรวจสอบ input อย่างไร
- เขียน orchestrator ที่ติดตามการทดลอง hash artifact และควบคุมการตัดสินใจ ship ด้วย threshold ของ eval
- ออกแบบแผน rollback: artifact ใดรันซ้ำได้ถูก artifact ใดแพง และ checkpoint ที่เสียหายมีต้นทุนเท่าไร

## ปัญหา (The Problem)

บทเรียนก่อนหน้าแต่ละบทใช้งานได้จริง tokenizer ถูกเทรนแล้ว Tiny GPT ถูก pre-train แล้ว dataset สำหรับ SFT ถูกประกอบเสร็จแล้ว reward model ถูกเทรนแล้ว DPO ถูกรันแล้ว eval ถูกวัดผลแล้ว weights ที่ถูก quantize ถูก export แล้ว และ inference server ถูกเปิดขึ้นแล้ว แต่ละขั้นเป็น notebook แต่ละ notebook มีข้อตกลงของตัวเอง มี output path ของตัวเอง และมี seed ของตัวเอง

การรันเทรน frontier ไม่ใช่ notebook Llama 3 405B ใช้ 30 ล้านชั่วโมง H100 ในเวลาราว 54 วัน DeepSeek-V3 ใช้ราว 2.8 ล้านชั่วโมง H800 ในช่วงนั้น checkpoint ที่เสียหายเพียงอันเดียว การปนเปื้อนของ data เพียงครั้งเดียว หรือ eval ที่ถดถอยเพียงครั้งเดียว อาจทำให้ทีมเสียเวลาจริงไปหนึ่งสัปดาห์และงบ GPU ไปหนึ่งเดือน วิธีที่ทีมเอาตัวรอดได้คือการดูแลความสะอาดของ pipeline: ทุกขั้นมี input ที่กำหนดแน่นอน output ที่กำหนดแน่นอน manifest, hash และ gate

นี่คือโปรเจกต์ capstone คุณจะไม่ได้รัน pipeline แบบ end-to-end บนแล็ปท็อป คุณจะเขียน orchestrator ที่ประสานงานแต่ละขั้น manifest ที่อธิบายการรัน verifier ที่คุมการตัดสินใจ ship และ replay plan ที่ให้บุคคลที่สามรันงานของคุณซ้ำได้จากไฟล์เดียว โค้ดมีขนาดเล็ก แต่วินัยที่ต้องใช้นั้นใหญ่

รูปแบบนี้ขยายจาก 100M ถึง 1T พารามิเตอร์ได้โดยไม่ต้องเปลี่ยนแปลง ส่วนประกอบสี่อย่างเดียวกัน -- manifest, orchestrator, eval gate, artifact store -- ใช้รัน Llama 3 ได้ และใช้รัน GPT ที่คุณทำเล่นๆ ได้เช่นกัน ความต่างอยู่ที่ขนาดของตัวเลขใน config ของแต่ละขั้น ไม่ใช่รูปร่างของ pipeline
## แนวคิด (The Concept)

### ขั้นตอนทั้งสิบสองขั้น

ทุกบทเรียนใน Phase 10 คือหนึ่งขั้นตอน นี่คือกราฟความพึ่งพาทั้งหมด

```mermaid
graph TD
    S1["01 Tokenizer vocab"] --> S2["02 Trained tokenizer"]
    S2 --> S3["03 Sharded dataset"]
    S3 --> S4["04 Base model checkpoint"]
    S4 --> S5["05 Scaled training recipe"]
    S5 --> S6["06 SFT checkpoint"]
    S6 --> S7["07 Reward model + PPO policy"]
    S6 --> S8["08 DPO policy"]
    S7 --> S9["09 CAI / GRPO refined policy"]
    S8 --> S9
    S9 --> S10["10 Eval report"]
    S9 --> S11["11 Quantized weights"]
    S11 --> S12["12 Inference server"]
    S10 --> GATE["Ship gate"]
    S12 --> GATE

    style S1 fill:#1a1a2e,stroke:#e94560,color:#fff
    style S4 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style S9 fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#51cf66,color:#fff
```

ขั้นตอนที่ 07 และ 08 รันพร้อมกันได้ ส่วนขั้นตอนอื่นทั้งหมดเป็นความพึ่งพาแบบบังคับ การเปลี่ยนแปลงในขั้นตอนที่ 02 (tokenizer) จะทำให้ artifact ทุกตัวที่อยู่ปลายน้ำใช้ไม่ได้ ส่วนการเปลี่ยนแปลงในขั้นตอนที่ 10 (eval) จะกระทบเฉพาะการตัดสินใจ ship เท่านั้น

### ไฟล์ Manifest

Manifest คือไฟล์เดียวที่อธิบายการรันได้ครบถ้วนพอที่จะรันซ้ำได้ ผลลัพธ์ใดๆ ที่ pipeline สร้างขึ้นไม่ควรขึ้นกับสถานะที่ไม่ได้อยู่ใน manifest ฟิลด์เหล่านี้อาจดูน่าเบื่อ แต่จำเป็นต้องมีทั้งหมด

```
pipeline_version: 1.2.3
seed: 42
git_commit: a1b2c3d4
stages:
  01_tokenizer:
    recipe: bpe_32k
    input_hash: sha256:...
    output_hash: sha256:...
    wall_clock_sec: 3600
    cost_usd: 12
```

output hash ของขั้นตอนที่ N คือ input hash ของขั้นตอนที่ N+1 หากค่าใดไม่ตรงกัน pipeline จะหยุดทำงาน นี่คือวิธีที่ช่วยจับข้อมูลที่เสียหายตั้งแต่เนิ่นๆ และยังเป็นวิธีที่เพื่อนร่วมทีมที่อยู่อีกทวีปหนึ่งใช้ตรวจสอบว่าการรันซ้ำของขั้นตอนที่เป็น deterministic ให้ artifact เดียวกับของคุณหรือไม่

ในทางปฏิบัติ ทีมมักใช้ YAML schema ขนาดเล็กร่วมกับ manifest checker ที่เปรียบเทียบกับการรันที่สำเร็จครั้งก่อนหน้า ความต่างใดๆ นอกฟิลด์ที่คาดไว้ (ค่าใช้จ่าย, wall clock) ถือเป็นสัญญาณอันตราย

### การกำหนดชนิดของ Artifact

output ของแต่ละขั้นตอนคือ artifact ที่มีชนิดกำหนดไว้ ไม่ใช่ directory blob หรือ pickle แต่เป็นชนิดที่มีชื่อและ schema ที่รู้ล่วงหน้า

| ขั้นตอน | ชนิด Artifact | ฟิลด์สำคัญ |
|-------|--------------|-----------|
| 01-02 | Tokenizer | vocab.json, merges.txt, config.json, hash |
| 03 | Dataset | shards[], จำนวนแถว, จำนวน token, สถิติ dedup |
| 04-05 | Checkpoint | weights.safetensors, config.json, สถานะ optimizer, จำนวน step |
| 06 | SFT Model | checkpoint + สูตร SFT + สัดส่วนข้อมูล |
| 07 | Reward Model | checkpoint ของ RM + hash ของข้อมูล preference |
| 08-09 | Policy | checkpoint + hash ของ reference + beta + งบ KL ที่ใช้ไปแล้ว |
| 10 | Eval Report | คะแนน benchmark + ผลต่างการถดถอย + hash ของข้อมูล eval |
| 11 | Quantized Model | น้ำหนักที่ quantize แล้ว + ข้อมูล calibration + ผลต่างความแม่นยำเทียบกับ FP16 |
| 12 | Server Spec | endpoint + model hash + config + hook สำหรับ observability |

การกำหนดชนิดช่วยป้องกันความล้มเหลวที่พบบ่อยที่สุด คือการนำ output ของขั้นตอนที่ 08 ไปเป็น input ของขั้นตอนที่ 06 หรือส่งโมเดลที่เทรนด้วย DPO ผ่านเส้นทาง SFT Artifact ที่มีชนิดและ stage signature ที่มีชนิด ทำให้ข้อผิดพลาดเหล่านี้กลายเป็นความล้มเหลวตอน compile ไม่ใช่ความล้มเหลวในวันที่ห้า

### ด่าน Eval

การ ship ไม่ใช่แค่ "เทรนเสร็จแล้ว" แต่คือ "เทรนเสร็จแล้วและผ่านด่าน eval" ด่านนี้ต้องกำหนดไว้ก่อนเริ่มการรัน

```
gates:
  mmlu:      >= baseline + 0.5   # no regression
  humaneval: >= baseline + 1.0
  truthfulqa: >= baseline         # no drop
  safety_refusal_rate: <= 0.05
  kl_from_reference: <= 25.0
  cost_total_usd: <= 50000
```

ทุกด่านต้องเป็นเกณฑ์ตัวเลข ไม่มีด่านแบบ "ดูโอเค" ไม่มีการอนุมัติเชิงอัตวิสัย หากทุกด่านผ่าน artifact จะถูกทำเครื่องหมายว่าพร้อม ship หากด่านใดด่านหนึ่งไม่ผ่าน การรันจะถูกพักไว้จนกว่าผู้ตรวจที่ระบุชื่อจะ override อย่างชัดเจน และการ override นั้นเองก็จะถูกบันทึกไว้ใน manifest

มีด่านสองด่านที่จับความผิดพลาดร้ายแรงได้ส่วนใหญ่ ด่าน *regression* (โมเดลใหม่ต้องดีอย่างน้อยเท่ากับตัวก่อนหน้าใน core benchmark) จับบั๊กจากการเทรนได้ ด่าน *KL budget* (policy ที่ผ่านการ align แล้วต้องไม่เบี่ยงเบนจาก reference เกิน X) จับการ align ที่มากเกินไปได้ pipeline ระดับ production ทุกตัวมีทั้งสองด่าน

### ตัว Orchestrator

โค้ดชิ้นเล็กๆ ที่อ่าน manifest สั่งงานแต่ละขั้นตอน ติดตาม artifact และหยุดทำงานเมื่อละเมิดสัญญาใดๆ ไม่ใช่ Airflow ไม่ใช่ Kubeflow สำหรับความเรียบร้อยของ pipeline คุณต้องการสิ่งที่น่าเบื่อที่คุณเขียนขึ้นเอง

หน้าที่ของ orchestrator นั้นจำกัด:

1. แปลง DAG จาก manifest
2. สำหรับแต่ละขั้นตอน ตรวจว่า output ที่คาดไว้มีอยู่แล้วที่ hash ที่ถูกต้องหรือไม่ (ข้ามหากมี)
3. รันขั้นตอน เก็บ stdout/stderr วัด wall clock และค่าใช้จ่าย
4. ตรวจ output hash เทียบกับ input hash ที่ขั้นตอนปลายน้ำคาดไว้
5. เมื่อล้มเหลว ให้เขียน manifest บางส่วนที่ระบุขั้นตอนที่ล้มเหลวอย่างชัดเจน และออกด้วยค่าที่ไม่ใช่ศูนย์

โค้ดนี้มีประมาณ 200 บรรทัดของ Python และจะหน้าตาคล้ายไฟล์ `code/main.py` ในบทเรียนนี้ เบื้องหลัง pipeline จริงใช้ `torchrun` หรือ `ray` เพื่อรันแต่ละขั้นตอนบน cluster แต่ตัว orchestrator เองรันบนเครื่องเดียว

### การติดตาม Experiment และที่เก็บ Artifact

มีระบบภายนอกสองระบบที่เป็นแกนของ pipeline

**Experiment tracker (wandb, neptune, mlflow)** บันทึกกราฟ loss, metric ของ eval และ telemetry ของระบบในแต่ละขั้นตอน tracker คือที่ที่คุณไปดูเมื่อต้องเปรียบเทียบ run A กับ run B หลังผ่านไปสามสัปดาห์ ทีมส่วนใหญ่มักใช้ tracker แบบ hosted สำหรับงานนี้ เพราะการเขียนขึ้นเองจะเสียเวลาที่ควรใช้ไปกับการเทรน

**Artifact store (S3, R2, GCS)** คือ object store แบบ immutable สำหรับเก็บ checkpoint, dataset, tokenizer และ eval report โดย artifact ถูกระบุตำแหน่งด้วย hash ไม่ใช่ชื่อไฟล์ ชื่อไฟล์อย่าง `latest.pt` เป็นกับดักที่อันตราย ส่วน `ckpt-7b-step-20000-sha256:abc123.safetensors` คือสัญญา

orchestrator เขียนข้อมูลลงทั้งสองระบบ tracker มีไว้ให้คนดูกราฟ ส่วน artifact store มีไว้ให้ขั้นตอนถัดไปค้นหา input

### การประเมินค่าใช้จ่าย

การรันระดับ frontier มีตัวเลขค่าใช้จ่ายเป็นดอลลาร์กำกับอยู่เสมอ วินัยด้านงบประมาณเกิดขึ้นในสองจุด

**การประมาณก่อนรัน** จาก manifest ให้คำนวณ FLOPs ที่คาดไว้ (สำหรับ pre-training: 6 x params x tokens), ชั่วโมง GPU ที่คาดไว้ (FLOPs / peak throughput / utilization) และค่าใช้จ่ายเป็นดอลลาร์ตามอัตราการเช่าปัจจุบัน หากค่าประมาณเกินด่านงบประมาณ pipeline จะไม่ยอมเริ่มทำงาน

**การติดตามระหว่างรัน** wall clock และค่าใช้จ่ายของแต่ละขั้นตอนจะถูกบันทึกลงใน manifest หลังจบทุกขั้นตอนจะตรวจงบประมาณที่เหลือ หากขั้นตอนใดใช้เกินงบ ด่านของขั้นตอนถัดไปจะถูกประเมินด้วยงบที่เหลือใหม่ คุณจะไม่ต้องมารู้ว่าเงินหมดก็ตอนที่ VC โทรมาถาม

ค่าใช้จ่ายที่ Llama 3 รายงานสำหรับการ pre-training หลักคือ $61M. DeepSeek-V3 reported $5.6M อัตราส่วนนี้ส่วนใหญ่มาจากประสิทธิภาพของฮาร์ดแวร์และ mixture-of-experts -- แต่ค่าใช้จ่ายเฉพาะนั้นมองเห็นได้เพราะทั้งสองทีมติดตามค่าใช้จ่ายรายขั้นตอน ไม่ใช่รายการรัน

### Reproducibility กับ Determinism

สองคำนี้ไม่เหมือนกัน *Reproducible* หมายถึง manifest เดิม โค้ดเดิม และโครงสร้างพื้นฐานเดิม ให้ checkpoint ที่มี metric ปลายน้ำเทียบเท่ากัน *Deterministic* หมายถึง output ที่ bit เหมือนกันทุก bit

การเทรน LLM สมัยใหม่เป็น reproducible แต่ไม่ใช่ deterministic ลำดับการ reduce ของ distributed training, ความไม่ deterministic ของ GPU kernel (cuBLAS, flash-attn) และการปัดเศษจาก mixed precision รวมกันทำให้ค่า float ต่างกันในระดับ 1e-5 ระหว่างการรันแต่ละครั้ง เรื่องนี้ไม่เป็นไรสำหรับ metric สุดท้ายซึ่งไม่ขยับ แต่เป็นปัญหาร้ายแรงหากคุณพยายาม debug ด้วยการเปรียบเทียบระดับ bit วิธีแก้คือบันทึก input hash, output hash และ metric สำคัญของทุกขั้นตอน เมื่อรันซ้ำ hash จะตรงกันเฉพาะขั้นตอนที่เป็น deterministic เช่น การประมวลผลข้อมูลและ tokenization ขั้นตอนการเทรนจะเขียนน้ำหนักใหม่ ดังนั้น output hash ของมันจะเปลี่ยน สำหรับขั้นตอนเหล่านั้น การรันจะถือว่า "reproduced" เมื่อ metric สำคัญตรงกัน แม้ว่าน้ำหนักจะไม่เหมือนกันระดับ bit

```mermaid
graph LR
    M["Manifest v1.2.3"] --> O["Orchestrator"]
    O --> S["Stages 01 → 12"]
    S --> AS["Artifact Store\n(content-addressed)"]
    S --> ET["Experiment Tracker\n(metrics, curves)"]
    AS --> GATE["Eval Gate"]
    ET --> GATE
    GATE -->|pass| SHIP["Ship"]
    GATE -->|fail| ROLL["Rollback plan"]

    style M fill:#1a1a2e,stroke:#0f3460,color:#fff
    style GATE fill:#1a1a2e,stroke:#e94560,color:#fff
    style SHIP fill:#1a1a2e,stroke:#51cf66,color:#fff
    style ROLL fill:#1a1a2e,stroke:#c0392b,color:#fff
```

### แผนย้อนกลับ

ก่อนเริ่มการรัน ให้เขียนไว้ว่าจะเกิดอะไรขึ้นเมื่อขั้นตอนใดขั้นตอนหนึ่งล้มเหลว มีสามประเภท

- **รันซ้ำได้ถูก** (ชั่วโมง): tokenizer, eval, quantization, inference server แค่รันซ้ำ
- **ปานกลาง** (วัน): SFT, DPO, CAI เก็บ base model ไว้ และรันซ้ำเฉพาะขั้นตอน alignment
- **แพง** (สัปดาห์และหลายล้านดอลลาร์): pre-training แผนย้อนกลับในกรณีนี้ไม่ใช่ "รันซ้ำ" แต่คือ "ใช้ checkpoint ดีล่าสุด แล้วรันขั้นตอนปลายน้ำที่ถูกกว่าซ้ำด้วยข้อมูลที่แก้ไขแล้ว"

เนื่องจากความพึ่งพาระหว่างขั้นตอนมีการกำหนดชนิดและ hash ไว้ orchestrator จึงคำนวณชุดที่ต้องย้อนกลับได้โดยอัตโนมัติ: ทำให้ขั้นตอนที่ล้มเหลวและขั้นตอนลูกทั้งหมดใช้ไม่ได้ ความล้มเหลวที่ขั้นตอน 06 (SFT) จะทำให้ 06, 07, 08, 09, 10, 11, 12 ใช้ไม่ได้ ความล้มเหลวที่ขั้นตอน 11 (quantization) จะทำให้เฉพาะ 11 และ 12 ใช้ไม่ได้ การระบุสิ่งนี้ล่วงหน้าช่วยไม่ต้องด้นสดตอนทีมเหนื่อยล้าตอนตีสี่

### สูตรที่พบในระบบ Production ปี 2026

ทีม frontier ส่วนใหญ่ลงเอยที่โครงสร้างเดียวกัน

- Tokenizer: BPE ขนาด 128k พร้อม byte fallback เทรนด้วยข้อมูลหลายภาษาขนาดเล็กที่สมดุล
- Pre-training: 10-20T tokens ส่วนใหญ่เป็นเว็บ บวกโค้ด บวกข้อมูลสังเคราะห์ optimizer เป็น Muon หรือ AdamW ใช้ FSDP2 หรือ DeepSpeed ZeRO-3 gradient checkpointing น้ำหนัก BF16 และ master เป็น FP32
- SFT: instruction pair 500k-2M คู่ ผสมระหว่างข้อมูลที่มนุษย์เขียนและข้อมูลสังเคราะห์ พร้อม dedup อย่างเข้มงวดกับชุด eval
- Alignment: DPO หรือ CAI + GRPO ใช้ RLHF เฉพาะกรณีที่สัญญาณ preference มีหลายมิติเกินกว่าที่ DPO จะรับมือได้
- Eval: MMLU-Pro, MATH, HumanEval+, GPQA, SWE-Bench Verified, LiveBench และชุดข้อมูล held-out แบบส่วนตัวที่สาธารณชนไม่เคยเห็น
- Quantization: 4-bit ด้วย GPTQ หรือ AWQ สำหรับการ serve และ 8-bit สำหรับ safety eval ในกรณีที่ผลต่างความแม่นยำมีความสำคัญ
- Serving: vLLM, TensorRT-LLM หรือระบบที่พัฒนาเองภายในองค์กร Continuous batching, speculative decoding, KV cache eviction

ตัวเลขเปลี่ยนทุกหกเดือน แต่โครงสร้างไม่เปลี่ยน

```figure
beam-search
```
## เขียนโค้ด (Build It)

โค้ดของบทเรียนนี้คือ orchestrator และตัวตรวจสอบ manifest ไม่ใช่สคริปต์เทรนสิบสองตัว แต่ละ stage จำลองด้วย placeholder ที่สร้าง artifact เป็น output ซึ่งมีรูปร่างและ hash ที่ถูกต้อง การรัน orchestrator ตั้งแต่ต้นจนจบพิสูจน์ได้ว่าระบบท่อของ pipeline ทำงานได้ ก่อนที่คุณจะเสียเงินค่า GPU กับ stage จริง

ดูการเขียนฉบับเต็มได้ที่ `code/main.py` ส่วนสำคัญมีดังนี้

- `Manifest` dataclass: เวอร์ชันของ pipeline, seed, git commit, stage และ gate
- `Stage` dataclass: ชื่อ, ประเภท, input (hash), output (hash), wall clock และต้นทุน
- `Orchestrator.run()`: แก้ DAG, ส่งงานให้แต่ละ stage, ตรวจสอบ hash และอัปเดต manifest
- `EvalGate.check()`: อ่านค่า threshold, เปรียบเทียบกับรายงาน eval ล่าสุด และคืนค่า pass/fail
- `ArtifactStore` (stub ในหน่วยความจำ): put/get ด้วย hash จำลอง S3
- `CostTracker`: นับทั้งราย stage และสะสม และหยุดเมื่อเกินเพดาน

pipeline ใน `main.py` รัน placeholder สิบสอง stage สร้าง manifest และทดลองให้ eval gate ล้มเหลว เพื่อแสดงว่าการรันที่ถูกระงับ (held run) หน้าตาเป็นอย่างไร เปลี่ยน placeholder แต่ละตัวเป็นสคริปต์เทรนจริงจากบทเรียนที่เกี่ยวข้อง คุณก็จะได้โครงของ pipeline ระดับ frontier จริง

## ใช้งาน (Use It)

เวิร์กโฟลว์มาตรฐานมีสามคำสั่ง

```bash
python code/main.py plan    # validate manifest, compute cost estimate, print DAG
python code/main.py run     # execute stages, writing to manifest.out.yaml
python code/main.py gate    # read manifest.out.yaml, apply eval gates, ship-or-hold
```

เวอร์ชัน Rust รันขั้นตอน `plan` แบบเดียวกัน

```bash
rustc --edition 2021 -O code/main.rs -o /tmp/lesson && /tmp/lesson plan
```

รัน `plan` ก่อนทุกครั้ง บั๊กส่วนใหญ่ของ pipeline มักเจอตั้งแต่ตอน plan เช่น ไม่มี threshold ของ gate, hash ที่ล้าสมัย หรืองบเกิน การรัน `plan` ไม่เสียค่าใช้จ่าย แต่การรัน `run` แพง ดักจับบั๊กในฝั่งที่ถูกกว่าจะช่วยประหยัดเงินได้

output ของ `gate` เป็นได้ทั้ง `SHIP` หรือ `HOLD: <reason>` การรันที่ถูกระงับไม่ใช่ความล้มเหลว แต่เป็นจุดตัดสินใจ ผู้ตรวจสอบที่ระบุชื่อไว้จะ override (และบันทึกการ override ไว้) หรืออนุมัติให้ rollback

## ส่งมอบ (Ship It)

บทเรียนนี้สร้าง `outputs/skill-llm-pipeline-reviewer.md` ป้อน manifest ของ pipeline ที่เสนอเข้าไป แล้วมันจะตรวจสัญญาทั้งหมด ได้แก่ การกำหนดประเภทของ stage, hash chain, gate, แผน rollback และการประเมินต้นทุน มันจะปฏิเสธการอนุมัติ manifest ที่ไม่มี eval gate, มี KL budget ที่ไม่มีขอบเขต หรือมีการรันที่ปนข้อมูล eval กับข้อมูลเทรนเข้าด้วยกัน

## แบบฝึกหัด (Exercises)

1. ขยาย orchestrator ให้รองรับการรัน stage 07 และ 08 แบบขนาน ใช้โมดูล `concurrent.futures` ของ stdlib ยืนยันว่า manifest สุดท้ายบันทึก output ของทั้งสอง stage และ input hash ของ stage 09 เป็นผลรวมแบบ deterministic ของทั้งสอง

2. เพิ่ม gate "ตรวจสอบ contamination" โดยรับ hash ของ eval dataset และ shard ของ training dataset แล้วคำนวณส่วนที่ซ้อนทับกัน (จับคู่สตริงแบบตรงทุกตัวอักษรหรือจับคู่ 13-gram) gate จะล้มเหลวถ้าส่วนที่ซ้อนทับเกิน 0.1% ป้อน training set ที่ปนเปื้อนเข้าไป แล้วยืนยันว่า gate ระงับการรัน

3. เขียนตัวประเมินต้นทุนจากหลักการพื้นฐาน สำหรับ stage 04 (pre-training) ให้ประเมิน FLOPs เป็น 6 x params x tokens สมมติ MFU (model FLOPs utilization) 40% บน H100 ที่ 989 TFLOPs BF16 ในราคา $2.50/GPU-hour รายงานค่าประเมินสำหรับโมเดล 7B ที่เทรนด้วย 2T token แล้วเปรียบเทียบกับตัวเลขที่ Llama 2 เผยแพร่

4. สร้าง partial rollback จำลองความล้มเหลวที่ stage 09 (CAI) จากนั้นรัน stage 09 ถึง 12 ใหม่ โดยคง 01-08 ไว้ใน cache orchestrator ควรตรวจพบ artifact ที่แคชไว้จาก hash แล้วข้ามไป วัด wall-clock ที่ประหยัดได้เทียบกับการรันใหม่ทั้งหมด

5. เพิ่ม observability ส่ง OpenTelemetry span ของแต่ละ stage พร้อม attribute ของ params, token ที่เห็น, loss และต้นทุน ส่ง span ไปยัง collector ในเครื่อง จุดประสงค์ไม่ใช่ dashboard แต่คือให้ตรวจสอบสถานะของทุก stage ย้อนกลับได้จาก trace ID เดียว

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|----------------------|
| Manifest | "ไฟล์สูตร" | YAML หรือ JSON ที่อธิบายเวอร์ชันของ pipeline, seed, config ของแต่ละ stage และ threshold ของ gate ซึ่งพอที่จะรันซ้ำได้ |
| Content-addressed | "อ้างอิงด้วย hash ไม่ใช่ชื่อ" | เก็บ artifact ด้วย SHA-256 ของเนื้อหา ทำให้ไม่มีทางสับสนระหว่างเวอร์ชัน A กับเวอร์ชัน B |
| Eval gate | "เกณฑ์การปล่อย" | threshold ที่เป็นตัวเลขของเมตริก benchmark และคะแนนความปลอดภัย ซึ่งต้องผ่านก่อนที่ artifact จะถูกระบุว่าพร้อมปล่อย |
| KL budget | "alignment เบี่ยงไปไกลแค่ไหน" | เพดานของ $\mathrm{KL}(\text{policy} \Vert \text{reference})$ สะสมตลอด stage ของ alignment ที่บังคับใช้เป็น gate |
| MFU | "ใช้ GPU ไปได้เท่าไร" | Model FLOPs Utilization คือ FLOPs ที่ทำได้จริงหารด้วยค่าสูงสุดตามทฤษฎี โดยทั่วไป 40% ที่ขนาด 70B และ 55% ที่ขนาด 7B |
| Rollback plan | "สิ่งที่ทำเมื่อระบบพัง" | ชุดการกระทำที่เขียนไว้ล่วงหน้าของแต่ละ stage เมื่อล้มเหลว ได้แก่ รันซ้ำ, fall back หรือเทรนใหม่ด้วย input ที่แก้ไข |
| Orchestrator | "ผู้ควบคุมวง" | process ที่อ่าน manifest, ส่งงานให้แต่ละ stage, ตรวจสอบ hash และหยุดเมื่อมีการละเมิดสัญญา |
| Artifact store | "S3 แบบมีเวอร์ชันสำหรับน้ำหนัก" | object store แบบ content-addressed ที่แก้ไขไม่ได้ เป็นแหล่งข้อมูลจริงแหล่งเดียวของ checkpoint, dataset และรายงาน eval |
| Reproducible | "รันซ้ำแล้วได้เมตริกเท่าเดิม" | น้ำหนักระดับบิตต่างกัน แต่เมตริกปลายทางเทียบเท่ากัน ซึ่งเป็นเป้าหมายที่เป็นจริงสำหรับการเทรน LLM แบบ distributed |
| Cost gate | "ห้ามเกิน X" | การประเมินต้นทุนก่อนรันร่วมกับตัวติดตามระหว่างรัน โดย pipeline จะไม่เริ่มทำงานถ้าค่าประเมินเกินงบ |

## อ่านเพิ่มเติม (Further Reading)

- [Dubey et al., 2024 -- "The Llama 3 Herd of Models"](https://arxiv.org/abs/2407.21783) -- คำอธิบายสาธารณะที่ละเอียดที่สุดของ pipeline ระดับ frontier ครอบคลุมข้อมูล การเทรน alignment และ eval
- [DeepSeek-AI, 2024 -- "DeepSeek-V3 Technical Report"](https://arxiv.org/abs/2412.19437) -- pipeline ที่เน้นประสิทธิภาพเป็นหลัก ด้วยต้นทุนราว 1/10 ของการเทรนระดับ Llama 3
- [Kaplan et al., 2020 -- "Scaling Laws for Neural Language Models"](https://arxiv.org/abs/2001.08361) -- ความสัมพันธ์ดั้งเดิมของ scaling ระหว่าง compute, data และ params
- [Hoffmann et al., 2022 -- "Training Compute-Optimal Large Language Models (Chinchilla)"](https://arxiv.org/abs/2203.15556) -- ข้อแก้ไขต่อ Kaplan ที่ปรับเทียบงบข้อมูลสมัยใหม่ใหม่
- [PyTorch FSDP2 documentation](https://pytorch.org/docs/stable/fsdp.html) -- primitive สำหรับการเทรนแบบ distributed ที่มาแทน FSDP1 ใน PyTorch 2.4+
- [Weights & Biases LLM Reports](https://wandb.ai/site/solutions/llms/) -- manifest จริงและ output จาก experiment tracker ของการรัน LLM โอเพนซอร์ส ใช้เป็นแม่แบบให้ลอกได้
