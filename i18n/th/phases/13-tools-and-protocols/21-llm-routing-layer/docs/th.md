# ชั้น LLM Routing — LiteLLM, OpenRouter, Portkey (LLM Routing Layer — LiteLLM, OpenRouter, Portkey)

> การผูกติดกับ provider รายเดียวมีต้นทุนสูง workload การเรียกเครื่องมือ (tool-calling) แต่ละแบบเหมาะกับโมเดลที่ต่างกัน routing gateway ให้ API ชุดเดียว พร้อม retry, failover, การติดตามต้นทุน และ guardrails สามรูปแบบหลักในปี 2026 ได้แก่ LiteLLM (open source ที่โฮสต์เอง), OpenRouter (SaaS แบบ managed) และ Portkey (ระดับ production ที่เปิดซอร์สในเดือนมีนาคม 2026) บทเรียนนี้ระบุเกณฑ์การตัดสินใจ และเดินผ่านการเขียน routing gateway ด้วย stdlib

**Type:** Learn
**Languages:** Python (stdlib, routing + failover + cost tracker), TypeScript
**Prerequisites:** Phase 13 · 02 (function calling), Phase 13 · 17 (gateways)
**Time:** ~45 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกแยะตัวเลือก routing แบบ self-hosted, managed และระดับ production
- เขียนห่วงโซ่ fallback ที่ retry เมื่อ provider ล้มเหลว ตามลำดับความสำคัญที่กำหนดไว้
- ติดตามต้นทุนและการใช้ token ของแต่ละคำขอข้าม provider
- ตัดสินใจเลือกระหว่าง LiteLLM, OpenRouter และ Portkey ตามข้อจำกัดของงาน production

## ปัญหา (The Problem)

สถานการณ์ที่การ routing ไปยัง provider มีความสำคัญ:

1. **ต้นทุน** Claude Sonnet มีราคาแพงกว่า Haiku ถึง 3 เท่า สำหรับงาน triage Haiku ก็เพียงพอ ส่วนงาน synthesis คุ้มค่าที่จะใช้ Sonnet จึง route ต่อคำขอ

2. **Failover** OpenAI มีปัญหาอยู่ช่วงหนึ่ง ทุกคำขอล้มเหลวหมด คุณต้องการ fallback ไปยัง Anthropic โดยอัตโนมัติโดยไม่ต้อง redeploy

3. **Latency** UI แชทแบบ live ต้องการ time-to-first-token ที่เร็ว ส่วน batch summarizer ไม่ต้องการ route ตาม latency SLA

4. **Compliance** ผู้ใช้ในยุโรปต้องอยู่ใน region ของ EU route ตาม region

5. **Experimentation** ทำ A/B ทดสอบสองโมเดลกับ workload เดียวกัน route ตาม test bucket

การเขียนโค้ดทั้งหมดนี้ด้วยมือสำหรับแต่ละ integration เป็นงานที่ซ้ำซาก routing gateway ให้ API ที่เข้ากันได้กับ OpenAI เพียงตัวเดียวและจัดการส่วนที่เหลือให้

## แนวคิด (The Concept)

### รูปแบบ proxy ที่เข้ากันได้กับ OpenAI

ทุกคนใช้รูปแบบของ OpenAI กัน routing gateway เปิด `/v1/chat/completions` รับ schema ของ OpenAI และภายในจะ proxy ไปยัง Anthropic / Gemini / Cohere / Ollama หรืออะไรก็ได้ ฝั่ง client ไม่ต้องสนใจ

### ชื่อแทนโมเดล

แทนที่จะระบุ snapshot id ที่ตายตัว โค้ดของคุณจะเขียนว่า `our_smart_model` gateway จะแมป alias ไปยังโมเดลจริง เมื่อ provider ปล่อย generation ใหม่ คุณเปลี่ยน alias ฝั่งเซิร์ฟเวอร์ โค้ดของคุณไม่ต้องแตะอะไรเลย

### ลำดับ fallback

```
primary: openai/gpt-4o
on 5xx: anthropic/claude-3-5-sonnet
on 5xx: google/gemini-1.5-pro
on 5xx: refuse
```

gateway กำหนดสิ่งนี้ไว้ในไฟล์ config การ retry จะนับรวมในงบประมาณ เพื่อไม่ให้การ fallback แบบต่อเนื่องทำให้ต้นทุนพุ่งสูง

### การแคชเชิงความหมาย

prompt ที่เหมือนกันหรือเกือบเหมือนกันจะดึงจาก cache แทนที่จะเรียก provider การประหยัดใน agent loop ที่ทำซ้ำ ๆ อาจอยู่ที่ 30 ถึง 60 เปอร์เซ็นต์ คีย์อิงจาก embedding; prompt ที่เกือบเหมือนกันจะใช้ cache slot เดียวกัน

### Guardrails

ระดับ gateway:

- **PII redaction** ตรวจสอบและปิดบังด้วย regex หรือ ML ก่อนส่ง prompt
- **การละเมิดนโยบาย** ปฏิเสธ prompt ที่มีเนื้อหาต้องห้าม
- **Output filter** ตรวจและลบข้อมูลที่รั่วไหลออกจาก completion

Portkey และ Kong ต่างก็มาพร้อม guardrails ที่มีแนวทางชัดเจน ส่วน LiteLLM ทำให้เป็นตัวเลือกเสริม

### Rate limit ต่อ key

API key หนึ่งอันต่อหนึ่งทีม งบประมาณต่อ key ป้องกันไม่ให้ทีมหนึ่งใช้โควตาที่ใช้ร่วมกันจนหมด gateway ส่วนใหญ่รองรับฟีเจอร์นี้

### ข้อดีข้อเสียของ self-hosted กับ managed

| ปัจจัย | LiteLLM (self-hosted) | OpenRouter (managed) | Portkey (production) |
|--------|----------------------|----------------------|----------------------|
| โค้ด | Open source, Python | SaaS แบบ managed | Open source (มี.ค. 2026) + managed |
| การตั้งค่า | ดีพลอย proxy | สมัครใช้งาน | ทั้งสองแบบ |
| Providers | 100+ | 300+ | 100+ |
| การเรียกเก็บเงิน | คีย์ของคุณเอง | เครดิตของ OpenRouter | คีย์ของคุณเอง |
| Observability | OpenTelemetry | แดชบอร์ด | OTel ครบชุด + PII redaction |
| เหมาะที่สุดสำหรับ | ทีมที่ต้องการควบคุมเต็มที่ | การทำ prototype อย่างรวดเร็ว | งาน production ที่ต้องรองรับ compliance |

LiteLLM เหมาะเมื่อคุณมีทีม SRE และต้องการอธิปไตยของข้อมูล OpenRouter เหมาะเมื่อคุณต้องการ subscription เดียวและไม่ต้องมี infra Portkey เหมาะเมื่อคุณต้องการ guardrails และ compliance พร้อมใช้งานทันที

### การติดตามต้นทุน

ทุกคำขอมี `provider`, `model`, `input_tokens`, `output_tokens` คูณด้วยราคาต่อ token ของแต่ละโมเดล (ดึงจากตารางราคาที่ gateway ดูแลไว้) รวมผลแยกตามผู้ใช้ / ทีม / โปรเจกต์

### MCP กับ routing

gateway สามารถ route ได้ทั้งการเรียก LLM และคำขอ sampling ของ MCP เมื่อ modelPreferences ของคำขอ sampling ระบุโมเดลเจาะจง gateway จะแปลงไปยัง backend ที่ถูกต้อง นี่คือจุดที่ Phase 13 · 17 (MCP gateway) และ routing gateway ของบทเรียนนี้บางครั้งถูกรวมเป็นบริการเดียว

### กลยุทธ์ routing

- **Static priority** ใช้ตัวแรกในลิสต์ และ fallback เมื่อเกิดข้อผิดพลาด
- **Load balancing** แบบ round-robin หรือแบบถ่วงน้ำหนัก
- **Cost-aware** เลือกโมเดลที่ถูกที่สุดที่ยังตรงตาม latency / คุณภาพ
- **Latency-aware** เลือกโมเดลที่เร็วที่สุดในช่วง N นาทีที่ผ่านมา
- **Task-aware** ตัวจัดประเภท prompt route งานเขียนโค้ดไปยังโมเดลหนึ่ง และงานสรุปไปยังอีกโมเดลหนึ่ง

```figure
tp-router-failover
```

## การใช้งาน (Use It)

`code/main.py` เขียน routing gateway ในประมาณ 150 บรรทัด: รับคำขอในรูปแบบ OpenAI แปลงเป็น stub ของแต่ละ provider รันห่วงโซ่ fallback ตามลำดับความสำคัญ ติดตามต้นทุนต่อคำขอ และทำ PII redaction กับ input ให้รันด้วยสามสถานการณ์: คำขอปกติ, provider หลักล่มจน fallback ทำงาน, และ PII รั่วไหลที่ถูก redaction จับได้

สิ่งที่ควรดู:

- dict `ROUTES`: alias -> ลิสต์ของ provider จริงที่เรียงตามลำดับความสำคัญ
- loop fallback จะ retry เมื่อเกิด 5xx
- ตัวติดตามต้นทุนคูณการใช้ token ด้วยอัตราของแต่ละโมเดล
- ตัว PII redactor ลบรูปแบบที่คล้าย SSN ก่อนส่งต่อ

## การนำไปใช้งานจริง (Ship It)

บทเรียนนี้สร้าง `outputs/skill-routing-config-designer.md` เมื่อกำหนดโปรไฟล์ workload (latency, ต้นทุน, compliance) skill จะเลือก LiteLLM / OpenRouter / Portkey และสร้าง routing config

## แบบฝึกหัด (Exercises)

1. รัน `code/main.py` จำลองสถานการณ์ล่ม ตรวจว่า fallback ไปลงที่ provider ตัวที่สองและต้นทุนถูกบันทึกอย่างถูกต้อง
2. เพิ่ม semantic caching: ใช้ SHA256 ของ prompt เป็นคีย์สำหรับค้นหา cache hit จะตอบกลับทันที วัดการประหยัดต้นทุนจากการเรียกซ้ำ
3. เพิ่มตัวจัดประเภท prompt ที่ route prompt ที่ขึ้นต้นด้วย "code ..." ไปยัง alias ที่เน้นความฉลาด และ prompt ที่ขึ้นต้นด้วย "summarize ..." ไปยัง alias ที่เน้นความเร็ว
4. ออกแบบงบประมาณต่อทีม: แต่ละทีมมีเพดานค่าใช้จ่ายรายเดือน gateway จะปฏิเสธคำขอเมื่อถึงเพดาน เลือกระดับการบังคับใช้ (ต่อคำขอหรือแบบช่วงเวลา)
5. อ่านเอกสารของ LiteLLM, OpenRouter และ Portkey เทียบกันไปพร้อม ๆ กัน ระบุฟีเจอร์หนึ่งอย่างที่แต่ละตัวมี ซึ่งอีกสองตัวไม่มี

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | สิ่งที่คนมักเรียก | ความหมายจริง |
|------|----------------|------------------------|
| Routing gateway | "LLM proxy" | ชั้น API เดียวที่อยู่หน้า provider หลายราย |
| OpenAI-compatible | "พูดภาษา schema ของ OpenAI" | รับรูปแบบ `/v1/chat/completions` และแปลงเป็น backend ใดก็ได้ |
| Model alias | "our_smart_model" | ชื่อในโค้ดของคุณที่ gateway แมปไปยังโมเดลจริง |
| Fallback chain | "รายการ retry" | รายการ provider ที่เรียงลำดับ ซึ่งจะลองเรียกเมื่อเกิดข้อผิดพลาด |
| Semantic caching | "cache จาก prompt embedding" | คีย์คือ embedding ของ prompt; prompt ที่เกือบซ้ำกันจะใช้ cache hit ร่วมกัน |
| Guardrails | "ตัวกรอง input/output" | ปิดบัง PII, ปฏิเสธการละเมิดนโยบาย |
| Per-key rate limit | "งบประมาณของทีม" | โควตาที่ผูกกับ API key |
| Cost tracking | "ค่าใช้จ่ายต่อคำขอ" | รวมการใช้ token คูณด้วยราคาของแต่ละโมเดล |
| LiteLLM | "proxy แบบ open" | gateway routing แบบ open source ที่โฮสต์เองได้ |
| OpenRouter | "SaaS แบบ managed" | gateway แบบโฮสต์ที่คิดเงินด้วยเครดิต |
| Portkey | "ตัวเลือกสำหรับ production" | open source + managed ที่มี guardrails ในตัว |

## แหล่งอ่านเพิ่มเติม (Further Reading)

- [LiteLLM — เอกสาร](https://docs.litellm.ai/) — routing gateway แบบ self-hosted
- [OpenRouter — เริ่มต้นอย่างรวดเร็ว](https://openrouter.ai/docs/quickstart) — SaaS routing แบบ managed
- [Portkey — เอกสาร](https://portkey.ai/docs) — routing ระดับ production พร้อม guardrails
- [TrueFoundry — LiteLLM เทียบกับ OpenRouter](https://www.truefoundry.com/blog/litellm-vs-openrouter) — คู่มือการตัดสินใจ
- [Relayplane — การเปรียบเทียบ LLM gateway ปี 2026](https://relayplane.com/blog/llm-gateway-comparison-2026) — การสำรวจผู้ให้บริการ
