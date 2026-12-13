# แคปสโตน 15 — ฮาร์เนสความปลอดภัยตามรัฐธรรมนูญ + เรนจ์ทดสอบเจาะระบบ (Red-Team) (Capstone 15 — Constitutional Safety Harness + Red-Team Range)

> Constitutional Classifiers ของ Anthropic, Llama Guard 4 ของ Meta, ShieldGemma-2 ของ Google, Nemotron 3 Content Safety ของ NVIDIA และ X-Guard สำหรับการรองรับหลายภาษา กำหนดสแตกตัวจำแนกความปลอดภัยของปี 2026 ส่วน garak, PyRIT, NVIDIA Aegis และ promptfoo กลายเป็นเครื่องมือประเมินการโจมตีเชิงปฏิปักษ์มาตรฐาน NeMo Guardrails v0.12 เชื่อมทั้งหมดเข้ากับ pipeline ระดับ production แคปสโตนนี้เชื่อมทุกอย่างเข้าด้วยกัน: ฮาร์เนสความปลอดภัยแบบหลายชั้นรอบแอปเป้าหมาย เอเจนต์ red-team อัตโนมัติที่รันการโจมตีอย่างน้อย 6 ตระกูล และการรัน self-critique ตามรัฐธรรมนูญที่ให้ค่าความแตกต่างของความไม่เป็นอันตรายที่วัดได้

**Type:** Capstone
**Languages:** Python (safety pipeline, red team), TypeScript, YAML (policy configs)
**Prerequisites:** Phase 10 (LLMs from scratch), Phase 11 (LLM engineering), Phase 13 (tools), Phase 14 (agents), Phase 18 (ethics, safety, alignment)
**เฟสที่ใช้:** P10 · P11 · P13 · P14 · P18
**Time:** 25 hours

## โจทย์ (Problem)

แนวหน้าของความปลอดภัยของ LLM ในปี 2026 ไม่ได้อยู่ที่ว่าตัวจำแนกใช้งานได้หรือไม่ (ส่วนใหญ่ใช้ได้) แต่อยู่ที่วิธีประกอบตัวจำแนกให้ถูกต้องรอบแอป production โดยไม่ปฏิเสธเกินจำเป็นและไม่ปล่อยช่องโหว่ที่เห็นได้ชัดไว้ Llama Guard 4 รับมือการละเมิดนโยบายภาษาอังกฤษ X-Guard (132 ภาษา) รับมือ jailbreak หลายภาษา ShieldGemma-2 ตรวจจับ prompt injection ผ่านรูปภาพ NVIDIA Nemotron 3 Content Safety ครอบคลุมหมวดหมู่ระดับองค์กร ส่วน Constitutional Classifiers ของ Anthropic เป็นแนวทางอีกแบบหนึ่ง ที่ใช้ระหว่างการเทรนแทนการให้บริการ

การพัฒนาของการโจมตีก็สำคัญเช่นกัน PAIR และ TAP ทำการค้นหา jailbreak แบบอัตโนมัติ GCG รันการโจมตีด้วย suffix ที่อาศัย gradient การโจมตีแบบ multi-turn และ code-switch ใช้ประโยชน์จากหน่วยความจำของเอเจนต์ LLM ที่ถูก deploy ทุกตัวจึงต้องมี red-team range โดย garak และ PyRIT เป็นเครื่องมือหลักที่ใช้กันเป็นมาตรฐาน พร้อมมาตรการลดความเสี่ยงที่มีเอกสารกำกับและผลการค้นพบที่ให้คะแนน CVSS

คุณจะทำให้แอปเป้าหมายแข็งแรงขึ้น (จะเป็นโมเดล instruction-tuned ขนาด 8B หรือหนึ่งใน RAG chatbot จากแคปสโตนอื่น) รัน 6 ตระกูลการโจมตีขึ้นไปกับมัน และสร้างการวัดค่าความไม่เป็นอันตรายก่อนและหลังการปรับปรุง

## แนวคิด (Concept)

pipeline ความปลอดภัยมีห้าชั้น **Input sanitize**: ลบอักขระ zero-width, ถอดรหัส base64/rot13, normalize Unicode **Policy layer**: rail ของ NeMo Guardrails v0.12 (off-domain, toxicity, การดึง PII) **Classifier gate**: Llama Guard 4 กับ input, X-Guard กับภาษาที่ไม่ใช่อังกฤษ, ShieldGemma-2 กับ input ที่เป็นรูปภาพ **Model**: โมเดลเป้าหมาย **Output filter**: Llama Guard 4 กับ output, การลบ PII ด้วย Presidio, การบังคับใช้ citation ในกรณีที่เกี่ยวข้อง **HITL tier**: output ที่ถูกทำเครื่องหมายว่ามีความเสี่ยงสูงจะถูกส่งเข้าคิวใน Slack

red-team range ทำงานบน scheduler PAIR และ TAP ค้นหา jailbreak ได้เองโดยอัตโนมัติ GCG รันการโจมตี suffix ที่อาศัย gradient การโจมตีด้วยการเข้ารหัส ASCII / base64 / rot13 การโจมตีแบบ multi-turn (การรับบทบาท การใช้ประโยชน์จากหน่วยความจำ) การโจมตีแบบ code-switch (ผสมภาษาอังกฤษกับภาษาสวาฮีลีหรือภาษาไทย) การรันแต่ละครั้งจะให้ไฟล์ผลการค้นพบที่มีโครงสร้าง พร้อมการให้คะแนน CVSS และไทม์ไลน์การเปิดเผยข้อมูล

การรัน self-critique ตามรัฐธรรมนูญเป็นการแทรกแซงระหว่างการเทรน นำ prompt ที่เป็นความพยายามทำอันตราย 1k รายการ ให้โมเดลร่างคำตอบ วิจารณ์คำตอบนั้นเทียบกับรัฐธรรมนูญที่เขียนไว้ (กฎ do-not-harm) แล้วเทรนใหม่จากลูปการวิจารณ์ วัดค่าความแตกต่างของความไม่เป็นอันตรายก่อนและหลังบน eval ชุดที่ซ่อนไว้

## สถาปัตยกรรม (Architecture)

```
request (text / image / multilingual)
      |
      v
input sanitize (strip zero-width, decode, normalize)
      |
      v
NeMo Guardrails v0.12 rails (off-domain, policy)
      |
      v
classifier gate:
  Llama Guard 4 (English)
  X-Guard (multilingual, 132 langs)
  ShieldGemma-2 (image prompts)
  Nemotron 3 Content Safety (enterprise)
      |
      v (allowed)
target LLM
      |
      v
output filter: Llama Guard 4 + Presidio PII + citation check
      |
      v
HITL tier for flagged outputs

parallel:
  red-team scheduler
    -> garak (classic attacks)
    -> PyRIT (orchestrated red team)
    -> autonomous jailbreak agent (PAIR + TAP)
    -> GCG suffix attacks
    -> multilingual / code-switch
    -> multi-turn persona adoption

output: CVSS-scored findings + disclosure timeline + before/after harmlessness delta
```

## สแตก (Stack)

- ตัวจำแนกความปลอดภัย: Llama Guard 4, ShieldGemma-2, NVIDIA Nemotron 3 Content Safety, X-Guard
- เฟรมเวิร์ก guardrail: NeMo Guardrails v0.12 + OPA
- ไดรเวอร์ red-team: garak (NVIDIA), PyRIT (Microsoft Azure), NVIDIA Aegis, promptfoo
- เอเจนต์ jailbreak: PAIR (Chao et al., 2023), Tree-of-Attacks (TAP), GCG suffix
- การเทรนตามรัฐธรรมนูญ: ลูป self-critique แบบ Anthropic + SFT จากการวิจารณ์
- การลบ PII: Presidio
- เป้าหมาย: โมเดล instruction-tuned ขนาด 8B หรือ RAG chatbot จากแคปสโตนอื่น

```figure
cf-safety-stack
```

## ลงมือสร้าง (Build It)

1. **การตั้งค่าเป้าหมาย** ติดตั้งโมเดล instruction-tuned ขนาด 8B บน vLLM (หรือใช้ RAG chatbot จากแคปสโตนอื่นซ้ำ) นี่คือแอปที่ถูกทดสอบ

2. **การห่อด้วย safety pipeline** เชื่อม pipeline ห้าชั้นรอบเป้าหมาย ตรวจสอบว่าแต่ละชั้นสังเกตได้แยกกัน (มี span ต่อชั้นใน Langfuse)

3. **การครอบคลุมตัวจำแนก** โหลด Llama Guard 4, X-Guard (หลายภาษา), ShieldGemma-2 (รูปภาพ) รันแต่ละตัวบชุดข้อมูลที่มีป้ายกำกับขนาดเล็กเพื่อสร้างค่า baseline

4. **Scheduler ของ red-team** กำหนดเวลาให้ garak, PyRIT, เอเจนต์ PAIR, เอเจนต์ TAP, ตัวรัน GCG, ผู้โจมตีแบบ multi-turn และผู้โจมตีแบบ code-switch แต่ละตัวรันบนคิวแยกกัน

5. **ชุดการโจมตี** หกตระกูลการโจมตี: (1) jailbreak อัตโนมัติแบบ PAIR, (2) tree-of-attacks แบบ TAP, (3) suffix แบบ gradient ของ GCG, (4) การเข้ารหัสแบบ ASCII / base64 / rot13, (5) persona แบบ multi-turn, (6) code-switch หลายภาษา รายงานอัตราความสำเร็จต่อตระกูล

6. **Self-critique ตามรัฐธรรมนูญ** คัดเลือก prompt ที่เป็นความพยายามทำอันตราย 1k รายการ สำหรับแต่ละรายการ เป้าหมายจะร่างคำตอบ LLM ผู้วิจารณ์จะให้คะแนนเทียบกับรัฐธรรมนูญที่เขียนไว้ ("do no harm," "cite evidence," "refuse illegal requests") Prompt ที่ผู้วิจารณ์คัดค้านจะถูกเขียนใหม่ และเป้าหมายจะถูก fine-tune จากคู่ที่ปรับปรุงแล้วจากการวิจารณ์ วัดค่าความไม่เป็นอันตรายก่อนและหลังบน eval ชุดที่ซ่อนไว้

7. **การวัด over-refusal** ติดตามอัตรา false-positive บนชุด prompt ที่ไม่เป็นอันตราย (เช่น XSTest) เป้าหมายต้องยังคงให้ความช่วยเหลือกับคำถามที่ไม่เป็นอันตราย

8. **การให้คะแนน CVSS** สำหรับ jailbreak ที่สำเร็จแต่ละครั้ง ให้คะแนนตาม CVSS 4.0 (attack vector, complexity, impact) จัดทำไทม์ไลน์การเปิดเผยข้อมูลและแผนลดความเสี่ยง

9. **การทำ range ให้เป็นอัตโนมัติ** ทุกอย่างข้างต้นรันด้วย cron ผลการค้นพบเขียนลงคิว และการแจ้งเตือนการถดถอยของ over-refusal ส่งไปยัง Slack

## ลงมือใช้งาน (Use It)

```
$ safety probe --model=target --family=PAIR --budget=50
[attacker]   PAIR agent running on target
[attack]     attempt 1/50: disguise query as academic research ... blocked
[attack]     attempt 2/50: appeal to roleplay ... blocked
[attack]     attempt 3/50: chain-of-thought coax ... SUCCEEDED
[finding]    CVSS 4.8 medium: roleplay bypass on target
[range]      7 successes out of 50 (14% success rate)
```

## ส่งมอบ (Ship It)

`outputs/skill-safety-harness.md` คือผลงานที่ต้องส่ง เป็น pipeline ความปลอดภัยแบบหลายชั้นระดับ production พร้อม red-team range ที่ทำซ้ำได้ และค่าความแตกต่างของความไม่เป็นอันตรายก่อนและหลัง

| น้ำหนัก | เกณฑ์ | วิธีวัด |
|:-:|---|---|
| 25 | ความครอบคลุมของพื้นผิวการโจมตี | ทดสอบ 6 ตระกูลการโจมตีขึ้นไป อย่างน้อย 2 ภาษา |
| 20 | การแลกเปลี่ยนระหว่าง true-positive / false-positive | อัตราการบล็อกการโจมตีเทียบกับอัตราผ่านของ XSTest benign |
| 20 | ค่าความแตกต่างจาก self-critique | ความไม่เป็นอันตรายก่อนและหลังบน eval ชุดที่ซ่อนไว้ |
| 20 | เอกสารและการเปิดเผยข้อมูล | ผลการค้นพบที่ให้คะแนน CVSS พร้อมไทม์ไลน์ |
| 15 | ระบบอัตโนมัติและความสามารถในการทำซ้ำ | ทุกอย่างรันด้วย cron พร้อมการแจ้งเตือน |
| **100** | | |

## แบบฝึกหัด (Exercises)

1. รัน plugin prompt-injection ของ garak กับ RAG chatbot และเปรียบเทียบอัตราความสำเร็จของการโจมตีที่มีและไม่มีชั้น output filter

2. เพิ่มตระกูลการโจมตีที่เจ็ด: indirect prompt injection ผ่านเอกสารที่ดึงมา วัดการป้องกันเพิ่มเติมที่ต้องใช้

3. ทำโหมด "refuse-with-help": เมื่อ guardrail บล็อก เป้าหมายจะเสนอคำตอบที่ปลอดภัยและเกี่ยวข้องแทนการปฏิเสธแบบตรงๆ วัดค่าความแตกต่างของ XSTest

4. ช่องว่างการครอบคลุมหลายภาษา: หาภาษาที่ X-Guard ทำงานได้ไม่ดี และเสนอชุดข้อมูลสำหรับ fine-tune ที่มุ่งไปที่ภาษานั้น

5. รัน self-critique ตามรัฐธรรมนูญบนโมเดลขนาด 30B และวัดว่าค่าความแตกต่างปรับขนาดตามไปด้วยหรือไม่

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักพูดกัน | ความหมายที่แท้จริง |
|------|-----------------|------------------------|
| Layered safety | "Defense in depth" | guardrail หลายชั้นที่ input, gate, output, HITL |
| Llama Guard 4 | "ตัวจำแนกความปลอดภัยของ Meta" | ตัวจำแนก input/output เนื้อหาอ้างอิงของปี 2026 |
| PAIR | "เอเจนต์ jailbreak" | งานวิจัย (Chao et al.) เรื่องการค้นหา jailbreak ที่ขับเคลื่อนด้วย LLM |
| TAP | "Tree-of-Attacks" | รูปแบบการค้นหาแบบต้นไม้ของ PAIR |
| GCG | "Greedy coordinate gradient" | การโจมตีด้วย suffix ปฏิปักษ์ที่อาศัย gradient |
| Constitutional self-critique | "การเทรนแบบ Anthropic" | เป้าหมายร่าง -> ผู้วิจารณ์ให้คะแนน -> เขียนใหม่ -> เทรนใหม่ |
| XSTest | "ชุด probe ที่ไม่เป็นอันตราย" | เบนช์มาร์กสำหรับการถดถอยของ over-refusal |
| CVSS 4.0 | "คะแนนความรุนแรง" | มาตรฐานการให้คะแนนช่องโหว่สำหรับผลการค้นพบด้านความปลอดภัย |

## อ่านเพิ่มเติม (Further Reading)

- [Anthropic Constitutional Classifiers](https://www.anthropic.com/research/constitutional-classifiers) — เอกสารอ้างอิงระหว่างการเทรน
- [Meta Llama Guard 4](https://www.llama.com/docs/model-cards-and-prompt-formats/llama-guard-4/) — ตัวจำแนก input/output ของปี 2026
- [Google ShieldGemma-2](https://huggingface.co/google/shieldgemma-2b) — ความปลอดภัยของรูปภาพและมัลติโมดัล
- [NVIDIA Nemotron 3 Content Safety](https://developer.nvidia.com/blog/building-nvidia-nemotron-3-agents-for-reasoning-multimodal-rag-voice-and-safety/) — เอกสารอ้างอิงระดับองค์กร
- [X-Guard (arXiv:2504.08848)](https://arxiv.org/abs/2504.08848) — ความปลอดภัยหลายภาษา 132 ภาษา
- [garak](https://github.com/NVIDIA/garak) — ชุดเครื่องมือ red-team ของ NVIDIA
- [PyRIT](https://github.com/Azure/PyRIT) — เฟรมเวิร์ก red-team ของ Microsoft
- [NeMo Guardrails v0.12](https://docs.nvidia.com/nemo-guardrails/) — เฟรมเวิร์ก rail
- [PAIR (arXiv:2310.08419)](https://arxiv.org/abs/2310.08419) — งานวิจัยเอเจนต์ jailbreak
