# Model Routing ในฐานะ primitive สำหรับลดต้นทุน (Model Routing as a Cost-Reduction Primitive)

> ตัวกลางแบบไดนามิกจะประเมินทุกคำขอ (ประเภทงาน ความยาวโทเคน embedding similarity และ confidence) แล้วส่งคำถามง่ายไปยังโมเดลราคาถูก และยกระดับคำถามที่ซับซ้อนไปยัง frontier model เรียกอีกอย่างว่า model cascading กรณีศึกษาจากการใช้งานจริงแสดงให้เห็นการลดต้นทุน 20-60% ที่คุณภาพเท่าเดิมในระบบที่ใช้งานใน US/UK/EU และการปรับปรุงประสิทธิภาพ routing 30% ใน SaaS ที่มีปริมาณการใช้งานสูงแปลเป็นการประหยัดหลักแสนดอลลาร์ต่อปี บริบทของปี 2026 คือ ราคา inference ของ LLM สำหรับระดับความสามารถเดิมลดลงประมาณ 10 เท่าต่อปี (ประมาณการของ a16z LLMflation) ส่วนในระดับ GPT-4 การลดลงช้ากว่า คือจาก $20/M to ~$0.40/M (ประมาณ 50 เท่า) ตั้งแต่ปลายปี 2022 ถึงปี 2026 การลดราคาส่วนใหญ่มาจาก serving stack ที่ดีขึ้น (Phase 17 · 04-09) ไม่ใช่ฮาร์ดแวร์ Routing คือวิธีแปลงการลดราคานี้ให้เป็นกำไรโดยไม่ทำให้ผลิตภัณฑ์ถดถอย รูปแบบความล้มเหลวคือ cheap-model drift: route ส่ง 40% ไปยังโมเดลที่อ่อนกว่า คุณภาพลด 3-5% ในงาน reasoning และไม่มีใครสังเกตเห็นเป็นเวลาหนึ่งไตรมาส ควรควบคุม routes ด้วย online quality metrics ไม่ใช่แค่ชุด offline eval

**Type:** Learn
**Languages:** Python (stdlib, toy cascading router simulator)
**Prerequisites:** Phase 17 · 01 (Managed LLM Platforms), Phase 17 · 19 (AI Gateways)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- อธิบาย model cascading: เริ่มจากโมเดลราคาถูกก่อนพร้อมตรวจ confidence และยกระดับเมื่อ confidence ต่ำ
- ระบุสัญญาณ routing สี่ประการ (การจำแนกประเภทงาน ความยาว prompt ความคล้ายของ embedding กับชุดคำถามที่ยาก และ self-confidence จาก first-pass)
- คำนวณต้นทุนรวมเฉลี่ย (expected blended cost) ที่สัดส่วน routing เป้าหมายและค่าความคลาดเคลื่อนของคุณภาพที่ยอมรับได้
- ระบุ metric สำหรับตรวจจับ drift (online quality gate) ที่จับการค่อย ๆ เพิ่มขึ้นของโมเดลราคาถูกได้

## ปัญหา (The Problem)

Service ของคุณมีค่าใช้จ่าย $80k ต่อเดือนบน GPT-5 Analytics ของคุณแสดงว่า 70% ของ query เป็นคำถามง่าย เช่น "ตอนนี้กี่โมงที่ Paris?" หรือ "เขียนประโยคนี้ใหม่ให้หน่อย" โมเดลระดับ Haiku จัดการคำถามเหล่านี้ได้ดีมากในราคาเพียง 3% ของต้นทุน ส่วน 30% ต้องใช้ reasoning ของ GPT-5 เช่น coding คณิตศาสตร์ และการวางแผนหลายขั้นตอน

หากคุณส่ง 70% ไปยังโมเดลราคาถูกและ 30% ไปยังโมเดลแพง บิลของคุณจะลดลงประมาณ 65% โดยคุณภาพผลิตภัณฑ์เท่าเดิม นี่คือ routing เคล็ดลับอยู่ที่การสร้าง broker โดยไม่ทำให้คุณภาพถดถอย

## แนวคิด (The Concept)

### สัญญาณ routing สี่ประการ

1. **การจำแนกประเภทงาน**: simple/complex/codegen/math/chat ทำได้ด้วย classifier แบบ rules, LLM ขนาดเล็ก (ระดับ Haiku ที่ $0.25/M) หรือ embedding similarity กับ bucket ที่มี label ผลลัพธ์: route = cheap / balanced / frontier

2. **ความยาว prompt**: prompt ที่เกิน 4K โทเคนมักต้องใช้ frontier เพื่อให้คำตอบสอดคล้องกัน ส่วน prompt ที่ต่ำกว่า 500 โทเคนมักไม่ต้อง

3. **ความคล้ายของ embedding กับชุดคำถามที่ยาก**: ถ้า query ใกล้ (cosine > 0.88) กับ bucket ที่ยากซึ่งรู้จัก ให้ยกระดับไปยัง frontier ทันที

4. **Self-confidence จาก first-pass**: ส่งไปยังโมเดลราคาถูกก่อน ถ้า log-probs ของโมเดลแสดง confidence ต่ำ หรือโมเดลปฏิเสธ หรือ output มีภาษาที่ลังเล ให้ retry บน frontier วิธีนี้เพิ่ม P95 latency ใน traffic ประมาณ 10% แต่ประหยัดได้มากกว่า 50% ในอีก 90%

### รูปแบบสามแบบ

**Pre-route** (classifier ก่อนเสมอ): เพิ่ม latency ประมาณ 5-10ms และเร็วที่สุดโดยรวม

**Cascade** (เริ่มจากโมเดลถูกก่อน ยกระดับเมื่อ confidence ต่ำ): ประมาณ 1.2 เท่าของ median latency (รันโมเดลถูกบวกการตรวจสอบ) และประมาณ 2 เท่าในกรณีที่ถูกยกระดับ ให้ quality floor ที่ดีที่สุด

**Ensemble route** (รันโมเดลถูกและ frontier แบบขนานสำหรับตัวอย่างบางส่วน แล้วให้ reward model เลือก): คุณภาพสูงสุดและต้นทุนสูงสุด ใช้เฉพาะสำหรับ A/B ที่สำคัญ

### การนำไปใช้งาน

AI gateways (Phase 17 · 19) เปิดให้ใช้ routing LiteLLM มี `router` config ที่รองรับ fallback และ cost-routing Portkey มี guards + routing Kong AI Gateway มี routing แบบ plugin OpenRouter's model marketplace เปิดเผย recommendation API

Open-source: RouteLLM (LMSYS), Prompt Mule เชิงพาณิชย์: Not Diamond

### เส้นโค้งราคาปี 2026

| ประเภทโมเดล | ปลายปี 2022 | 2026 | การเปลี่ยนแปลง |
|-------------|-----------|------|--------|
| คุณภาพระดับ GPT-4 | ~$20/M | ~$0.40/M | ถูกลง 50 เท่า |
| Frontier (GPT-5, Claude 4) | — | ~$3-10/M | tier ใหม่ |

การปรับปรุงส่วนใหญ่มาจากประสิทธิภาพของ serving ซึ่งเป็นบทเรียนหลักใน Phase 17 · 04-09 ที่กลายเป็นการลดราคาฝั่ง provider Routing ช่วยให้คุณดึงประโยชน์เหล่านี้ได้ที่ชั้นแอป แทนที่จะรอให้ผู้ใช้ทั้งหมดย้ายไปยัง tier ราคาถูก

### Drift คือความเสี่ยงที่แท้จริง

Route ของคุณส่ง 40% ไปยังโมเดลราคาถูก ผ่านไปหกเดือน การกระจายของงานเปลี่ยนไป (ผู้ใช้ซับซ้อนขึ้น ถามคำถามที่ยาวขึ้น) Router ไม่สังเกตเห็น เพราะ classifier ถูกเทรนด้วยข้อมูลของไตรมาสแรก คุณภาพลดลงอย่างเงียบ ๆ ไม่มีใครบ่นดังพอ คุณรู้ตัวอีกทีจาก benchmark ของคู่แข่งที่คุณแพ้

ควบคุม routes ด้วย online quality metrics:

- คะแนน thumbs-up / thumbs-down ของผู้ใช้ต่อ route
- LLM-judge อัตโนมัติบนตัวอย่างที่แยกไว้ (5%) ต่อ route
- Escalation rate: ถ้า cascade ยกระดับเกิน 30% แปลว่าโมเดลราคาถูกถูก over-routed
- Refusal rate ต่อ route

### ตัวเลขที่ควรจำ

- การประหยัดจาก routing ปี 2026 ที่คุณภาพเท่าเดิม: กรณีศึกษา 20-60%
- การลดราคา LLM ที่ระดับความสามารถคงที่: ~10 เท่าต่อปี (ประมาณการของ a16z LLMflation) รวมประมาณ 50 เท่าในระดับ GPT-4 ตั้งแต่ปี 2022 ถึง 2026
- GPT-4-level ปี 2022 เทียบกับ 2026: ~$20/M → ~$0.40/M
- ผลกระทบ latency ของ cascade: ~1.2 เท่าของ median, ~2 เท่าเมื่อถูกยกระดับ (~10% ของ traffic)

```figure
model-cascade-router
```

## ลองใช้งาน (Use It)

`code/main.py` จำลอง pre-route, cascade และ ensemble บน workload แบบผสม และรายงาน blended cost, quality loss และ escalation rate

## นำขึ้นใช้งานจริง (Ship It)

บทเรียนนี้ผลิต `outputs/skill-router-plan.md` เมื่อกำหนด workload และ quality budget มันจะเลือกรูปแบบ routing และสัญญาณที่เหมาะสม

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` cascade จะเอาชนะ pre-route ที่ accuracy floor เท่าไร
2. ฐานผู้ใช้ของคุณคือ 30% เป็น enterprise (คำถามซับซ้อน) และ 70% เป็น free tier (คำถามง่าย) ออกแบบสัดส่วน routing และ online metric ใดที่ใช้ควบคุม
3. route ที่ลดคุณภาพ 2% แต่ประหยัดได้ 40% ควรนำขึ้นใช้หรือไม่ ขึ้นอยู่กับผลิตภัณฑ์ ให้เหตุผลทั้งสองฝั่ง
4. เขียนการตรวจ confidence โดยใช้ logprobs จาก OpenAI / Anthropic APIs ค่า threshold ที่คุณจะเริ่มต้นด้วยคือเท่าไร
5. ในช่วงหกเดือน escalation rate เพิ่มจาก 8% เป็น 22% วิเคราะห์สาเหตุสามประการและวิธีแก้สำหรับแต่ละข้อ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|------------------------|
| Model routing | "ตัวกลางด้านต้นทุน" | การเลือกโมเดลแบบไดนามิกสำหรับแต่ละคำขอ |
| Model cascade | "เริ่มจากถูกก่อนแล้วยกระดับ" | รันโมเดลราคาถูก แล้วส่งต่อไป frontier เมื่อ confidence ต่ำ |
| Pre-route | "จำแนกก่อน" | classifier ทำงานก่อน ไม่มีการรันซ้ำ |
| Ensemble route | "เลือกแบบขนาน" | รันหลายโมเดล แล้ว reward model เลือกที่ดีที่สุด |
| Escalation rate | "สัดส่วนที่ถูกยกระดับ" | สัดส่วนของคำขอใน cascade ที่ถูกยกระดับ |
| RouteLLM | "router ของ LMSYS" | ไลบรารี router แบบ open-source |
| Not Diamond | "router เชิงพาณิชย์" | ผลิตภัณฑ์ model routing แบบ SaaS |
| Drift | "การค่อย ๆ ไหลของโมเดลถูก" | การกระจายของข้อมูลเปลี่ยนโดยที่ router ไม่รู้ตัว |
| Online quality gate | "การตรวจสดๆ" | LLM-judge อัตโนมัติที่สุ่มตรวจ traffic ที่กำลังใช้งาน |

## การอ่านเพิ่มเติม (Further Reading)

- [AbhyashSuchi — แนวปฏิบัติที่ดีที่สุดของ Model Routing LLM 2026](https://web.archive.org/web/20260413143335/https://abhyashsuchi.in/model-routing-llm-2026-best-practices/)
- [Lukas Brunner — การเติบโตของ Inference Optimization 2026](https://dev.to/lukas_brunner/the-rise-of-inference-optimization-the-real-llm-infra-trend-shaping-2026-4e4o)
- [เอกสารและโค้ดของ RouteLLM](https://github.com/lm-sys/RouteLLM)
- [Not Diamond — model routing](https://www.notdiamond.ai/)
- [OpenRouter](https://openrouter.ai/) — gateway หลายโมเดลที่มี primitive สำหรับ routing
