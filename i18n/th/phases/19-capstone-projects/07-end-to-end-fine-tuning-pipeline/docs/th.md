# Capstone 07 — ท่อไปป์ไลน์ Fine-Tuning แบบ End-to-End (จากข้อมูลสู่ SFT สู่ DPO สู่การเสิร์ฟ) (Capstone 07 — End-to-End Fine-Tuning Pipeline (Data to SFT to DPO to Serve))

> โมเดลระดับ 8B ที่เทรนด้วยข้อมูลของคุณเอง ปรับให้สอดคล้องกับความชอบของคุณด้วย DPO ทำ quantization, ใช้ speculative decoding และเสิร์ฟโดยวัดต้นทุนเป็น $/1M tokens ได้ สแตกโอเพนซอร์สปี 2026 ประกอบด้วย Axolotl v0.8, TRL 0.15, Unsloth สำหรับการทดลองซ้ำอย่างรวดเร็ว, GPTQ/AWQ/GGUF สำหรับ quantization และ vLLM 0.7 ร่วมกับ EAGLE-3 สำหรับการเสิร์ฟ เป้าหมายของ capstone คือรันทั้งท่อไปป์ไลน์แบบทำซ้ำได้ (ใส่ YAML เข้าไป ได้ endpoint ที่เสิร์ฟแล้วออกมา) และเผยแพร่ model card ตาม Model Openness Framework ปี 2026

**Type:** Capstone
**Languages:** Python (pipeline), TypeScript, YAML (configs), Bash (scripts)
**Prerequisites:** Phase 2 (ML), Phase 3 (DL), Phase 7 (transformers), Phase 10 (LLMs from scratch), Phase 11 (LLM engineering), Phase 17 (infrastructure), Phase 18 (safety)
**เฟสที่ใช้:** P2 · P3 · P7 · P10 · P11 · P17 · P18
**Time:** 35 hours

## ปัญหา (Problem)

ทีม AI จริงจังทุกทีมในปี 2026 มีท่อไปป์ไลน์ fine-tuning พร้อมใช้งานเสมอ ไม่ใช่เพราะพวกเขาส่งมอบ base model ระดับ frontier เอง แต่เพราะการปรับแต่งในขั้นปลายน้ำ ได้แก่ domain SFT, DPO กับ preference ที่มีป้ายกำกับ, draft model ที่ distill มาสำหรับ speculative decoding และการเสิร์ฟด้วย EAGLE-3 คือจุดที่ผลลัพธ์ที่วัดได้ดีที่สุดอยู่ Axolotl v0.8 รองรับ config SFT แบบหลาย GPU, TRL 0.15 รองรับ DPO และ GRPO, Unsloth ให้การทดลองซ้ำบน GPU ตัวเดียวที่รวดเร็ว และ vLLM 0.7 ร่วมกับ EAGLE-3 ช่วยเพิ่ม decode throughput ได้ 2-3 เท่าโดยคุณภาพไม่ตก เครื่องมือพร้อมใช้งานแล้ว ฝีมือจริงอยู่ที่ YAML, ความสะอาดของข้อมูล และวินัยในการประเมินผล

คุณจะรันโมเดล base ขนาด 8B ถึง 14B (Llama 3.1 8B, Qwen3 14B หรือ Gemma 3 12B) ผ่าน SFT แล้วตามด้วย DPO บนข้อมูลเฉพาะงาน จากนั้นทำ quantization เพื่อการเสิร์ฟ และวัดผลที่ได้รับเทียบกับ lm-evaluation-harness, RewardBench-2, MT-Bench-v2 และ MMLU-Pro คุณจะผลิต model card ตาม Model Openness Framework ปี 2026 ประเด็นสำคัญคือความสามารถในการทำซ้ำ: คำสั่งเดียวรันท่อไปป์ไลน์ทั้งหมดตั้งแต่ต้นจนจบอีกครั้งได้

## แนวคิด (Concept)

ท่อไปป์ไลน์มีห้าขั้นตอน **ข้อมูล**: dedup (MinHash / Datatrove), การกรองคุณภาพ (classifier แนว Nemotron-CC), การลบ PII, และการตรวจการปนเปื้อนระหว่าง split กับชุดทดสอบสาธารณะ **SFT**: YAML ของ Axolotl, ZeRO-3 บน 8xH100, cosine schedule, packed sequences, 2-3 epoch **DPO หรือ GRPO**: config ของ TRL, 1 epoch, คู่ preference ที่มนุษย์ติดป้ายหรือโมเดลเป็นผู้ตัดสิน และการปรับ beta **Quantize**: GPTQ + AWQ + GGUF เพื่อความยืดหยุ่นในการ deploy **Serve**: vLLM 0.7 ร่วมกับ EAGLE-3 speculative heads (หรือ SGLang พร้อม SpecForge), การ deploy บน K8s, HPA ที่ใช้ queue-wait เป็นเกณฑ์

ผลลัพธ์ที่ต้องส่งมอบคือ ablation: SFT อย่างเดียว เทียบกับ SFT+DPO เทียบกับ SFT+GRPO บนเบนช์มาร์กเฉพาะงานสามชุด เมตริกการเสิร์ฟ: tokens/s ที่ batch 1 / 8 / 32, อัตรา acceptance ของ EAGLE-3, $/1M tokens การประเมินความปลอดภัย: อัตราผ่านของ Llama Guard 4 Model card: การประเมินอคติ, seed สำหรับการทำซ้ำ, และลิขสิทธิ์ของข้อมูล

## สถาปัตยกรรม (Architecture)

```
raw data (HF datasets + internal)
    |
    v
Datatrove dedup + Nemotron-CC quality filter + PII scrub
    |
    v
split hygiene (MMLU-Pro contamination check)
    |
    v
Axolotl SFT config (YAML)  ---> 8xH100, ZeRO-3
    |
    v
TRL DPO / GRPO config       ---> 4xH100, 1 epoch
    |
    v
GPTQ + AWQ + GGUF quantize
    |
    v
vLLM 0.7 + EAGLE-3 speculative decoding
    |
    v
K8s deployment, HPA on queue-wait
    |
    v
lm-eval-harness + RewardBench-2 + MT-Bench-v2 + MMLU-Pro
    |
    v
model card (2026 MOF) + safety eval (Llama Guard 4)
```

## สแตก (Stack)

- ข้อมูล: Datatrove สำหรับ dedup, classifier แบบ Nemotron-CC สำหรับคุณภาพ, Presidio สำหรับ PII
- Base: Llama 3.1 8B, Qwen3 14B หรือ Gemma 3 12B
- SFT: Axolotl v0.8 พร้อม ZeRO-3, Flash Attention 3, packed sequences
- Preference tuning: TRL 0.15 สำหรับ DPO หรือ GRPO, Unsloth สำหรับการทดลองบน GPU ตัวเดียว
- Quantization: GPTQ (Marlin), AWQ, GGUF ผ่าน llama.cpp
- การเสิร์ฟ: vLLM 0.7 พร้อม EAGLE-3 speculative decoding (หรือ SGLang 0.4 + SpecForge)
- การประเมินผล: lm-evaluation-harness, RewardBench-2, MT-Bench-v2, MMLU-Pro
- การประเมินความปลอดภัย: Llama Guard 4, ShieldGemma-2
- โครงสร้างพื้นฐาน: Kubernetes + NVIDIA device plugin, HPA ที่ใช้เมตริก queue-wait
- Observability: W&B สำหรับการเทรน, Langfuse สำหรับ inference

```figure
ce-finetune-stages
```

## ลงมือสร้าง (Build It)

1. **ท่อไปป์ไลน์ข้อมูล** รัน dedup ของ Datatrove บนคอร์ปัสดิบ ใช้ classifier คุณภาพแนว Nemotron-CC เขียน Presidio เพื่อลบ PII แบ่ง train/val ด้วย seed ที่ระบุชัดเจน

2. **การตรวจการปนเปื้อน** สำหรับทุก validation split ให้คำนวณ MinHash เทียบกับชุดทดสอบของ MMLU-Pro, MT-Bench-v2 และ RewardBench-2 ปฏิเสธทุก split ที่มีส่วนซ้อนทับ

3. **Axolotl SFT** YAML ที่มี ZeRO-3, FA3 และ sequence packing เทรน 2-3 epoch บน 8xH100 บันทึก log ไปที่ W&B

4. **TRL DPO / GRPO** นำ checkpoint ของ SFT มาเทรน DPO หนึ่ง epoch บนคู่ preference (หรือ GRPO ที่มี verifiable reward สำหรับ math/code) ทดสอบค่า beta หลายค่า

5. **Quantize** ผลิต quant สามแบบ ได้แก่ GPTQ-INT4-Marlin, AWQ-INT4 และ GGUF-Q4_K_M สำหรับ llama.cpp บันทึกขนาดและ throughput โดยประมาณ

6. **เสิร์ฟด้วย speculative decoding** config ของ vLLM 0.7 พร้อม draft heads ของ EAGLE-3 ที่เทรนด้วย Red Hat Speculators วัด acceptance rate และ tail latency ที่ batch 1 / 8 / 32 รายงาน $/1M tokens เทียบกับ Anthropic / OpenAI บน eval ชุดเดียวกัน

7. **เมทริกซ์การประเมิน** รัน lm-eval-harness, RewardBench-2, MT-Bench-v2, MMLU-Pro บน base, SFT อย่างเดียว, SFT+DPO และ SFT+GRPO สร้างตารางผลลัพธ์

8. **การประเมินความปลอดภัย** อัตราผ่านของ Llama Guard 4 บน dev set และ output filter ของ ShieldGemma-2

9. **Model card** เทมเพลต MOF 2026: ข้อมูล, การเทรน, การประเมินผล, ความปลอดภัย, ลิขสิทธิ์ และส่วน reproducibility ที่มี YAML และ commit SHA

## นำไปใช้ (Use It)

```
$ ./pipeline.sh config/llama3.3-8b-domainX.yaml
[data]    300k deduped, 12k filtered, 280k accepted (seed=7)
[SFT]     3 epochs, 8xH100, 6h12m, val loss 1.42 -> 1.03
[DPO]     1 epoch, beta=0.08, 4xH100, 1h40m
[quant]   GPTQ-INT4 4.6 GB, AWQ-INT4 4.8 GB, GGUF-Q4_K_M 5.1 GB
[serve]   vLLM 0.7, EAGLE-3 acceptance 0.74, p99 126ms @ bs=8
[eval]    MMLU-Pro +3.2, MT-Bench-v2 +0.41, RewardBench-2 +0.08
[card]    model-card.md generated under 2026 MOF
```

## ส่งมอบ (Ship It)

`outputs/skill-finetuning-pipeline.md` อธิบายผลงานที่ต้องส่งมอบ คำสั่งเดียวรันข้อมูลผ่าน SFT ผ่าน DPO ผ่าน quant ผ่านการเสิร์ฟ ผ่านการประเมินผล และส่งออก model card พร้อม endpoint ที่เสิร์ฟแล้ว

| น้ำหนัก | เกณฑ์ | วัดอย่างไร |
|:-:|---|---|
| 25 | ผลต่างของการประเมินเทียบกับ base | ค่าที่เพิ่มขึ้นที่วัดได้บนงานเป้าหมาย (MMLU-Pro, MT-Bench-v2, เฉพาะงาน) |
| 20 | ความสามารถในการทำซ้ำของท่อไปป์ไลน์ | คำสั่งเดียวรันซ้ำตั้งแต่ต้นจนจบได้ด้วย seed เดิม |
| 20 | ความสะอาดของข้อมูล | อัตรา dedup, ความครอบคลุมของการลบ PII, การตรวจการปนเปื้อนผ่าน |
| 20 | ประสิทธิภาพการเสิร์ฟ | tokens/s ที่ bs=1/8/32, อัตรา acceptance ของ EAGLE-3, $/1M tokens |
| 15 | Model card + การประเมินความปลอดภัย | ความครบถ้วนของ MOF 2026 + อัตราผ่านของ Llama Guard 4 |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. รัน SFT อย่างเดียว เทียบกับ SFT+DPO เทียบกับ SFT+GRPO บนเบนช์มาร์กเฉพาะงานชุดเดียวกัน รายงานว่าวิธี preference ใดชนะและชนะมากน้อยเพียงใด

2. เปลี่ยน Llama 3.1 8B เป็น Qwen3 14B วัด $/1M tokens ที่คุณภาพเท่ากัน

3. วัด acceptance rate ของ EAGLE-3 บนข้อมูลเฉพาะโดเมนเทียบกับ ShareGPT ทั่วไป รายงานผลต่างและความหมายต่องบประมาณ latency

4. ใส่การปนเปื้อน 1% (ทำให้คำตอบของ MMLU-Pro รั่วเข้าไปในข้อมูลเทรน) แล้วรัน eval ใหม่ สังเกตว่าความแม่นยำของ MMLU-Pro กระโดดขึ้นอย่างไม่สมจริง สร้าง CI gate สำหรับการตรวจการปนเปื้อนที่จับเหตุการณ์นี้ได้

5. เพิ่ม LoRA SFT เป็นทางเลือกแทนการ fine-tune เต็มรูปแบบ วัดช่องว่างด้านคุณภาพที่ใช้หน่วยความจำน้อยลง 10 เท่า

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายจริง |
|------|-----------------|------------------------|
| Axolotl | "SFT trainer" | trainer แบบรวมศูนย์ที่ขับเคลื่อนด้วย YAML สำหรับ SFT, DPO และ distillation |
| TRL | "Preference tuner" | ไลบรารีของ Hugging Face สำหรับ DPO, GRPO, PPO บน LLM |
| GRPO | "Group-relative policy optimization" | สูตร RL ของ DeepSeek R1 ที่ใช้ verifiable reward |
| EAGLE-3 | "Speculative decoding draft" | draft heads ที่ทำนาย N token ล่วงหน้า โดย vLLM ตรวจสอบด้วยโมเดลเป้าหมาย |
| MOF | "Model Openness Framework" | มาตรฐานปี 2026 สำหรับให้คะแนนการเผยแพร่โมเดลด้านข้อมูล โค้ด และลิขสิทธิ์ |
| Contamination check | "Split hygiene" | การตรวจจับการรั่วของชุดทดสอบเข้าไปในข้อมูลเทรนด้วย MinHash |
| Acceptance rate | "EAGLE / MTP metric" | สัดส่วนของ token ที่ถูกร่างไว้ซึ่งโมเดลเป้าหมายยอมรับ |

## อ่านเพิ่มเติม (Further Reading)

- [เอกสารของ Axolotl](https://axolotl-ai-cloud.github.io/axolotl/) — trainer อ้างอิงสำหรับ SFT / DPO
- [เอกสารของ TRL](https://huggingface.co/docs/trl) — การ implement อ้างอิงของ DPO และ GRPO
- [Unsloth](https://github.com/unslothai/unsloth) — เอกสารอ้างอิงสำหรับการทดลองบน GPU ตัวเดียว
- [เปเปอร์ DeepSeek R1 (arXiv:2501.12948)](https://arxiv.org/abs/2501.12948) — วิธีการ GRPO
- [เอกสารของ vLLM + EAGLE-3](https://docs.vllm.ai) — สแตกการเสิร์ฟอ้างอิง
- [SGLang SpecForge](https://github.com/sgl-project/SpecForge) — trainer สำหรับ speculative decoding อีกทางเลือกหนึ่ง
- [Model Openness Framework (arXiv:2403.13784)](https://arxiv.org/abs/2403.13784): มาตรฐานการให้คะแนนการเผยแพร่แบบเปิด
- [lm-evaluation-harness](https://github.com/EleutherAI/lm-evaluation-harness) — ตัวรัน eval มาตรฐาน
