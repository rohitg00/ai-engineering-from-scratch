# Batch APIs — ส่วนลด 50% ที่กลายเป็นมาตรฐานของอุตสาหกรรม (Batch APIs — the 50% Discount as Industry Standard)

> provider รายใหญ่ทุกเจ้ามี async batch API ที่ให้ส่วนลด 50% และใช้เวลาประมวลผลประมาณ 24 ชั่วโมง OpenAI, Anthropic, Google และแพลตฟอร์ม inference ส่วนใหญ่ (Fireworks batch tier, Together batch) ใช้รูปแบบเดียวกันนี้ เมื่อใช้ batch ร่วมกับ prompt caching แล้ว pipeline ที่รันข้ามคืนจะเหลือต้นทุนราว 10% ของต้นทุนแบบ synchronous ที่ไม่มี cache กฎนั้นเรียบง่ายมาก: ถ้างานรับ latency ระดับชั่วโมงได้ ก็ควรอยู่บน batch ทั้ง content generation pipeline, การจัดหมวดหมู่เอกสาร, data extraction, การสร้างรายงาน, bulk labeling และการติดแท็กแคตตาล็อก งานใดก็ตามที่รับ latency 24 ชั่วโมงได้ คือเงินที่ทิ้งไปเปล่า ๆ จนกว่าจะย้ายมาอยู่บน batch รูปแบบที่ใช้จริงใน production ปี 2026 คือแยก LLM workload ใหม่ทุกตัวออกเป็นสามเลน ได้แก่ interactive (synchronous พร้อม caching), semi-interactive (async queue พร้อม fallback) และ batch (รันข้ามคืน ใช้ cached input ซ้อนเข้าไปด้วย) workload ที่ทำเหมือนต้องเป็น interactive แต่จริง ๆ รอได้หลายนาที คือส่วนที่เสียเงินมากที่สุด

**Type:** Learn
**Languages:** Python (stdlib, toy batch-vs-sync cost simulator)
**Prerequisites:** Phase 17 · 14 (Prompt & Semantic Caching)
**Time:** ~45 minutes

## เป้าหมายการเรียนรู้ (Learning Objectives)

- ระบุ batch API ของสาม provider (OpenAI, Anthropic, Google) และข้อรับประกันร่วมกันคือส่วนลด 50% และเวลาประมวลผล 24 ชั่วโมง
- คำนวณต้นทุนเมื่อใช้ batch ร่วมกับ cached input กับงานจัดหมวดหมู่ข้ามคืน และเปรียบเทียบกับ baseline แบบ synchronous ที่ไม่มี cache
- แยก workload เป็น interactive / semi-interactive / batch และอธิบายเหตุผลของเลนที่เลือก
- ระบุสองกับดักคือ partial interactivity (ผู้ใช้คาดหวังให้เร็วกว่า 24 ชั่วโมง) และ output-schema drift (รูปแบบไฟล์ batch ต่างกันในแต่ละ provider)

## ปัญหา (The Problem)

ทีมของคุณมี pipeline สร้างรายงานทุกคืน มีเอกสาร 50,000 ฉบับ ต้องสรุปแต่ละฉบับ จัดกลุ่มบทสรุป แล้วร่างสรุปสำหรับผู้บริหาร เมื่อรันแบบ synchronous จะใช้เวลา 4 ชั่วโมง และมีค่าใช้จ่าย $2,000 ต่อคืน แล้วคุณได้ยินเรื่อง batch API

batch ลดราคาให้ 50% และคุณยังเปิด prompt caching กับ system prompt ที่ใช้ร่วมกันทั้ง 50k calls ได้อีก เมื่อใช้ร่วมกัน ค่าใช้จ่ายจะเหลือ $180 ต่อคืน หรือราว 9% ของ baseline เป็น pipeline เดิม แต่เปลี่ยน config แค่สามจุด

batch เป็นวิธีลดต้นทุน LLM ที่ถูกที่สุด แต่แทบไม่มีใครใช้ สาเหตุส่วนใหญ่อยู่ที่องค์กร: ทีมคิดว่าต้อง "real-time" ทั้งที่ SLA จริง ๆ คือ "ภายในเช้า" บทเรียนนี้จึงว่าด้วยการไม่ปล่อยให้ค่าใช้จ่าย 90% ของบิลสูญเปล่า

## แนวคิด (The Concept)

### batch API ทั้งสามเจ้า

**OpenAI Batch API**: อัปโหลดไฟล์ JSONL ที่มีรายการ request รับประกันเวลาประมวลผล 24 ชั่วโมง (ในทางปฏิบัติมักอยู่ที่ราว 2-8 ชั่วโมง) ส่วนลด 50% ทั้ง input และ output token `/v1/batches` endpoint input ที่เข้าเกณฑ์ cache ยังได้ราคา cached-input เพิ่มซ้อนอีกด้วย

**Anthropic Message Batches**: อัปโหลด JSONL ใช้เวลาประมวลผล 24 ชั่วโมง ส่วนลด 50% รองรับ `cache_control` — การเขียน cache ต้องระบุเอง ส่วนการอ่านจะเกิดขึ้นอัตโนมัติภายใน batch

**Google Vertex AI Batch Prediction**: input จาก BigQuery หรือ GCS ส่วนลด 50% ใกล้เคียงกันสำหรับ Gemini เชื่อมต่อกับ Vertex pipelines ได้

### ความหมาย: asynchronous ไม่ใช่ช้า

batch คือ "สัญญาว่าจะส่งผลกลับภายใน 24 ชั่วโมง" ไม่ใช่ "จะใช้เวลา 24 ชั่วโมง" ค่า P50 ทั่วไปอยู่ที่ 2-6 ชั่วโมง provider จะจัดคิว batch ของคุณในช่วง off-peak ที่ GPU ว่างอยู่

### ใช้ร่วมกับ caching

การสรุปเอกสาร 50k ฉบับโดยใช้ system prompt ขนาด 4K token เดียวกัน:

- Synchronous ไม่มี cache: 50000 × ($input × 4000 + $output × 200) ตามอัตราเต็ม
- Synchronous มี cache: system prompt ถูก cache หลังเขียนครั้งแรก ส่วนที่เหลืออีก 49999 ครั้งได้ input ถูกลง 10 เท่า
- Batch มี cache: ได้ทั้งหมดข้างต้น และยังได้ส่วนลด 50% ทั้งการอ่านและการเขียน

เมื่อใช้ร่วมกัน batch + cache จะเหลือราว 10% ของบิล sync ที่ไม่มี cache workload ใดที่รันข้ามคืนและมี system prompt ร่วมกัน ควรใช้วิธีนี้

### การแยก workload

**Interactive** — ผู้ใช้รอคำตอบอยู่ TTFT สำคัญ ใช้ synchronous call พร้อม prompt caching ใช้ batch ไม่ได้

**Semi-interactive** — ผู้ใช้ส่งงานแล้วกลับมาดูผลในอีกไม่กี่นาที ใช้ async queue และ fallback ไปเป็น sync หากใช้ batch ไม่ได้ ตัวอย่างเช่น การทำ RAG indexing ปริมาณปานกลาง

**Batch** — ผู้ใช้คาดหวังผล "ภายในเช้า" หรือ "ภายในสิ้นวัน" เช่น content pipeline, การจัดหมวดหมู่ปริมาณมาก, การวิเคราะห์แบบ offline ใช้ batch เสมอ และใช้ caching ซ้อนเสมอ

ความผิดพลาดที่พบบ่อยคือจัดทุกอย่างเป็น interactive เพียงเพราะ pipeline อยู่บน production ทั้งที่ production ไม่ใช่ข้อกำหนดด้าน latency — SLA ต่างหากที่เป็น

### กับดัก partial interactivity

บางฟีเจอร์ดูเหมือน interactive แต่จริง ๆ รอได้ 5-10 นาที ตัวอย่างเช่น รายงานสุขภาพลูกค้ารายคืนที่มีปุ่ม "refresh" ผู้ใช้กด refresh แล้วรอ 10 นาทีก็ยอมรับได้ แต่ทีมกลับส่งมอบเป็นแบบ synchronous เมื่อมี refresh พร้อมกัน 50 รายการ จะมีต้นทุนสูงกว่าการใช้ batch แล้วส่งผลทางอีเมลถึง 10 เท่า

คำถามที่ควรถามคือ "สำหรับผู้ใช้คนนี้ 24 ชั่วโมงหมายความว่าอย่างไร" ถ้าคำตอบคือ "เขาไม่สังเกตเห็นหรอก" ก็ให้ใช้ batch

### กับดัก output-schema

รูปแบบไฟล์ batch ต่างกันในแต่ละ provider:

- OpenAI: JSONL หนึ่ง request ต่อหนึ่งบรรทัด
- Anthropic: JSONL หนึ่ง message ต่อหนึ่งบรรทัด และฝังรูปแบบ response ไว้ในไฟล์
- Vertex: ตาราง BigQuery หรือ GCS prefix ที่ใช้ TFRecord

การเขียน "batch client เดียว" ที่ใช้ได้กับทุก provider หมายถึงต้องมี adapter code แยกของแต่ละ provider gateway ที่โฆษณาว่ารองรับ batch หลาย provider (Portkey, LiteLLM บาง tier) ก็แค่ห่อรูปแบบดิบไว้อย่างบาง ๆ

### ตัวเลขที่ควรจำ

- ส่วนลด batch ในทุก provider: คงที่ 50% ทั้ง input + output
- Turnaround SLA: รับประกัน 24 ชั่วโมง โดยทั่วไป P50 อยู่ที่ 2-6 ชั่วโมง
- batch + cached input ซ้อนกัน: ราว 10% ของต้นทุน sync ที่ไม่มี cache
- กฎการแยก workload: ถ้ารับ latency 24 ชั่วโมงได้ ให้ใช้ batch เสมอ

```figure
batch-lane-triage
```

## ลองใช้ (Use It)

`code/main.py` คำนวณต้นทุนของ sync, sync+cache, batch และ batch+cache สำหรับ workload เอกสาร 50k ฉบับ แล้วรายงานส่วนที่ประหยัดได้เป็น $ และเปอร์เซ็นต์

## นำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-batch-triager.md` จากลักษณะของ workload ที่ให้มา จะแยกเป็น interactive/semi/batch และประเมินส่วนที่ประหยัดได้

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` สำหรับ pipeline เอกสาร 100k ฉบับ ที่มี system prompt ขนาด 3K token และ output 500 token ให้คำนวณส่วนที่ประหยัดได้เมื่อใช้ทั้งชุด (batch + cache) เทียบกับ baseline แบบ sync
2. เลือกสามฟีเจอร์ในผลิตภัณฑ์จริงที่คุณรู้จัก แล้วแยกแต่ละฟีเจอร์เป็น interactive/semi/batch
3. ผู้ใช้ร้องเรียนว่ารายงานของเขาใช้เวลา 3 ชั่วโมง นั่นเป็นการแยก batch ผิด หรือเป็น interactive ที่สมเหตุสมผล เขียนเกณฑ์ตัดสินใจออกมา
4. SLA ของ batch API ที่ส่งผลกลับคือ 24 ชั่วโมง แต่ P99 อยู่ที่ 20 ชั่วโมง คุณจะสื่อสารเรื่องนี้กับผู้ใช้อย่างไร และระบบ downstream ควรทำงานอย่างไรในกรณีขอบ
5. คำนวณจุดคุ้มทุน: shared-prefix ยาวเท่าใด batch + cache จึงจะถูกกว่าการรันข้ามคืนบน GPU แบบ reserved ของคุณเอง

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| Batch API | "ส่วนลดแบบ async" | ลดราคา 50% โดยแลกกับเวลาประมวลผล 24 ชั่วโมง |
| JSONL | "รูปแบบ batch" | หนึ่ง JSON request ต่อหนึ่งบรรทัด เป็นมาตรฐานของ OpenAI/Anthropic |
| Message Batches | "batch ของ Anthropic" | ชื่อผลิตภัณฑ์ batch API ของ Anthropic |
| Batch prediction | "batch ของ Vertex" | ผลิตภัณฑ์ batch API ของ Vertex AI |
| Turnaround SLA | "สัญญา 24 ชั่วโมง" | เป็นข้อรับประกัน ไม่ใช่เวลาทั่วไป เวลาทั่วไปคือ 2-6 ชั่วโมง |
| Workload triage | "การตัดสินใจเรื่อง interactivity" | การตัดสินใจกำหนดเส้นทางเป็น interactive / semi / batch |
| Output schema | "รูปแบบ response" | โครงสร้าง JSONL ของแต่ละ provider ซึ่งใช้ข้ามกันไม่ได้ |
| Stacked discount | "batch + cache" | ราว 10% ของบิล sync ที่ไม่มี cache เมื่อใช้ทั้งสองอย่าง |

## อ่านเพิ่มเติม (Further Reading)

- [OpenAI Batch API](https://platform.openai.com/docs/guides/batch) — รูปแบบ JSONL และ semantics ของ `/v1/batches`
- [Anthropic Message Batches](https://docs.anthropic.com/en/docs/build-with-claude/batch-processing) — รูปแบบ batch และการทำงานร่วมกับ `cache_control`
- [Vertex AI Batch Prediction](https://cloud.google.com/vertex-ai/generative-ai/docs/multimodal/batch-prediction-gemini) — semantics ของ Gemini batch
- [Finout — OpenAI vs Anthropic API Pricing 2026](https://www.finout.io/blog/openai-vs-anthropic-api-pricing-comparison)
- [Zen Van Riel — LLM API Cost Comparison 2026](https://zenvanriel.com/ai-engineer-blog/llm-api-cost-comparison-2026/)
