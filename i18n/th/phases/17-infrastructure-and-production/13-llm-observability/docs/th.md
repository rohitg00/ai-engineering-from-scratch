# การเลือก Stack สำหรับ LLM Observability (LLM Observability Stack Selection)

> ตลาด observability ปี 2026 แบ่งออกเป็นสองประเภท ประเภทแรกคือ development platforms (LangSmith, Langfuse, Comet Opik) ที่รวม monitoring เข้ากับ evals, การจัดการ prompt และ session replay มาให้ในตัว ส่วนประเภทที่สองคือ gateway/instrumentation tools (Helicone, SigNoz, OpenLLMetry, Phoenix) ที่เน้นเรื่อง telemetry เป็นหลัก Langfuse ใช้ MIT license เป็น core จึงสมดุลกับโลก OSS ได้ดี (cloud ฟรี 50K events/เดือน) Phoenix ใช้ OpenTelemetry เป็นฐานและอยู่ภายใต้ Elastic License 2.0 เหมาะมากสำหรับดู drift และ RAG แต่ไม่ได้ออกแบบมาเป็น persistent production backend Arize AX ใช้การเชื่อมต่อแบบ zero-copy ผ่าน Iceberg/Parquet และอ้างว่าถูกกว่า monolithic observability ราว 100 เท่า LangSmith เป็นตัวเลือกอันดับหนึ่งสำหรับ LangChain/LangGraph ราคา $39/user/เดือน และ self-host ได้เฉพาะใน Enterprise Helicone เป็น proxy-based ตั้งค่าใช้เวลา 15-30 นาที ฟรี 100K req/เดือน แต่ให้ความลึกกับ agent traces น้อยกว่า รูปแบบที่พบบ่อยใน production คือ Gateway (Helicone/Portkey) + eval platform (Phoenix/TruLens) เชื่อมกันด้วย OpenTelemetry

**Type:** Learn
**Languages:** Python (stdlib, toy trace-sampling simulator)
**Prerequisites:** Phase 17 · 08 (Inference Metrics), Phase 14 (Agent Engineering)
**Time:** ~60 minutes

## วัตถุประสงค์การเรียนรู้ (Learning Objectives)

- แยกความแตกต่างระหว่าง development platforms (รวม evals + prompts + sessions มาให้) กับ gateway/telemetry tools (มีแค่ traces + metrics)
- จับคู่เครื่องมือหลักหกตัว (Langfuse, LangSmith, Phoenix, Arize AX, Helicone, Opik) กับ licensing, ราคา และกรณีการใช้งานที่เหมาะที่สุด
- อธิบายรูปแบบการเชื่อมด้วย OpenTelemetry ที่ทำให้คุณรวม gateway tool เข้ากับ eval platform แยกต่างหากได้
- ระบุตัวแปรด้านต้นทุนของปี 2026 (แนวทาง zero-copy ของ Arize AX เทียบกับ monolithic ingest) และบอกตัวคูณคร่าว ๆ ที่ 100 เท่า

## ปัญหา (The Problem)

คุณส่ง LLM feature ขึ้น production แล้ว มันทำงานได้ แต่คุณไม่เห็นอะไรเลยเกี่ยวกับ prompt ที่ล้มเหลว tool loops การถดถอยของ latency การพุ่งของค่าใช้จ่าย หรืออัตรา hit ของ prompt cache คุณค้นหาคำว่า "LLM observability" ใน Google แล้วได้เครื่องมือแปดตัวที่อ้างว่าแก้ปัญหาเดียวกันในสามระดับราคา

จริง ๆ แล้วพวกมันไม่ได้แก้ปัญหาเดียวกัน LangSmith ตอบคำถามว่า "ทำไม LangGraph run นี้ถึงล้มเหลว" Phoenix ตอบว่า "RAG pipeline ของฉันกำลัง drift อยู่หรือเปล่า" Helicone ตอบว่า "แอปไหนใช้ token ไปมากที่สุด" และ Langfuse ตอบว่า "ฉันจะ self-host ทั้งระบบได้ไหม" เครื่องมือต่างกัน กลุ่มผู้ใช้ก็ต่างกัน

การเลือกต้องพิจารณาสี่แกน ได้แก่ stack (ใช้ LangChain? ใช้ raw SDK? หรือหลาย vendor?) ความยอมรับต่อ license (ต้องเป็น MIT เท่านั้น? Elastic ได้ไหม? เชิงพาณิชย์ได้ไหม?) งบประมาณ (ใช้แผนฟรีได้ไหม? หรือจ่ายได้ $100/mo? $1000/เดือน?) และการ self-host (จำเป็นต้องมี? มีก็ดี? หรือไม่ต้องการเลย?)

## แนวคิด (The Concept)

### สองประเภท

**Development platforms** รวม observability เข้ากับ evals, การจัดการ prompt, dataset versioning และ session replay คุณรัน experiment ดูว่า prompt ไหนได้ผล และทดสอบ dataset regression ของ prompt ใหม่เทียบกับผู้ชนะเดิม ได้แก่ LangSmith, Langfuse และ Comet Opik

**Gateway/telemetry tools** ทำ instrumentation ให้กับ inference calls ได้แก่ prompt, response, tokens, latency, model และ cost เครื่องมือกลุ่มนี้เรียบง่าย และสามารถรวมกับ eval tool แยกต่างหากผ่าน OpenTelemetry ได้ ได้แก่ Helicone, SigNoz, OpenLLMetry และ Phoenix

### Langfuse: สมดุลของ OSS

- core ใช้ Apache / MIT license ติดตั้ง self-host ผ่าน Docker
- แผน cloud ฟรี: 50K events/เดือน แบบจ่ายเงิน: $29/เดือนสำหรับทีม
- มี evals, การจัดการ prompt, traces และ datasets ครอบคลุมฟีเจอร์ development platform ทั้งสี่ได้ดีพอสมควร
- จุดที่เหมาะที่สุด: คุณต้องการฟีเจอร์ระดับ LangSmith แต่ต้อง self-host หรืออยู่บน OSS license

### Phoenix (Arize): telemetry-first, OpenTelemetry-native

- ใช้ Elastic License 2.0 self-host ได้ง่ายมาก
- เก่งเรื่องการแสดงภาพ RAG และ drift มีกราฟ scatter ของ embedding space มาให้เป็นฟีเจอร์หลัก
- ไม่ได้ออกแบบมาเป็น persistent production backend ส่วนใหญ่ใช้สำหรับ observability ช่วงพัฒนา
- จุดที่เหมาะที่สุด: การพัฒนา RAG pipeline, การดีบัก drift และจับคู่กับ gateway แยกต่างหากสำหรับ production

### Arize AX: เกมด้าน scale

- เป็นเชิงพาณิชย์ เชื่อมกับ data lake แบบ zero-copy ผ่าน Iceberg/Parquet
- อ้างว่าถูกกว่า monolithic observability (ระดับ Datadog) ราว 100 เท่าเมื่อ scale ใหญ่ เหตุผลคือคุณเก็บ traces ไว้ใน Parquet ของตัวเองบน S3 แล้ว Arize อ่านข้อมูลนั้นโดยตรง
- จุดที่เหมาะที่สุด: มากกว่า 10M traces/วัน มี data lake อยู่แล้ว และต้องการ dashboard เฉพาะ LLM โดยไม่ต้องจ่ายราคาแบบ Datadog

### LangSmith: เน้น LangChain/LangGraph เป็นหลัก

- เป็นเชิงพาณิชย์ ราคา $39/user/เดือน self-host ได้เฉพาะแผน Enterprise
- ดีที่สุดในกลุ่มสำหรับ stack ที่ใช้ LangChain และ LangGraph ถ้าไม่ได้ใช้สองตัวนี้ มันจะน่าสนใจน้อยลงมาก
- จุดที่เหมาะที่สุด: ทีมที่ยึดมั่นกับ LangChain และพร้อมจ่ายเงิน

### Helicone: proxy-based แบบขั้นต่ำที่ใช้งานได้

- ตั้งค่าใช้เวลา 15-30 นาที โดยเปลี่ยน `OPENAI_API_BASE` ของคุณให้ชี้ไปที่ Helicone proxy
- ใช้ MIT license ฟรี 100K req/เดือน แบบจ่ายเงินเริ่มที่ $20/เดือน
- มี failover, caching และ rate limits ทำหน้าที่เป็น gateway ไปในตัวด้วย
- ให้ความลึกกับ agent / multi-step traces น้อยกว่า
- จุดที่เหมาะที่สุด: เริ่มต้นอย่างรวดเร็ว แอปที่ใช้ stack เดียว และต้องการทั้ง gateway และ observability ในที่เดียว

### Opik (Comet): dev platform ประเภท OSS

- ใช้ Apache 2.0 เป็น OSS เต็มรูปแบบ
- มีฟีเจอร์คล้าย Langfuse โดยมีรากมาจาก Comet
- จุดที่เหมาะที่สุด: ทีม ML ที่ใช้ Comet อยู่แล้วและต้องการ LLM observability ในหน้าจอเดียวกัน

### SigNoz: full APM ที่เน้น OpenTelemetry เป็นหลัก

- ใช้ Apache 2.0 รองรับ APM ทั่วไปและ LLM ผ่าน OpenTelemetry
- จุดที่เหมาะที่สุด: observability ที่รวมศูนย์สำหรับทุก service และการเรียก LLM

### ตัวเชื่อม: OpenTelemetry + GenAI semantic conventions

OpenTelemetry เผยแพร่ GenAI semantic conventions ในปลายปี 2025 (`gen_ai.system`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`) เครื่องมือที่รองรับ OTel สามารถทำงานร่วมกันได้ รูปแบบที่กำลังเป็นที่นิยมใน production คือ

1. ส่ง OTel พร้อม GenAI conventions จากทุกการเรียก LLM
2. ส่งข้อมูลเข้า gateway (Helicone / Portkey) สำหรับการใช้งานประจำวัน
3. ส่งข้อมูลซ้ำไปยัง eval platform (Phoenix / Langfuse) เพื่อตรวจหาการถดถอย
4. เก็บเข้า data lake (Iceberg) เพื่อวิเคราะห์ระยะยาวผ่าน Arize AX หรือ DuckDB

### กับดัก: instrument ผิดชั้น

การ instrument ภายใน agent framework ของคุณ (เช่น เพิ่ม LangSmith traces) จะผูกคุณกับ framework นั้น ส่วนการ instrument ที่ชั้น HTTP/OpenAI SDK (ผ่าน OpenLLMetry หรือ gateway ของคุณ) จะย้ายไปใช้กับระบบอื่นได้ง่ายกว่า

### Sampling: เก็บทุกอย่างไม่ได้

ที่มากกว่า 1M requests/วัน การเก็บ full trace จะมีค่าใช้จ่ายสูงกว่าค่า LLM calls เสียอีก ให้ sample ตามกฎ คือ เก็บ 100% ของ errors, เก็บ 100% ของรายการที่มีต้นทุนสูง และเก็บ 5% ของรายการที่สำเร็จ เก็บ aggregates ไว้เสมอ และเก็บ raw data เฉพาะส่วน long tail

### ตัวเลขที่ควรจำ

- Langfuse cloud ฟรี: 50K events/เดือน
- LangSmith: $39/user/เดือน
- Helicone ฟรี: 100K req/เดือน
- Arize AX อ้างว่าถูกกว่า monolithic ราว 100 เท่าเมื่อ scale ใหญ่
- OpenTelemetry GenAI conventions: เปิดตัวปี 2025 และถูกนำไปใช้อย่างกว้างขวางในปี 2026

```figure
i4-otel-glue
```

## การใช้งาน (Use It)

`code/main.py` จำลอง 1M-trace day ภายใต้กลยุทธ์การเก็บข้อมูลหลายแบบ (ingest 100%, sampling, sampling + errors) และรายงานค่าใช้จ่ายด้านการจัดเก็บ พร้อมบอกว่าข้อมูลใดหายไปในแต่ละแบบ

## การนำไปใช้จริง (Ship It)

บทเรียนนี้ให้ผลลัพธ์เป็น `outputs/skill-observability-stack.md` โดยรับ stack, scale, งบประมาณ และท่าทีด้าน license แล้วเลือกเครื่องมืออย่างน้อยหนึ่งตัว

## แบบฝึกหัด (Exercises)

1. ทีมของคุณใช้ LangChain และต้องการ observability แบบ OSS ที่ self-host ได้ จงเลือก Langfuse หรือ Opik พร้อมให้เหตุผล
2. ที่ 5M traces/วัน และใบเสนอราคาจาก Datadog อยู่ที่ $150K/เดือน จงคำนวณจุดคุ้มทุนของ Arize AX
3. ออกแบบชุด attribute ของ OpenTelemetry GenAI ที่ guideline ขององค์กรคุณควรบังคับใช้กับทุกการเรียก LLM
4. โต้แย้งว่า Phoenix เพียงอย่างเดียวเพียงพอสำหรับ production หรือไม่ และเมื่อไหร่ที่มันจะไม่เพียงพอ
5. Helicone มี proxy overhead 20ms ที่ P99 TTFT 300 ms ถือว่ายอมรับได้หรือไม่ แล้วถ้า SLA กำหนดไว้ที่ 100 ms ล่ะ

## คำศัพท์สำคัญ (Key Terms)

| คำศัพท์ | คนมักพูดว่า | ความหมายจริง |
|------|----------------|------------------------|
| OpenLLMetry | "OTel สำหรับ LLM" | การ instrument OpenTelemetry สำหรับ LLM แบบ open-source |
| GenAI conventions | "OTel attributes" | ชื่อ attribute มาตรฐานของ OTel สำหรับการเรียก LLM |
| LangSmith | "LangChain observability" | แพลตฟอร์มเชิงพาณิชย์ที่มาพร้อมกับระบบนิเวศ LangChain |
| Langfuse | "LangSmith แบบ OSS" | OSS ภายใต้ MIT ที่มีฟีเจอร์ใกล้เคียงกัน |
| Phoenix | "เครื่องมือ dev ของ Arize" | dev/eval platform ที่ใช้ OpenTelemetry เป็นฐาน |
| Arize AX | "observability สำหรับ scale" | observability เชิงพาณิชย์ที่ใช้ zero-copy Iceberg/Parquet |
| Helicone | "proxy observability" | HTTP proxy ที่เก็บ telemetry ของ LLM พร้อมฟีเจอร์ gateway |
| Opik | "LLM ของ Comet" | dev platform แบบ OSS ภายใต้ Apache 2.0 จาก Comet |
| Session replay | "trace rerun" | เล่นซ้ำ agent session ทั้งหมดพร้อม tool calls |
| Eval | "offline test" | การรัน model/prompt ที่กำลังพิจารณาบน dataset ที่มี label |

## อ่านเพิ่มเติม (Further Reading)

- [SigNoz — Top LLM Observability Tools 2026](https://signoz.io/comparisons/llm-observability-tools/)
- [Langfuse — Arize AX Alternative analysis](https://langfuse.com/faq/all/best-phoenix-arize-alternatives)
- [PremAI — Setting Up Langfuse, LangSmith, Helicone, Phoenix](https://blog.premai.io/llm-observability-setting-up-langfuse-langsmith-helicone-phoenix/)
- [OpenTelemetry GenAI Semantic Conventions](https://opentelemetry.io/docs/specs/semconv/gen-ai/)
- [Arize Phoenix docs](https://docs.arize.com/phoenix)
- [Helicone docs](https://docs.helicone.ai/)
